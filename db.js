'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'schemes.sqlite');
const SCHEMES_JSON_PATH = path.join(__dirname, 'schemes.json');

const ALLOWED_COURSES = [
  'PUC',
  'technical diploma',
  'BE/BTech',
  'other degree',
  'postgraduate'
];
const ALLOWED_GENDERS = ['Female', 'Male', 'Other'];
const ALLOWED_SCHEME_GENDERS = ['All', 'Female', 'Male', 'Other'];
const ALLOWED_CATEGORIES = ['General', 'SC', 'ST', 'OBC'];
const ALLOWED_STATES = ['Karnataka', 'other'];
const ALLOWED_SCHEME_STATES = ['All', 'Karnataka', 'other'];
const ALLOWED_SCHEME_TYPES = ['government', 'welfare', 'private'];
const ALLOWED_FILTER_TYPES = ['all', ...ALLOWED_SCHEME_TYPES];
const ALLOWED_NEEDS = [
  '',
  'disability',
  'top20',
  'orphan',
  'minority',
  'farmerChild',
  'firstGen',
  'hosteller',
  'govtSchool',
  'merit85'
];
const OPTIONAL_NEED_FLAGS = [
  'disability',
  'top20',
  'orphan',
  'minority',
  'farmerChild',
  'firstGen',
  'hosteller',
  'govtSchool',
  'merit85'
];

let db = null;

function splitList(value) {
  return String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function isValidHttpUrl(value) {
  try {
    const parsed = new URL(String(value || '').trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function validateScheme(raw) {
  const errors = [];
  const name = typeof raw?.name === 'string' ? raw.name.trim() : '';
  const schemeType =
    typeof raw?.schemeType === 'string' && raw.schemeType.trim()
      ? raw.schemeType.trim().toLowerCase()
      : 'government';
  const provider = typeof raw?.provider === 'string' ? raw.provider.trim() : '';
  const benefit = typeof raw?.benefit === 'string' ? raw.benefit.trim() : '';
  const note = typeof raw?.note === 'string' ? raw.note.trim() : '';
  const docs = typeof raw?.docs === 'string' ? raw.docs.trim() : '';
  const link = typeof raw?.link === 'string' ? raw.link.trim() : '';
  const gender = typeof raw?.gender === 'string' ? raw.gender.trim() : 'All';
  const state = typeof raw?.state === 'string' ? raw.state.trim() : 'All';
  const needs = typeof raw?.needs === 'string' ? raw.needs.trim() : '';

  const coursesArr = Array.isArray(raw?.courses)
    ? raw.courses.map((c) => String(c).trim()).filter(Boolean)
    : splitList(raw?.courses);
  const categoriesArr = Array.isArray(raw?.categories)
    ? raw.categories.map((c) => String(c).trim()).filter(Boolean)
    : splitList(raw?.categories);

  let maxIncome = null;
  if (raw?.maxIncome !== null && raw?.maxIncome !== undefined && raw?.maxIncome !== '') {
    const parsedIncome = Number(raw.maxIncome);
    if (!Number.isFinite(parsedIncome) || parsedIncome < 0) {
      errors.push('Maximum income must be a non-negative number, or left blank for no filter.');
    } else {
      maxIncome = Math.round(parsedIncome);
    }
  }

  if (!name || name.length > 180) {
    errors.push('Scheme name is required (maximum 180 characters).');
  }
  if (!ALLOWED_SCHEME_TYPES.includes(schemeType)) {
    errors.push(`Scheme type must be one of: ${ALLOWED_SCHEME_TYPES.join(', ')}.`);
  }
  if (provider.length > 140) {
    errors.push('Provider name must be 140 characters or fewer.');
  }
  if (!benefit || benefit.length > 400) {
    errors.push('Benefit description is required (maximum 400 characters).');
  }
  if (!coursesArr.length || coursesArr.some((c) => !ALLOWED_COURSES.includes(c))) {
    errors.push(`Courses must be one or more of: ${ALLOWED_COURSES.join(', ')}.`);
  }
  if (!ALLOWED_SCHEME_GENDERS.includes(gender)) {
    errors.push(`Gender must be one of: ${ALLOWED_SCHEME_GENDERS.join(', ')}.`);
  }
  if (!categoriesArr.length || categoriesArr.some((c) => !ALLOWED_CATEGORIES.includes(c))) {
    errors.push(`Categories must be one or more of: ${ALLOWED_CATEGORIES.join(', ')}.`);
  }
  if (!ALLOWED_SCHEME_STATES.includes(state)) {
    errors.push(`State must be one of: ${ALLOWED_SCHEME_STATES.join(', ')}.`);
  }
  if (!ALLOWED_NEEDS.includes(needs)) {
    errors.push(`Special condition (needs) must be one of: ${ALLOWED_NEEDS.filter(Boolean).join(', ')} (or empty).`);
  }
  if (!note || note.length > 800) {
    errors.push('Note is required (maximum 800 characters).');
  }
  if (!docs || docs.length > 1000) {
    errors.push('Documents needed is required (maximum 1000 characters).');
  }
  if (!isValidHttpUrl(link)) {
    errors.push('Official link must be a valid http:// or https:// URL.');
  }

  if (errors.length) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      name,
      schemeType,
      provider,
      benefit,
      courses: [...new Set(coursesArr)].join(','),
      gender,
      maxIncome,
      categories: [...new Set(categoriesArr)].join(','),
      state,
      needs,
      note,
      docs,
      link
    }
  };
}

function validateCheckInput(raw) {
  const errors = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, errors: ['Please submit valid eligibility details as JSON.'] };
  }

  const course = typeof raw.course === 'string' ? raw.course.trim() : '';
  const gender = typeof raw.gender === 'string' ? raw.gender.trim() : '';
  const category = typeof raw.category === 'string' ? raw.category.trim() : '';
  const state = typeof raw.state === 'string' ? raw.state.trim() : '';
  const schemeType =
    typeof raw.schemeType === 'string' && raw.schemeType.trim()
      ? raw.schemeType.trim().toLowerCase()
      : 'all';

  if (!ALLOWED_COURSES.includes(course)) {
    errors.push('Please select a valid course.');
  }
  if (!ALLOWED_GENDERS.includes(gender)) {
    errors.push('Please select a valid gender option.');
  }
  if (!ALLOWED_CATEGORIES.includes(category)) {
    errors.push('Please select a valid category (General, SC, ST, or OBC).');
  }
  if (!ALLOWED_STATES.includes(state)) {
    errors.push('Please select your home state (Karnataka or other).');
  }
  if (!ALLOWED_FILTER_TYPES.includes(schemeType)) {
    errors.push('Please select a valid scheme type filter.');
  }

  const incomeRaw = raw.income;
  let income = NaN;
  if (typeof incomeRaw === 'number') {
    income = incomeRaw;
  } else if (typeof incomeRaw === 'string') {
    const cleaned = incomeRaw.replace(/[,₹\s]/g, '');
    if (cleaned !== '') {
      income = Number(cleaned);
    }
  }

  if (!Number.isFinite(income) || income < 0 || income > 1000000000) {
    errors.push('Please enter a valid annual family income in rupees (0 or higher).');
  }

  const flags = {};
  OPTIONAL_NEED_FLAGS.forEach((flag) => {
    flags[flag] = raw[flag] === true;
  });

  if (errors.length) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      course,
      gender,
      category,
      state,
      schemeType,
      income: Math.round(income),
      ...flags
    }
  };
}

function initDatabase() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  if (db) {
    db.close();
  }

  db = new DatabaseSync(DB_PATH);

  // Rebuild schemes table fresh from schemes.json on every server start.
  db.exec(`
    DROP TABLE IF EXISTS schemes;
    CREATE TABLE schemes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      schemeType TEXT NOT NULL DEFAULT 'government',
      provider TEXT NOT NULL DEFAULT '',
      benefit TEXT NOT NULL,
      courses TEXT NOT NULL,
      gender TEXT NOT NULL,
      maxIncome INTEGER,
      categories TEXT NOT NULL,
      state TEXT NOT NULL,
      needs TEXT NOT NULL DEFAULT '',
      note TEXT NOT NULL,
      docs TEXT NOT NULL,
      link TEXT NOT NULL
    );
  `);

  const rawJson = fs.readFileSync(SCHEMES_JSON_PATH, 'utf8');
  const seedSchemes = JSON.parse(rawJson);

  if (!Array.isArray(seedSchemes)) {
    throw new Error('schemes.json must contain a JSON array of scheme objects.');
  }

  const insertStmt = db.prepare(`
    INSERT INTO schemes (name, schemeType, provider, benefit, courses, gender, maxIncome, categories, state, needs, note, docs, link)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  db.exec('BEGIN');
  try {
    seedSchemes.forEach((entry, index) => {
      const checked = validateScheme(entry);
      if (!checked.ok) {
        throw new Error(`Invalid seed scheme at index ${index}: ${checked.errors.join(' ')}`);
      }
      const s = checked.value;
      insertStmt.run(
        s.name,
        s.schemeType,
        s.provider,
        s.benefit,
        s.courses,
        s.gender,
        s.maxIncome,
        s.categories,
        s.state,
        s.needs,
        s.note,
        s.docs,
        s.link
      );
    });
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return seedSchemes.length;
}

function getDb() {
  if (!db) {
    initDatabase();
  }
  return db;
}

function syncSchemesJson() {
  const rows = listSchemes().map(({ id, ...rest }) => rest);
  const tempPath = `${SCHEMES_JSON_PATH}.tmp`;
  fs.writeFileSync(tempPath, `${JSON.stringify(rows, null, 2)}\n`, 'utf8');
  fs.renameSync(tempPath, SCHEMES_JSON_PATH);
}

const SELECT_ALL_SQL =
  'SELECT id, name, schemeType, provider, benefit, courses, gender, maxIncome, categories, state, needs, note, docs, link FROM schemes';

function listSchemes() {
  return getDb().prepare(`${SELECT_ALL_SQL} ORDER BY id ASC`).all();
}

function getSchemeById(id) {
  return getDb().prepare(`${SELECT_ALL_SQL} WHERE id = ?`).get(id) || null;
}

function createScheme(data) {
  const result = getDb()
    .prepare(
      `INSERT INTO schemes (name, schemeType, provider, benefit, courses, gender, maxIncome, categories, state, needs, note, docs, link)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      data.name,
      data.schemeType,
      data.provider,
      data.benefit,
      data.courses,
      data.gender,
      data.maxIncome,
      data.categories,
      data.state,
      data.needs,
      data.note,
      data.docs,
      data.link
    );
  syncSchemesJson();
  return getSchemeById(Number(result.lastInsertRowid));
}

function updateScheme(id, data) {
  const result = getDb()
    .prepare(
      `UPDATE schemes
       SET name = ?, schemeType = ?, provider = ?, benefit = ?, courses = ?, gender = ?, maxIncome = ?, categories = ?, state = ?, needs = ?, note = ?, docs = ?, link = ?
       WHERE id = ?`
    )
    .run(
      data.name,
      data.schemeType,
      data.provider,
      data.benefit,
      data.courses,
      data.gender,
      data.maxIncome,
      data.categories,
      data.state,
      data.needs,
      data.note,
      data.docs,
      data.link,
      id
    );
  if (result.changes === 0) {
    return null;
  }
  syncSchemesJson();
  return getSchemeById(id);
}

function deleteScheme(id) {
  const result = getDb().prepare('DELETE FROM schemes WHERE id = ?').run(id);
  if (result.changes === 0) {
    return false;
  }
  syncSchemesJson();
  return true;
}

function formatPublicScheme(scheme) {
  return {
    id: scheme.id,
    name: scheme.name,
    schemeType: scheme.schemeType,
    provider: scheme.provider,
    benefit: scheme.benefit,
    courses: scheme.courses,
    gender: scheme.gender,
    categories: scheme.categories,
    state: scheme.state,
    needs: scheme.needs,
    maxIncome: scheme.maxIncome,
    note: scheme.note,
    docs: scheme.docs,
    link: scheme.link
  };
}

function getStats() {
  const all = listSchemes();
  const government = all.filter((s) => s.schemeType === 'government').length;
  const welfare = all.filter((s) => s.schemeType === 'welfare').length;
  const privateCount = all.filter((s) => s.schemeType === 'private').length;
  const karnataka = all.filter((s) => s.state === 'Karnataka').length;

  const featured = [
    all.find((s) => s.schemeType === 'government' && s.name.includes('Pragati')) ||
      all.find((s) => s.schemeType === 'government'),
    all.find((s) => s.schemeType === 'welfare' && s.name.includes('Vidyasiri')) ||
      all.find((s) => s.schemeType === 'welfare'),
    all.find((s) => s.schemeType === 'private' && s.name.includes('Reliance')) ||
      all.find((s) => s.schemeType === 'private')
  ]
    .filter(Boolean)
    .map(formatPublicScheme);

  return {
    total: all.length,
    government,
    welfare,
    private: privateCount,
    karnataka,
    featured
  };
}

function browseSchemes(filters = {}) {
  const q = String(filters.q || '').trim().toLowerCase();
  const type = String(filters.type || 'all').trim().toLowerCase();
  const course = String(filters.course || '').trim().toLowerCase();
  const category = String(filters.category || '').trim().toLowerCase();
  const state = String(filters.state || '').trim().toLowerCase();
  const gender = String(filters.gender || '').trim().toLowerCase();
  const need = String(filters.need || '').trim().toLowerCase();

  return listSchemes()
    .filter((scheme) => {
      if (type && type !== 'all' && scheme.schemeType.toLowerCase() !== type) {
        return false;
      }
      if (course) {
        const list = splitList(scheme.courses).map((c) => c.toLowerCase());
        if (!list.includes(course)) return false;
      }
      if (category) {
        const list = splitList(scheme.categories).map((c) => c.toLowerCase());
        if (!list.includes(category)) return false;
      }
      if (state === 'karnataka' && scheme.state.toLowerCase() !== 'karnataka') {
        return false;
      }
      if (state === 'all-india' && scheme.state.toLowerCase() !== 'all') {
        return false;
      }
      if (gender === 'female' && scheme.gender.toLowerCase() !== 'female') {
        return false;
      }
      if (need && String(scheme.needs || '').trim().toLowerCase() !== need) {
        return false;
      }
      if (q) {
        const haystack = [
          scheme.name,
          scheme.provider,
          scheme.benefit,
          scheme.note,
          scheme.schemeType,
          scheme.courses,
          scheme.categories
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    })
    .map(formatPublicScheme);
}

function matchSchemes(criteria) {
  const allSchemes = listSchemes();
  const targetCourse = criteria.course.toLowerCase();
  const targetGender = criteria.gender.toLowerCase();
  const targetCategory = criteria.category.toLowerCase();
  const targetState = criteria.state.toLowerCase();
  const targetType = (criteria.schemeType || 'all').toLowerCase();

  return allSchemes
    .filter((scheme) => {
      if (targetType !== 'all' && scheme.schemeType.toLowerCase() !== targetType) {
        return false;
      }

      const courseMatch = splitList(scheme.courses)
        .map((c) => c.toLowerCase())
        .includes(targetCourse);
      if (!courseMatch) return false;

      const schemeGender = scheme.gender.trim().toLowerCase();
      if (schemeGender !== 'all' && schemeGender !== targetGender) return false;

      if (scheme.maxIncome !== null && scheme.maxIncome !== undefined) {
        if (criteria.income > Number(scheme.maxIncome)) return false;
      }

      const categoryMatch = splitList(scheme.categories)
        .map((c) => c.toLowerCase())
        .includes(targetCategory);
      if (!categoryMatch) return false;

      const schemeState = scheme.state.trim().toLowerCase();
      if (schemeState !== 'all' && schemeState !== targetState) return false;

      const needs = String(scheme.needs || '').trim();
      if (needs && OPTIONAL_NEED_FLAGS.includes(needs) && !criteria[needs]) {
        return false;
      }

      return true;
    })
    .map(formatPublicScheme);
}

function closeDatabase() {
  if (db) {
    db.close();
    db = null;
  }
}

module.exports = {
  ALLOWED_COURSES,
  ALLOWED_GENDERS,
  ALLOWED_SCHEME_GENDERS,
  ALLOWED_CATEGORIES,
  ALLOWED_STATES,
  ALLOWED_SCHEME_STATES,
  ALLOWED_SCHEME_TYPES,
  ALLOWED_NEEDS,
  OPTIONAL_NEED_FLAGS,
  initDatabase,
  closeDatabase,
  validateScheme,
  validateCheckInput,
  listSchemes,
  getSchemeById,
  createScheme,
  updateScheme,
  deleteScheme,
  getStats,
  browseSchemes,
  matchSchemes
};
