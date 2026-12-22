'use strict';

(function () {
  const totalEl = document.getElementById('stat-total');
  const govtEl = document.getElementById('stat-govt');
  const privateEl = document.getElementById('stat-private');
  const featuredGrid = document.getElementById('featured-grid');

  const TYPE_LABELS = {
    government: 'Government',
    welfare: 'Welfare Scheme',
    private: 'Private / CSR'
  };

  function clearElement(el) {
    while (el.firstChild) {
      el.removeChild(el.firstChild);
    }
  }

  function buildFeaturedCard(scheme) {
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

    const badge = document.createElement('span');
    badge.className = `badge badge-${typeKey}`;
    badge.textContent = TYPE_LABELS[typeKey] || 'Scholarship';

    head.appendChild(titleWrap);
    head.appendChild(badge);
    card.appendChild(head);

    const benefitP = document.createElement('p');
    benefitP.className = 'scheme-detail';
    const strong = document.createElement('strong');
    strong.textContent = 'Benefit: ';
    benefitP.appendChild(strong);
    benefitP.appendChild(document.createTextNode(scheme.benefit));
    card.appendChild(benefitP);

    const linkRow = document.createElement('div');
    linkRow.className = 'scheme-link-row';
    const link = document.createElement('a');
    link.className = 'official-link';
    link.href = scheme.link;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Official portal ↗';
    linkRow.appendChild(link);
    card.appendChild(linkRow);

    return card;
  }

  async function loadStats() {
    try {
      const res = await fetch('/api/stats');
      if (!res.ok) return;
      const stats = await res.json();
      if (totalEl) totalEl.textContent = String(stats.total);
      if (govtEl) govtEl.textContent = String((stats.government || 0) + (stats.welfare || 0));
      if (privateEl) privateEl.textContent = String(stats.private || 0);

      if (featuredGrid && Array.isArray(stats.featured)) {
        clearElement(featuredGrid);
        stats.featured.forEach((scheme) => featuredGrid.appendChild(buildFeaturedCard(scheme)));
      }
    } catch {
      if (featuredGrid) {
        clearElement(featuredGrid);
        const hint = document.createElement('p');
        hint.className = 'field-hint';
        hint.textContent = 'Visit the Browse Schemes directory to view all available scholarships.';
        featuredGrid.appendChild(hint);
      }
    }
  }

  loadStats();
})();
