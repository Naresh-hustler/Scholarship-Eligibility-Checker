'use strict';

(function () {
  const TYPE_LABELS = {
    government: 'Government',
    welfare: 'Welfare Scheme',
    private: 'Private / CSR'
  };

  const NEED_LABELS = {
    disability: 'Disability ≥ 40%',
    top20: 'Top 20th percentile (Class 12)',
    merit85: 'High merit (85%+ / strong record)',
    minority: 'Minority community',
    farmerChild: 'Child of farmer',
    firstGen: 'First-generation / entrance merit',
    govtSchool: 'Government school background',
    hosteller: 'Hosteller / away from home',
    orphan: 'Orphan / martyred ward'
  };

  const form = document.getElementById('directory-filters');
  const qInput = document.getElementById('filter-q');
  const courseSelect = document.getElementById('filter-course');
  const categorySelect = document.getElementById('filter-category');
  const stateSelect = document.getElementById('filter-state');
  const resetBtn = document.getElementById('filter-reset');
  const tabBtns = Array.from(document.querySelectorAll('.tab-btn'));
  const countEl = document.getElementById('directory-count');
  const listEl = document.getElementById('directory-list');

  let activeType = 'all';
  let activeGender = '';
  let activeNeed = '';
  let searchTimer = null;

  function clearElement(el) {
    while (el.firstChild) {
      el.removeChild(el.firstChild);
    }
  }

  function formatIncome(maxIncome) {
    if (maxIncome === null || maxIncome === undefined) {
      return 'Varies by category (check portal)';
    }
    return `Up to ₹${Number(maxIncome).toLocaleString('en-IN')}/year`;
  }

  function setTypeTab(type) {
    activeType = type || 'all';
    tabBtns.forEach((btn) => {
      btn.setAttribute('aria-pressed', btn.dataset.type === activeType ? 'true' : 'false');
    });
  }

  function buildSchemeCard(scheme) {
    const typeKey = scheme.schemeType || 'government';
    const card = document.createElement('article');
    card.className = `scheme-card scheme-card--directory type-${typeKey}`;

    const head = document.createElement('div');
    head.className = 'scheme-card-head';

    const titleWrap = document.createElement('div');
    const title = document.createElement('h3');
    title.textContent = scheme.name;
    titleWrap.appendChild(title);

    if (scheme.provider) {
      const provider = document.createElement('p');
      provider.className = 'scheme-provider';
      provider.textContent = scheme.provider;
      titleWrap.appendChild(provider);
    }

    const badges = document.createElement('div');
    badges.className = 'badge-group';

    const typeBadge = document.createElement('span');
    typeBadge.className = `badge badge-${typeKey}`;
    typeBadge.textContent = TYPE_LABELS[typeKey] || 'Scholarship';
    badges.appendChild(typeBadge);

    head.appendChild(titleWrap);
    head.appendChild(badges);
    card.appendChild(head);

    const benefitP = document.createElement('p');
    benefitP.className = 'scheme-detail';
    const bLabel = document.createElement('strong');
    bLabel.textContent = 'Benefit: ';
    benefitP.appendChild(bLabel);
    benefitP.appendChild(document.createTextNode(scheme.benefit));
    card.appendChild(benefitP);

    const metaRow = document.createElement('div');
    metaRow.className = 'scheme-meta-row';
    const addMeta = (label, value) => {
      const span = document.createElement('span');
      const strong = document.createElement('strong');
      strong.textContent = `${label}: `;
      span.appendChild(strong);
      span.appendChild(document.createTextNode(value));
      metaRow.appendChild(span);
    };
    addMeta('Courses', scheme.courses.replace(/,/g, ', '));
    addMeta('Categories', scheme.categories.replace(/,/g, ', '));
    addMeta('Income', formatIncome(scheme.maxIncome));
    addMeta('State', scheme.state === 'All' ? 'All-India' : scheme.state);
    if (scheme.gender && scheme.gender !== 'All') {
      addMeta('Gender', scheme.gender);
    }
    if (scheme.needs && NEED_LABELS[scheme.needs]) {
      addMeta('Special condition', NEED_LABELS[scheme.needs]);
    }
    card.appendChild(metaRow);

    const noteP = document.createElement('p');
    noteP.className = 'scheme-detail';
    const nLabel = document.createElement('strong');
    nLabel.textContent = 'Note: ';
    noteP.appendChild(nLabel);
    noteP.appendChild(document.createTextNode(scheme.note));
    card.appendChild(noteP);

    const docsHeading = document.createElement('p');
    docsHeading.className = 'scheme-detail';
    const dStrong = document.createElement('strong');
    dStrong.textContent = 'Documents needed:';
    docsHeading.appendChild(dStrong);
    card.appendChild(docsHeading);

    const docsList = document.createElement('ul');
    docsList.className = 'docs-list';
    String(scheme.docs || '')
      .split(';')
      .map((item) => item.trim())
      .filter(Boolean)
      .forEach((doc) => {
        const li = document.createElement('li');
        li.textContent = doc;
        docsList.appendChild(li);
      });
    card.appendChild(docsList);

    const linkRow = document.createElement('div');
    linkRow.className = 'scheme-link-row';
    const link = document.createElement('a');
    link.className = 'official-link';
    link.href = scheme.link;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Visit official portal (opens in a new tab) ↗';
    linkRow.appendChild(link);
    card.appendChild(linkRow);

    return card;
  }

  async function fetchSchemes() {
    const params = new URLSearchParams();
    if (activeType !== 'all') params.set('type', activeType);
    if (qInput.value.trim()) params.set('q', qInput.value.trim());
    if (courseSelect.value) params.set('course', courseSelect.value);
    if (categorySelect.value) params.set('category', categorySelect.value);
    if (stateSelect.value) params.set('state', stateSelect.value);
    if (activeGender) params.set('gender', activeGender);
    if (activeNeed) params.set('need', activeNeed);

    try {
      const res = await fetch(`/api/schemes?${params.toString()}`);
      if (!res.ok) throw new Error('Request failed');
      const data = await res.json();
      const schemes = Array.isArray(data.schemes) ? data.schemes : [];

      clearElement(listEl);
      countEl.textContent = schemes.length === 1 ? '1 scheme found' : `${schemes.length} schemes found`;

      if (!schemes.length) {
        const box = document.createElement('div');
        box.className = 'no-match-box';
        const h3 = document.createElement('h3');
        h3.textContent = 'No schemes match those filters';
        const p = document.createElement('p');
        p.textContent = 'Try clearing your search term or switching back to "All schemes" to browse the full list.';
        box.appendChild(h3);
        box.appendChild(p);
        listEl.appendChild(box);
        return;
      }

      schemes.forEach((scheme) => listEl.appendChild(buildSchemeCard(scheme)));
    } catch {
      clearElement(listEl);
      countEl.textContent = 'Error loading';
      const err = document.createElement('div');
      err.className = 'alert alert-error';
      err.textContent = 'Could not load schemes from the server. Check that node server.js is running.';
      listEl.appendChild(err);
    }
  }

  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeGender = '';
      activeNeed = '';
      setTypeTab(btn.dataset.type);
      fetchSchemes();
    });
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    fetchSchemes();
  });

  qInput.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(fetchSchemes, 180);
  });

  [courseSelect, categorySelect, stateSelect].forEach((sel) => {
    sel.addEventListener('change', fetchSchemes);
  });

  resetBtn.addEventListener('click', () => {
    form.reset();
    activeGender = '';
    activeNeed = '';
    setTypeTab('all');
    fetchSchemes();
  });

  // Read initial deep-link filters from Home page shortcut cards.
  const initialParams = new URLSearchParams(window.location.search);
  const initType = initialParams.get('type');
  if (initType && ['all', 'government', 'welfare', 'private'].includes(initType)) {
    setTypeTab(initType);
  }
  if (initialParams.get('state') === 'Karnataka') {
    stateSelect.value = 'Karnataka';
  }
  if (initialParams.get('gender') === 'Female') {
    activeGender = 'Female';
  }
  if (initialParams.get('need')) {
    activeNeed = initialParams.get('need');
  }

  fetchSchemes();
})();
