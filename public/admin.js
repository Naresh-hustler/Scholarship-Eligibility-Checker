'use strict';

(function () {
  const TOKEN_KEY = 'scholarship_admin_token';
  const TYPE_LABELS = {
    government: 'Government',
    welfare: 'Welfare',
    private: 'Private / CSR'
  };

  const loginPanel = document.getElementById('login-panel');
  const loginForm = document.getElementById('login-form');
  const loginError = document.getElementById('login-error');
  const loginBtn = document.getElementById('login-btn');

  const adminPanel = document.getElementById('admin-panel');
  const adminUserLabel = document.getElementById('admin-user-label');
  const logoutBtn = document.getElementById('logout-btn');
  const adminFeedback = document.getElementById('admin-feedback');
  const schemesTbody = document.getElementById('schemes-tbody');

  const editorHeading = document.getElementById('editor-heading');
  const editorError = document.getElementById('editor-error');
  const schemeForm = document.getElementById('scheme-form');
  const schemeIdInput = document.getElementById('scheme-id');
  const schemeNameInput = document.getElementById('scheme-name');
  const schemeTypeInput = document.getElementById('scheme-type');
  const schemeProviderInput = document.getElementById('scheme-provider');
  const schemeBenefitInput = document.getElementById('scheme-benefit');
  const schemeCoursesContainer = document.getElementById('scheme-courses');
  const schemeCategoriesContainer = document.getElementById('scheme-categories');
  const schemeGenderInput = document.getElementById('scheme-gender');
  const schemeStateInput = document.getElementById('scheme-state');
  const schemeMaxIncomeInput = document.getElementById('scheme-max-income');
  const schemeNeedsInput = document.getElementById('scheme-needs');
  const schemeNoteInput = document.getElementById('scheme-note');
  const schemeDocsInput = document.getElementById('scheme-docs');
  const schemeLinkInput = document.getElementById('scheme-link');
  const saveSchemeBtn = document.getElementById('save-scheme-btn');
  const resetSchemeBtn = document.getElementById('reset-scheme-btn');

  let cachedSchemes = [];

  function getToken() {
    return sessionStorage.getItem(TOKEN_KEY) || '';
  }

  function setToken(token) {
    if (token) {
      sessionStorage.setItem(TOKEN_KEY, token);
    } else {
      sessionStorage.removeItem(TOKEN_KEY);
    }
  }

  function clearElement(el) {
    while (el.firstChild) {
      el.removeChild(el.firstChild);
    }
  }

  function showBox(el, message, typeClass) {
    el.textContent = message;
    el.className = `alert ${typeClass}`;
    el.classList.remove('hidden');
  }

  function hideBox(el) {
    el.textContent = '';
    el.classList.add('hidden');
  }

  function authHeaders() {
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${getToken()}`
    };
  }

  function formatRupees(value) {
    if (value === null || value === undefined || value === '') {
      return 'No filter';
    }
    return `₹${Number(value).toLocaleString('en-IN')}`;
  }

  function getCheckedValues(container) {
    return Array.from(container.querySelectorAll('input[type="checkbox"]:checked')).map(
      (input) => input.value
    );
  }

  function setCheckedValues(container, csv) {
    const selected = new Set(
      String(csv || '')
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean)
    );
    container.querySelectorAll('input[type="checkbox"]').forEach((input) => {
      input.checked = selected.has(input.value);
    });
  }

  function resetEditor() {
    schemeForm.reset();
    schemeIdInput.value = '';
    schemeTypeInput.value = 'government';
    editorHeading.textContent = 'Add a new scheme';
    saveSchemeBtn.textContent = 'Save scheme';
    hideBox(editorError);
    setCheckedValues(schemeCoursesContainer, '');
    setCheckedValues(schemeCategoriesContainer, '');
  }

  function populateEditor(scheme) {
    schemeIdInput.value = String(scheme.id);
    schemeNameInput.value = scheme.name;
    schemeTypeInput.value = scheme.schemeType || 'government';
    schemeProviderInput.value = scheme.provider || '';
    schemeBenefitInput.value = scheme.benefit;
    setCheckedValues(schemeCoursesContainer, scheme.courses);
    setCheckedValues(schemeCategoriesContainer, scheme.categories);
    schemeGenderInput.value = scheme.gender || 'All';
    schemeStateInput.value = scheme.state || 'All';
    schemeMaxIncomeInput.value =
      scheme.maxIncome === null || scheme.maxIncome === undefined ? '' : String(scheme.maxIncome);
    schemeNeedsInput.value = scheme.needs || '';
    schemeNoteInput.value = scheme.note;
    schemeDocsInput.value = scheme.docs;
    schemeLinkInput.value = scheme.link;
    editorHeading.textContent = `Edit scheme: ${scheme.name}`;
    saveSchemeBtn.textContent = 'Update scheme';
    hideBox(editorError);
    schemeForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
    schemeNameInput.focus();
  }

  function showSignedOut() {
    setToken('');
    adminPanel.classList.add('hidden');
    loginPanel.classList.remove('hidden');
    resetEditor();
  }

  function renderTable() {
    clearElement(schemesTbody);

    if (!cachedSchemes.length) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 6;
      td.textContent = 'No schemes currently in the database.';
      tr.appendChild(td);
      schemesTbody.appendChild(tr);
      return;
    }

    cachedSchemes.forEach((scheme) => {
      const typeKey = scheme.schemeType || 'government';
      const tr = document.createElement('tr');

      const nameTd = document.createElement('td');
      const strong = document.createElement('strong');
      strong.textContent = scheme.name;
      nameTd.appendChild(strong);
      if (scheme.provider) {
        const prov = document.createElement('div');
        prov.className = 'field-hint';
        prov.textContent = scheme.provider;
        nameTd.appendChild(prov);
      }

      const typeTd = document.createElement('td');
      const badge = document.createElement('span');
      badge.className = `badge badge-${typeKey}`;
      badge.textContent = TYPE_LABELS[typeKey] || typeKey;
      typeTd.appendChild(badge);

      const coursesTd = document.createElement('td');
      coursesTd.textContent = scheme.courses.replace(/,/g, ', ');

      const incomeTd = document.createElement('td');
      incomeTd.textContent = formatRupees(scheme.maxIncome);

      const stateTd = document.createElement('td');
      stateTd.textContent = scheme.needs ? `${scheme.state} · ${scheme.needs}` : scheme.state;

      const actionsTd = document.createElement('td');
      const actionWrap = document.createElement('div');
      actionWrap.className = 'table-actions';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn btn-secondary btn-small';
      editBtn.textContent = 'Edit';
      editBtn.addEventListener('click', () => populateEditor(scheme));

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'btn btn-danger btn-small';
      deleteBtn.textContent = 'Delete';
      deleteBtn.addEventListener('click', () => handleDelete(scheme));

      actionWrap.appendChild(editBtn);
      actionWrap.appendChild(deleteBtn);
      actionsTd.appendChild(actionWrap);

      tr.appendChild(nameTd);
      tr.appendChild(typeTd);
      tr.appendChild(coursesTd);
      tr.appendChild(incomeTd);
      tr.appendChild(stateTd);
      tr.appendChild(actionsTd);

      schemesTbody.appendChild(tr);
    });
  }

  async function loadSchemes() {
    const res = await fetch('/api/admin/schemes', { headers: authHeaders() });
    if (res.status === 401) {
      showSignedOut();
      showBox(loginError, 'Your session expired. Please sign in again.', 'alert-error');
      return false;
    }
    const data = await res.json();
    cachedSchemes = Array.isArray(data.schemes) ? data.schemes : [];
    renderTable();
    return true;
  }

  async function handleDelete(scheme) {
    hideBox(adminFeedback);
    if (!window.confirm(`Delete "${scheme.name}" from the database and schemes.json?`)) {
      return;
    }
    const res = await fetch(`/api/admin/schemes/${scheme.id}`, {
      method: 'DELETE',
      headers: authHeaders()
    });
    if (res.status === 401) {
      showSignedOut();
      return;
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      showBox(adminFeedback, data.error || 'Could not delete scheme.', 'alert-error');
      return;
    }
    if (schemeIdInput.value === String(scheme.id)) {
      resetEditor();
    }
    await loadSchemes();
    showBox(adminFeedback, `Deleted "${scheme.name}".`, 'alert-success');
  }

  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    hideBox(loginError);
    loginBtn.disabled = true;

    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: loginForm.username.value.trim(),
          password: loginForm.password.value
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showBox(loginError, data.error || 'Sign-in failed.', 'alert-error');
        return;
      }

      setToken(data.token);
      adminUserLabel.textContent = data.username || 'admin';
      loginForm.reset();
      loginPanel.classList.add('hidden');
      adminPanel.classList.remove('hidden');
      await loadSchemes();
    } catch {
      showBox(loginError, 'Could not reach server. Ensure "node server.js" is running.', 'alert-error');
    } finally {
      loginBtn.disabled = false;
    }
  });

  logoutBtn.addEventListener('click', async () => {
    try {
      await fetch('/api/admin/logout', { method: 'POST', headers: authHeaders() });
    } catch {
      // Ignore network errors during logout cleanup.
    }
    hideBox(adminFeedback);
    showSignedOut();
  });

  schemeForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    hideBox(editorError);
    hideBox(adminFeedback);

    const courses = getCheckedValues(schemeCoursesContainer);
    const categories = getCheckedValues(schemeCategoriesContainer);
    const maxIncomeText = schemeMaxIncomeInput.value.trim();

    const payload = {
      name: schemeNameInput.value.trim(),
      schemeType: schemeTypeInput.value,
      provider: schemeProviderInput.value.trim(),
      benefit: schemeBenefitInput.value.trim(),
      courses: courses.join(','),
      categories: categories.join(','),
      gender: schemeGenderInput.value,
      state: schemeStateInput.value,
      maxIncome: maxIncomeText === '' ? null : Number(maxIncomeText),
      needs: schemeNeedsInput.value,
      note: schemeNoteInput.value.trim(),
      docs: schemeDocsInput.value.trim(),
      link: schemeLinkInput.value.trim()
    };

    const editingId = schemeIdInput.value.trim();
    const url = editingId ? `/api/admin/schemes/${editingId}` : '/api/admin/schemes';
    const method = editingId ? 'PUT' : 'POST';

    saveSchemeBtn.disabled = true;
    try {
      const res = await fetch(url, {
        method,
        headers: authHeaders(),
        body: JSON.stringify(payload)
      });
      if (res.status === 401) {
        showSignedOut();
        showBox(loginError, 'Your session expired. Please sign in again.', 'alert-error');
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const message = Array.isArray(data.errors) ? data.errors.join(' ') : data.error || 'Could not save scheme.';
        showBox(editorError, message, 'alert-error');
        return;
      }
      resetEditor();
      await loadSchemes();
      showBox(
        adminFeedback,
        editingId ? 'Scheme updated and saved to schemes.json.' : 'New scheme added and saved to schemes.json.',
        'alert-success'
      );
    } catch {
      showBox(editorError, 'Could not reach server.', 'alert-error');
    } finally {
      saveSchemeBtn.disabled = false;
    }
  });

  resetSchemeBtn.addEventListener('click', resetEditor);

  (async function restoreSession() {
    if (!getToken()) return;
    try {
      const res = await fetch('/api/admin/session', { headers: authHeaders() });
      if (!res.ok) {
        showSignedOut();
        return;
      }
      const data = await res.json();
      adminUserLabel.textContent = data.username || 'admin';
      loginPanel.classList.add('hidden');
      adminPanel.classList.remove('hidden');
      await loadSchemes();
    } catch {
      showSignedOut();
    }
  })();
})();
