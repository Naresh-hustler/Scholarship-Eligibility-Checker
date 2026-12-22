'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const {
  initDatabase,
  closeDatabase,
  validateScheme,
  validateCheckInput,
  listSchemes,
  createScheme,
  updateScheme,
  deleteScheme,
  getStats,
  browseSchemes,
  matchSchemes
} = require('./db');

const PORT = Number(process.env.PORT) || 5000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const MAX_BODY_BYTES = 64 * 1024;
const SESSION_TTL_MS = 2 * 60 * 60 * 1000;

const ADMIN_USER = process.env.ADMIN_USER || 'admin';
const ADMIN_PASS = process.env.ADMIN_PASS || 'vtu-admin-2026';

// In-memory admin sessions only. Student answers are NEVER stored anywhere.
const adminSessions = new Map();

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8'
};

const PAGE_ROUTES = {
  '/': 'index.html',
  '/index.html': 'index.html',
  '/check': 'check.html',
  '/check.html': 'check.html',
  '/schemes': 'schemes.html',
  '/schemes.html': 'schemes.html',
  '/about': 'about.html',
  '/about.html': 'about.html',
  '/admin': 'admin.html',
  '/admin.html': 'admin.html'
};

function setSecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'"
  );
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  setSecurityHeaders(res);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body)
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let totalBytes = 0;
    const chunks = [];

    req.on('data', (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        const err = new Error('Request body is too large.');
        err.statusCode = 413;
        reject(err);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        const err = new Error('Invalid JSON in request body.');
        err.statusCode = 400;
        reject(err);
      }
    });

    req.on('error', reject);
  });
}

function sha256(value) {
  return crypto.createHash('sha256').update(String(value)).digest();
}

function safeEquals(a, b) {
  return crypto.timingSafeEqual(sha256(a), sha256(b));
}

function pruneExpiredSessions() {
  const now = Date.now();
  for (const [token, session] of adminSessions.entries()) {
    if (session.expiresAt <= now) {
      adminSessions.delete(token);
    }
  }
}

function getAdminSession(req) {
  pruneExpiredSessions();
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  if (!token) return null;
  const session = adminSessions.get(token);
  if (!session || session.expiresAt <= Date.now()) {
    adminSessions.delete(token);
    return null;
  }
  return { token, ...session };
}

function requireAdmin(req, res) {
  const session = getAdminSession(req);
  if (!session) {
    sendJson(res, 401, { error: 'Admin sign-in required. Please log in again.' });
    return null;
  }
  return session;
}

function serveStaticFile(res, relativePath) {
  const resolved = path.resolve(PUBLIC_DIR, relativePath);
  const publicPrefix = path.resolve(PUBLIC_DIR) + path.sep;
  if (!resolved.startsWith(publicPrefix)) {
    sendJson(res, 403, { error: 'Access denied.' });
    return;
  }

  fs.readFile(resolved, (err, content) => {
    if (err) {
      if (err.code === 'ENOENT') {
        sendNotFoundPage(res);
      } else {
        sendJson(res, 500, { error: 'Could not read the requested resource.' });
      }
      return;
    }

    const ext = path.extname(resolved).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    setSecurityHeaders(res);
    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': content.length,
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=300'
    });
    res.end(content);
  });
}

function sendNotFoundPage(res) {
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Page Not Found — Scholarship &amp; Government Scheme Eligibility Checker</title>
  <link rel="stylesheet" href="/styles.css">
</head>
<body>
  <main class="container page-main">
    <section class="panel">
      <h1>Page not found</h1>
      <p>The page you asked for could not be found.</p>
      <a class="btn btn-primary" href="/">Return to Home</a>
    </section>
  </main>
</body>
</html>`;
  setSecurityHeaders(res);
  res.writeHead(404, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Length': Buffer.byteLength(html)
  });
  res.end(html);
}

async function handleApi(req, res, requestUrl) {
  const pathname = requestUrl.pathname;
  const method = req.method || 'GET';

  if (pathname === '/api/health') {
    if (method !== 'GET') {
      sendJson(res, 405, { error: 'Method not allowed.' });
      return;
    }
    sendJson(res, 200, {
      status: 'ok',
      schemesLoaded: listSchemes().length
    });
    return;
  }

  if (pathname === '/api/stats') {
    if (method !== 'GET') {
      sendJson(res, 405, { error: 'Method not allowed.' });
      return;
    }
    sendJson(res, 200, getStats());
    return;
  }

  if (pathname === '/api/schemes') {
    if (method !== 'GET') {
      sendJson(res, 405, { error: 'Method not allowed.' });
      return;
    }
    const params = requestUrl.searchParams;
    const schemes = browseSchemes({
      q: params.get('q') || '',
      type: params.get('type') || 'all',
      course: params.get('course') || '',
      category: params.get('category') || '',
      state: params.get('state') || '',
      gender: params.get('gender') || '',
      need: params.get('need') || ''
    });
    sendJson(res, 200, {
      count: schemes.length,
      schemes
    });
    return;
  }

  if (pathname === '/api/check') {
    if (method !== 'POST') {
      sendJson(res, 405, { error: 'Method not allowed. Use POST /api/check.' });
      return;
    }
    const body = await readJsonBody(req);
    const validated = validateCheckInput(body);
    if (!validated.ok) {
      sendJson(res, 400, {
        error: validated.errors[0],
        errors: validated.errors
      });
      return;
    }

    // Match in memory only — student answers are never stored or logged.
    const matches = matchSchemes(validated.value);
    sendJson(res, 200, {
      count: matches.length,
      schemes: matches,
      message:
        matches.length === 0
          ? 'No schemes in our current list matched every criterion you entered. You can browse all schemes or explore more options on the National Scholarship Portal.'
          : undefined
    });
    return;
  }

  if (pathname === '/api/admin/login') {
    if (method !== 'POST') {
      sendJson(res, 405, { error: 'Method not allowed.' });
      return;
    }
    const body = await readJsonBody(req);
    const username = typeof body?.username === 'string' ? body.username.trim() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!safeEquals(username, ADMIN_USER) || !safeEquals(password, ADMIN_PASS)) {
      sendJson(res, 401, { error: 'Invalid username or password.' });
      return;
    }

    pruneExpiredSessions();
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = Date.now() + SESSION_TTL_MS;
    adminSessions.set(token, { username: ADMIN_USER, expiresAt });
    sendJson(res, 200, { token, username: ADMIN_USER, expiresAt });
    return;
  }

  if (pathname === '/api/admin/logout') {
    if (method !== 'POST') {
      sendJson(res, 405, { error: 'Method not allowed.' });
      return;
    }
    const session = getAdminSession(req);
    if (session) {
      adminSessions.delete(session.token);
    }
    sendJson(res, 200, { ok: true });
    return;
  }

  if (pathname === '/api/admin/session') {
    if (method !== 'GET') {
      sendJson(res, 405, { error: 'Method not allowed.' });
      return;
    }
    const session = requireAdmin(req, res);
    if (!session) return;
    sendJson(res, 200, { authenticated: true, username: session.username, expiresAt: session.expiresAt });
    return;
  }

  if (pathname === '/api/admin/schemes') {
    const session = requireAdmin(req, res);
    if (!session) return;

    if (method === 'GET') {
      sendJson(res, 200, { schemes: listSchemes() });
      return;
    }
    if (method === 'POST') {
      const body = await readJsonBody(req);
      const validated = validateScheme(body);
      if (!validated.ok) {
        sendJson(res, 400, { error: validated.errors[0], errors: validated.errors });
        return;
      }
      const created = createScheme(validated.value);
      sendJson(res, 201, { scheme: created });
      return;
    }
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  const schemeIdMatch = pathname.match(/^\/api\/admin\/schemes\/(\d+)$/);
  if (schemeIdMatch) {
    const session = requireAdmin(req, res);
    if (!session) return;
    const id = Number(schemeIdMatch[1]);

    if (method === 'PUT') {
      const body = await readJsonBody(req);
      const validated = validateScheme(body);
      if (!validated.ok) {
        sendJson(res, 400, { error: validated.errors[0], errors: validated.errors });
        return;
      }
      const updated = updateScheme(id, validated.value);
      if (!updated) {
        sendJson(res, 404, { error: 'Scheme not found.' });
        return;
      }
      sendJson(res, 200, { scheme: updated });
      return;
    }

    if (method === 'DELETE') {
      const deleted = deleteScheme(id);
      if (!deleted) {
        sendJson(res, 404, { error: 'Scheme not found.' });
        return;
      }
      sendJson(res, 200, { ok: true, id });
      return;
    }

    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  sendJson(res, 404, { error: 'API endpoint not found.' });
}

function createAppServer() {
  return http.createServer(async (req, res) => {
    try {
      const requestUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      const pathname = requestUrl.pathname;

      if (pathname.startsWith('/api/')) {
        await handleApi(req, res, requestUrl);
        return;
      }

      if (req.method !== 'GET' && req.method !== 'HEAD') {
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
      }

      if (Object.prototype.hasOwnProperty.call(PAGE_ROUTES, pathname)) {
        serveStaticFile(res, PAGE_ROUTES[pathname]);
        return;
      }

      const trimmedPath = pathname.replace(/^\/+/, '');
      if (!trimmedPath || trimmedPath.includes('..')) {
        sendNotFoundPage(res);
        return;
      }

      serveStaticFile(res, trimmedPath);
    } catch (err) {
      const statusCode = err?.statusCode || 500;
      const message =
        statusCode >= 500
          ? 'Something went wrong on the server. Please try again.'
          : err.message || 'Invalid request.';
      if (statusCode >= 500) {
        console.error('Server error:', err.message);
      }
      if (!res.headersSent) {
        sendJson(res, statusCode, { error: message });
      } else {
        res.end();
      }
    }
  });
}

if (require.main === module) {
  const count = initDatabase();
  const server = createAppServer();

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Loaded ${count} schemes into SQLite from schemes.json.`);
    console.log(`Scholarship & Government Scheme Eligibility Checker running at http://localhost:${PORT}`);
    if (!process.env.ADMIN_PASS) {
      console.log('Note: Using default local admin password. Set ADMIN_USER and ADMIN_PASS before public deployment.');
    }
  });

  const shutdown = () => {
    server.close(() => {
      closeDatabase();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

module.exports = { createAppServer };
