'use strict';

(function () {
  const TYPE_LABELS = {
    government: 'Government',
    welfare: 'Welfare Scheme',
    private: 'Private / CSR'
  };

  const EXTRA_FLAGS = [
    'disability',
    'top20',
    'merit85',
    'firstGen',
    'govtSchool',
    'minority',
    'farmerChild',
    'hosteller',
    'orphan'
  ];

  const form = document.getElementById('eligibility-form');
  const submitBtn = document.getElementById('submit-btn');
  const clearBtn = document.getElementById('clear-btn');
  const formError = document.getElementById('form-error');
  const resultsSection = document.getElementById('results-section');
  const resultsCount = document.getElementById('results-count');
  const resultsContainer = document.getElementById('results-container');

  function clearElement(el) {
    while (el.firstChild) {
      el.removeChild(el.firstChild);
    }
  }

  function showErrors(messages) {
    clearElement(formError);
    if (messages.length === 1) {
      formError.textContent = messages[0];
    } else {
      const heading = document.createElement('strong');
      heading.textContent = 'Please fix the following before checking eligibility:';
      const list = document.createElement('ul');
      messages.forEach((msg) => {
        const li = document.createElement('li');
        li.textContent = msg;
        list.appendChild(li);
      });
      formError.appendChild(heading);
      formError.appendChild(list);
    }
    formError.classList.remove('hidden');
    formError.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function hideErrors() {
    clearElement(formError);
    formError.classList.add('hidden');
  }

  function buildSchemeCard(scheme) {
    const typeKey = scheme.schemeType || 'government';
    const card = document.createElement('article');
    card.className = 'scheme-card';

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

    const matchBadge = document.createElement('span');
    matchBadge.className = 'badge badge-match';
    matchBadge.textContent = 'Possible match';

    badges.appendChild(typeBadge);
    badges.appendChild(matchBadge);

    head.appendChild(titleWrap);
    head.appendChild(badges);
    card.appendChild(head);

    const benefitP = document.createElement('p');
    benefitP.className = 'scheme-detail';
    const benefitLabel = document.createElement('strong');
    benefitLabel.textContent = 'Benefit: ';
    benefitP.appendChild(benefitLabel);
    benefitP.appendChild(document.createTextNode(scheme.benefit));
    card.appendChild(benefitP);

    const noteP = document.createElement('p');
    noteP.className = 'scheme-detail';
    const noteLabel = document.createElement('strong');
    noteLabel.textContent = 'Note: ';
    noteP.appendChild(noteLabel);
    noteP.appendChild(document.createTextNode(scheme.note));
    card.appendChild(noteP);

    const docsHeading = document.createElement('p');
    docsHeading.className = 'scheme-detail';
    const docsStrong = document.createElement('strong');
    docsStrong.textContent = 'Documents needed:';
    docsHeading.appendChild(docsStrong);
    card.appendChild(docsHeading);

    const docsList = document.createElement('ul');
    docsList.className = 'docs-list';
    String(scheme.docs || '')
      .split(';')
      .map((item) => item.trim())
      .filter(Boolean)
      .forEach((docItem) => {
        const li = document.createElement('li');
        li.textContent = docItem;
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

  function renderNoMatches(message) {
    const box = document.createElement('div');
    box.className = 'no-match-box';

    const heading = document.createElement('h3');
    heading.textContent = 'No exact matches in our current list';

    const body = document.createElement('p');
    body.textContent =
      message ||
      'No schemes in our current database matched all the details you entered. Other central, state, or private scholarships may still be open to you.';

    const hint = document.createElement('p');
    hint.textContent =
      'Try ticking any relevant optional criteria, browsing the full directory, or exploring more verified schemes directly on the National Scholarship Portal.';

    const actions = document.createElement('div');
    actions.className = 'no-match-actions';

    const nspLink = document.createElement('a');
    nspLink.className = 'btn btn-primary';
    nspLink.href = 'https://scholarships.gov.in/';
    nspLink.target = '_blank';
    nspLink.rel = 'noopener noreferrer';
    nspLink.textContent = 'Explore National Scholarship Portal ↗';

    const browseLink = document.createElement('a');
    browseLink.className = 'btn btn-secondary';
    browseLink.href = '/schemes';
    browseLink.textContent = 'Browse all 34 schemes';

    actions.appendChild(nspLink);
    actions.appendChild(browseLink);

    box.appendChild(heading);
    box.appendChild(body);
    box.appendChild(hint);
    box.appendChild(actions);
    resultsContainer.appendChild(box);
  }

  function renderResults(data) {
    clearElement(resultsContainer);
    const schemes = Array.isArray(data.schemes) ? data.schemes : [];

    if (schemes.length === 0) {
      resultsCount.textContent = '0 matches';
      renderNoMatches(data.message);
    } else {
      resultsCount.textContent =
        schemes.length === 1 ? '1 matching scheme' : `${schemes.length} matching schemes`;
      const list = document.createElement('div');
      list.className = 'scheme-list';
      schemes.forEach((scheme) => list.appendChild(buildSchemeCard(scheme)));
      resultsContainer.appendChild(list);
    }

    resultsSection.classList.remove('hidden');
    resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function collectAndValidate() {
    const course = form.course.value;
    const gender = form.gender.value;
    const category = form.category.value;
    const state = form.state.value;
    const schemeType = form.schemeType ? form.schemeType.value : 'all';
    const incomeText = form.income.value.trim();

    const errors = [];
    if (!course) errors.push('Select your current course.');
    if (!gender) errors.push('Select your gender.');
    if (!category) errors.push('Select your category (General, SC, ST, or OBC).');
    if (!state) errors.push('Select your home state (Karnataka or Other state / UT).');

    const cleanedIncome = incomeText.replace(/[,₹\s]/g, '');
    const income = cleanedIncome === '' ? NaN : Number(cleanedIncome);
    if (!Number.isFinite(income) || income < 0) {
      errors.push('Enter a valid annual family income in rupees (0 or higher).');
    }

    if (errors.length) {
      return { ok: false, errors };
    }

    const payload = {
      course,
      gender,
      category,
      state,
      schemeType,
      income: Math.round(income)
    };
    EXTRA_FLAGS.forEach((flag) => {
      payload[flag] = Boolean(form[flag] && form[flag].checked);
    });

    return { ok: true, payload };
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    hideErrors();

    const check = collectAndValidate();
    if (!check.ok) {
      showErrors(check.errors);
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Checking…';

    try {
      const response = await fetch('/api/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(check.payload)
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const errors = Array.isArray(data.errors) && data.errors.length
          ? data.errors
          : [data.error || 'Could not check eligibility right now. Please try again.'];
        showErrors(errors);
        return;
      }

      renderResults(data);
    } catch {
      showErrors([
        'Could not reach the server. Check that "node server.js" is running and try again.'
      ]);
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Show matching schemes';
    }
  });

  clearBtn.addEventListener('click', () => {
    form.reset();
    hideErrors();
    clearElement(resultsContainer);
    resultsCount.textContent = '';
    resultsSection.classList.add('hidden');
    form.course.focus();
  });
})();
