/* ═══════════════════════════════════════════════════════════
   Atlas Financial Advisory — Assets & Liabilities Module
   js/assets.js
   Loaded when the Assets & Liabilities tab is active.
═══════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  /* ── Storage key ─────────────────────────────────────── */
  const STORAGE_KEY = 'atlas_assets_v2';
  const INSURANCE_KEY = 'atlas_insurance_v1';

  /* ── Card config ─────────────────────────────────────── */
  /*
    Dynamic cards: arrays of { name, value } rows, persisted.
    Fixed cards:   flat objects of { key: value }, persisted.

    Asset categorisation for ratios:
      liquid       — Liquid Assets card + Cash Savings card
      invested     — Investment Property + CPF (all) + Liquid Assets + Locked Assets
                     (excludes Residential Property, Cash Savings, Car)
      invested_ex_cpf — Investment Property + Liquid Assets + Locked Assets + CPFIS-OA + CPFIS-SA
                        (excludes Res Property, Cash Savings, Car, OA, SA, MA, RA)
      cpf          — OA + SA + MA + RA + CPFIS-OA + CPFIS-SA
      property     — Residential Property + Investment Property
      non_liquid   — Locked Assets + Residential Property + Investment Property
  */
  const DYNAMIC_CARDS = {
    'res-property': { defaultRows: [{ name: '', value: '' }] },
    'inv-property': { defaultRows: [{ name: '', value: '' }] },
    'car':          { defaultRows: [{ name: '', value: '' }] },
    'cash':         { defaultRows: [{ name: 'Bank', value: '' }] },
    'liquid':       { defaultRows: [{ name: '', value: '' }] },
    'locked':       { defaultRows: [
                        { name: 'Endowment Plan', value: '' },
                        { name: 'SRS Account',    value: '' },
                        { name: 'Fixed Deposit',  value: '' },
                        { name: 'Bond Holdings',  value: '' },
                      ] },
    'prop-loans':   { defaultRows: [{ name: '', value: '' }] },
    'car-loans':    { defaultRows: [{ name: '', value: '' }] },
    'liab-others':  { defaultRows: [{ name: '', value: '' }] },
  };

  const FIXED_ASSET_CARDS = {
    'cpf':          { keys: ['oa','sa','ma','ra','cpfis_oa','cpfis_sa'] },
    'personal-debt':{ keys: ['personal_loan','credit_card','bnpl'] },
  };

  /* ── State ───────────────────────────────────────────── */
  let state = {
    dynamic: {},   // cardId → [{ name, value }]
    fixed:   {},   // cardId → { key: value, ... }
  };

  // Initialise defaults
  Object.keys(DYNAMIC_CARDS).forEach(id => {
    state.dynamic[id] = DYNAMIC_CARDS[id].defaultRows.map(r => ({ ...r }));
  });
  Object.keys(FIXED_ASSET_CARDS).forEach(id => {
    state.fixed[id] = {};
    FIXED_ASSET_CARDS[id].keys.forEach(k => { state.fixed[id][k] = ''; });
  });

  /* ── Helpers ─────────────────────────────────────────── */
  const el       = (id) => document.getElementById(id);
  const parseNum = (v) => { const n = parseFloat(String(v).replace(/,/g, '')); return (isNaN(n) || n < 0) ? 0 : n; };
  const fmtInput = (v) => window.formatCommaValue ? window.formatCommaValue(v) : v;
  const fmtDollar = (n) => '$' + Number(n).toLocaleString('en-SG', { minimumFractionDigits: 0, maximumFractionDigits: 0 });

  /* ── Persist ─────────────────────────────────────────── */
  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved.dynamic) {
        Object.keys(saved.dynamic).forEach(id => {
          if (DYNAMIC_CARDS[id]) state.dynamic[id] = saved.dynamic[id];
        });
      }
      if (saved.fixed) {
        Object.keys(saved.fixed).forEach(id => {
          if (FIXED_ASSET_CARDS[id]) {
            state.fixed[id] = Object.assign({}, state.fixed[id], saved.fixed[id]);
          }
        });
      }
    } catch (e) {}
  }

  /* ── Render dynamic card rows ─────────────────────────── */
  function renderDynamicCard(cardId) {
    const container = el('rows-' + cardId);
    if (!container) return;
    container.innerHTML = '';

    const rows = state.dynamic[cardId];
    rows.forEach((row, idx) => {
      const div = document.createElement('div');
      div.className = 'al-row al-row--dynamic';

      const nameInput = document.createElement('input');
      nameInput.type = 'text';
      nameInput.className = 'al-input al-input--name';
      nameInput.placeholder = 'Description';
      nameInput.value = row.name || '';
      nameInput.addEventListener('input', () => {
        state.dynamic[cardId][idx].name = nameInput.value;
        saveState();
      });

      const wrap = document.createElement('div');
      wrap.className = 'al-input-wrap';

      const prefix = document.createElement('span');
      prefix.className = 'al-input-prefix';
      prefix.textContent = '$';

      const valInput = document.createElement('input');
      valInput.type = 'text';
      valInput.inputMode = 'numeric';
      valInput.className = 'al-input al-input--value';
      valInput.placeholder = '0';
      valInput.value = fmtInput(row.value);
      if (window.applyCommaFormatting) window.applyCommaFormatting(valInput);
      valInput.addEventListener('input', () => {
        state.dynamic[cardId][idx].value = valInput.value.replace(/,/g, '');
        recalc();
        saveState();
      });

      wrap.appendChild(prefix);
      wrap.appendChild(valInput);

      const removeBtn = document.createElement('button');
      removeBtn.className = 'al-remove-btn';
      removeBtn.textContent = '✕';
      removeBtn.title = 'Remove row';
      removeBtn.addEventListener('click', () => {
        state.dynamic[cardId].splice(idx, 1);
        renderDynamicCard(cardId);
        recalc();
        saveState();
      });

      div.appendChild(nameInput);
      div.appendChild(wrap);
      div.appendChild(removeBtn);
      container.appendChild(div);
    });
  }

  /* ── Add row to dynamic card ─────────────────────────── */
  function addRow(cardId) {
    state.dynamic[cardId].push({ name: '', value: '' });
    renderDynamicCard(cardId);
    const container = el('rows-' + cardId);
    if (container) {
      const inputs = container.querySelectorAll('.al-input--name');
      if (inputs.length) inputs[inputs.length - 1].focus();
    }
    saveState();
  }

  /* ── Bind fixed card inputs ───────────────────────────── */
  function bindFixedInputs() {
    document.querySelectorAll('.al-input--value[data-card][data-key]').forEach(input => {
      const cardId = input.dataset.card;
      const key    = input.dataset.key;
      if (state.fixed[cardId] !== undefined) {
        input.value = fmtInput(state.fixed[cardId][key] || '');
      }
      if (window.applyCommaFormatting) window.applyCommaFormatting(input);
      input.addEventListener('input', () => {
        state.fixed[cardId][key] = input.value.replace(/,/g, '');
        recalc();
        saveState();
      });
    });
  }

  /* ── Sum helpers ─────────────────────────────────────── */
  function sumDynamic(cardId) {
    return (state.dynamic[cardId] || []).reduce((s, r) => s + parseNum(r.value), 0);
  }

  function sumFixed(cardId) {
    const obj = state.fixed[cardId] || {};
    return Object.values(obj).reduce((s, v) => s + parseNum(v), 0);
  }

  /* ── Main recalc ─────────────────────────────────────── */
  function recalc() {
    // Asset card totals
    const resProperty  = sumDynamic('res-property');
    const invProperty  = sumDynamic('inv-property');
    const carAsset     = sumDynamic('car');
    const cashSavings  = sumDynamic('cash');
    const liquidAssets = sumDynamic('liquid');
    const lockedAssets = sumDynamic('locked');

    // CPF breakdown
    const cpfOA       = parseNum(state.fixed['cpf'].oa);
    const cpfSA       = parseNum(state.fixed['cpf'].sa);
    const cpfMA       = parseNum(state.fixed['cpf'].ma);
    const cpfRA       = parseNum(state.fixed['cpf'].ra);
    const cpfisOA     = parseNum(state.fixed['cpf'].cpfis_oa);
    const cpfisSA     = parseNum(state.fixed['cpf'].cpfis_sa);
    const cpfTotal    = cpfOA + cpfSA + cpfMA + cpfRA + cpfisOA + cpfisSA;
    const cpfisTotal  = cpfisOA + cpfisSA;

    // Liability card totals
    const propLoans    = sumDynamic('prop-loans');
    const carLoans     = sumDynamic('car-loans');
    const personalDebt = sumFixed('personal-debt');
    const liabOthers   = sumDynamic('liab-others');

    // Categorisation for ratios
    const liquidTotal        = liquidAssets + cashSavings;
    const investedAssets     = invProperty + cpfTotal + liquidAssets + lockedAssets;
    const investedAssetsExCPF = invProperty + liquidAssets + lockedAssets + cpfisOA + cpfisSA;
    const propertyTotal      = resProperty + invProperty;

    const totalAssets      = resProperty + invProperty + carAsset + cpfTotal + cashSavings + liquidAssets + lockedAssets;
    const totalLiabilities = propLoans + carLoans + personalDebt + liabOthers;
    const netWorth         = totalAssets - totalLiabilities;

    const housingLoanBalance = propLoans;
    const carLoanBalance     = carLoans;

    // Update card totals in DOM
    setText('total-res-property', fmtDollar(resProperty));
    setText('total-inv-property', fmtDollar(invProperty));
    setText('total-car',          fmtDollar(carAsset));
    setText('total-cpf',          fmtDollar(cpfTotal));
    setText('total-cash',         fmtDollar(cashSavings));
    setText('total-liquid',       fmtDollar(liquidAssets));
    setText('total-locked',       fmtDollar(lockedAssets));
    setText('total-prop-loans',   fmtDollar(propLoans));
    setText('total-car-loans',    fmtDollar(carLoans));
    setText('total-personal-debt',fmtDollar(personalDebt));
    setText('total-liab-others',  fmtDollar(liabOthers));

    // Summary bar
    setText('bar-total-assets', fmtDollar(totalAssets));
    setText('bar-total-liab',   fmtDollar(totalLiabilities));

    const nwEl = el('bar-net-worth');
    if (nwEl) {
      nwEl.textContent = fmtDollar(netWorth);
      nwEl.classList.toggle('al-summary-value--negative', netWorth < 0);
      nwEl.classList.toggle('al-summary-value--positive', netWorth >= 0);
    }

    // Export
    window.assetsData = {
      totalAssets,
      totalLiabilities,
      netWorth,
      liquidAssets: liquidTotal,
      investedAssets,
      investedAssetsExCPF,
      cpfTotal,
      propertyTotal,
      residentialPropertyTotal: resProperty,
      investmentPropertyTotal:  invProperty,
      cashTotal:   cashSavings,
      lockedAssets,
      cpfisTotal,
      housingLoanBalance,
      carLoanBalance,
      totalDeathBenefit: insuranceRows.reduce((s, r) => s + parseNum(r.value), 0),
    };

    // Charts — segments include items[] for tooltip breakdown
    const cpfItems = [
      { name: 'OA',        value: cpfOA },
      { name: 'SA',        value: cpfSA },
      { name: 'MA',        value: cpfMA },
      { name: 'RA',        value: cpfRA },
      { name: 'CPFIS-OA',  value: cpfisOA },
      { name: 'CPFIS-SA',  value: cpfisSA },
    ].filter(i => parseNum(i.value) > 0);

    const personalDebtItems = [
      { name: 'Personal Loan', value: parseNum(state.fixed['personal-debt'].personal_loan) },
      { name: 'Credit Card',   value: parseNum(state.fixed['personal-debt'].credit_card) },
      { name: 'BNPL',          value: parseNum(state.fixed['personal-debt'].bnpl) },
    ].filter(i => i.value > 0);

    const assetSegmentDefs = [
      { label: 'Residential Property', value: resProperty,  color: ASSET_COLORS[0], items: state.dynamic['res-property'].map(r => ({ name: r.name || 'Property', value: r.value })) },
      { label: 'Investment Property',  value: invProperty,  color: ASSET_COLORS[1], items: state.dynamic['inv-property'].map(r => ({ name: r.name || 'Property', value: r.value })) },
      { label: 'CPF',                  value: cpfTotal,     color: ASSET_COLORS[2], items: cpfItems },
      { label: 'Cash Savings',         value: cashSavings,  color: ASSET_COLORS[3], items: state.dynamic['cash'].map(r => ({ name: r.name || 'Account', value: r.value })) },
      { label: 'Liquid Assets',        value: liquidAssets, color: ASSET_COLORS[4], items: state.dynamic['liquid'].map(r => ({ name: r.name || 'Item', value: r.value })) },
      { label: 'Locked Assets',        value: lockedAssets, color: ASSET_COLORS[5], items: state.dynamic['locked'].map(r => ({ name: r.name || 'Item', value: r.value })) },
      { label: 'Car',                  value: carAsset,     color: ASSET_COLORS[6], items: state.dynamic['car'].map(r => ({ name: r.name || 'Car', value: r.value })) },
    ].filter(s => s.value > 0);

    const liabSegmentDefs = [
      { label: 'Property Loans', value: propLoans,    color: LIAB_COLORS[0], items: state.dynamic['prop-loans'].map(r => ({ name: r.name || 'Loan', value: r.value })) },
      { label: 'Car Loan',       value: carLoans,     color: LIAB_COLORS[1], items: state.dynamic['car-loans'].map(r => ({ name: r.name || 'Loan', value: r.value })) },
      { label: 'Personal Debt',  value: personalDebt, color: LIAB_COLORS[2], items: personalDebtItems },
      { label: 'Others',         value: liabOthers,   color: LIAB_COLORS[3], items: state.dynamic['liab-others'].map(r => ({ name: r.name || 'Item', value: r.value })) },
    ].filter(s => s.value > 0);

    updateCharts(assetSegmentDefs, liabSegmentDefs);

    // Ratios — pass component context for hover tooltips
    const ratioComponents = {
      dta: {
        formula: 'Total Liabilities ÷ Total Assets × 100',
        items: [
          { name: 'Total Liabilities', value: fmtDollar(totalLiabilities) },
          { name: 'Total Assets',      value: fmtDollar(totalAssets) },
        ],
      },
      effIncl: {
        formula: 'Invested Assets ÷ Net Worth × 100',
        items: [
          { name: 'Investment Property', value: fmtDollar(invProperty) },
          { name: 'CPF (all)',           value: fmtDollar(cpfTotal) },
          { name: 'Liquid Assets',       value: fmtDollar(liquidAssets) },
          { name: 'Locked Assets',       value: fmtDollar(lockedAssets) },
          { name: '= Invested Assets',   value: fmtDollar(investedAssets), total: true },
          { name: 'Net Worth',           value: fmtDollar(netWorth) },
        ],
      },
      effExcl: {
        formula: 'Invested Assets ex-CPF ÷ Net Worth × 100',
        items: [
          { name: 'Investment Property', value: fmtDollar(invProperty) },
          { name: 'Liquid Assets',       value: fmtDollar(liquidAssets) },
          { name: 'Locked Assets',       value: fmtDollar(lockedAssets) },
          { name: 'CPFIS-OA',            value: fmtDollar(cpfisOA) },
          { name: 'CPFIS-SA',            value: fmtDollar(cpfisSA) },
          { name: '= Invested ex-CPF',   value: fmtDollar(investedAssetsExCPF), total: true },
          { name: 'Net Worth',           value: fmtDollar(netWorth) },
        ],
      },
      liquid: {
        formula: 'Liquid Assets ÷ Net Worth × 100',
        items: [
          { name: 'Cash Savings',  value: fmtDollar(cashSavings) },
          { name: 'Liquid Assets', value: fmtDollar(liquidAssets) },
          { name: '= Total Liquid', value: fmtDollar(liquidTotal), total: true },
          { name: 'Net Worth',     value: fmtDollar(netWorth) },
        ],
      },
      emergency: {
        formula: 'Cash Savings ÷ Monthly Expenses',
        items: [
          { name: 'Cash Savings',     value: fmtDollar(cashSavings) },
          { name: 'Monthly Expenses', value: (window.expensesData && window.expensesData.totalMonthly > 0) ? fmtDollar(window.expensesData.totalMonthly) : '—' },
        ],
      },
    };

    updateRatios(totalAssets, totalLiabilities, netWorth, liquidTotal, cashSavings, investedAssets, investedAssetsExCPF, ratioComponents);
  }

  function setText(id, value) {
    const node = el(id);
    if (node) node.textContent = value;
  }

  /* ── Insurance state ─────────────────────────────────── */
  const INSURANCE_DEFAULTS = [
    { name: 'Term Plan',       value: '' },
    { name: 'Whole Life',      value: '' },
    { name: 'Group Insurance', value: '' },
  ];
  let insuranceRows = INSURANCE_DEFAULTS.map(r => ({ ...r }));

  function saveInsurance() {
    try { localStorage.setItem(INSURANCE_KEY, JSON.stringify(insuranceRows)); } catch (e) {}
  }

  function loadInsurance() {
    try {
      const raw = localStorage.getItem(INSURANCE_KEY);
      if (raw) insuranceRows = JSON.parse(raw);
    } catch (e) {}
  }

  function renderInsurance() {
    const container = el('rows-insurance');
    if (!container) return;
    container.innerHTML = '';
    insuranceRows.forEach((row, idx) => {
      const div = document.createElement('div');
      div.className = 'al-row al-row--dynamic';

      const nameInput = document.createElement('input');
      nameInput.type = 'text';
      nameInput.className = 'al-input al-input--name';
      nameInput.placeholder = 'Policy name';
      nameInput.value = row.name || '';
      nameInput.addEventListener('input', () => {
        insuranceRows[idx].name = nameInput.value;
        saveInsurance();
      });

      const wrap = document.createElement('div');
      wrap.className = 'al-input-wrap';
      const prefix = document.createElement('span');
      prefix.className = 'al-input-prefix';
      prefix.textContent = '$';
      const valInput = document.createElement('input');
      valInput.type = 'number';
      valInput.className = 'al-input al-input--value';
      valInput.placeholder = '0';
      valInput.min = '0';
      valInput.step = '1';
      valInput.value = row.value || '';
      valInput.addEventListener('input', () => {
        insuranceRows[idx].value = valInput.value;
        recalcInsurance();
        saveInsurance();
      });
      wrap.appendChild(prefix);
      wrap.appendChild(valInput);

      const removeBtn = document.createElement('button');
      removeBtn.className = 'al-remove-btn';
      removeBtn.textContent = '✕';
      removeBtn.title = 'Remove row';
      removeBtn.addEventListener('click', () => {
        insuranceRows.splice(idx, 1);
        renderInsurance();
        recalcInsurance();
        saveInsurance();
      });

      div.appendChild(nameInput);
      div.appendChild(wrap);
      div.appendChild(removeBtn);
      container.appendChild(div);
    });
  }

  function recalcInsurance() {
    const total = insuranceRows.reduce((s, r) => s + parseNum(r.value), 0);
    setText('total-insurance', fmtDollar(total));
    if (window.assetsData) window.assetsData.totalDeathBenefit = total;
  }

  /* ── Chart instances ──────────────────────────────────── */
  let chartAssets = null;
  let chartLiabilities = null;

  const ASSET_COLORS  = ['#0a1628','#c9a84c','#2a9d8f','#3aaf6f','#457b9d','#7b5ea7','#8e8e8e'];
  const LIAB_COLORS   = ['#8b0000','#e05a5a','#e07b6b','#e0a0a0'];

  // segments: [{ label, value, color, items: [{name, value}] }]
  function buildDonut(canvasId, segments) {
    const ctx = el(canvasId);
    if (!ctx) return null;
    const labels = segments.map(s => s.label);
    const data   = segments.map(s => s.value);
    const colors = segments.map(s => s.color);
    return new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels,
        datasets: [{ data, backgroundColor: colors, borderWidth: 2, borderColor: 'transparent', hoverOffset: 6 }],
      },
      options: {
        cutout: '62%',
        animation: { duration: 400, easing: 'easeInOutQuart' },
        plugins: {
          legend: { display: false },
          tooltip: {
            bodyFont: { family: "'DM Sans', sans-serif", size: 12 },
            titleFont: { family: "'DM Sans', sans-serif", size: 12, weight: '600' },
            callbacks: {
              title: (items) => items.map(i => i.label),
              label: (item) => {
                const val   = item.parsed;
                const total = item.dataset.data.reduce((a, b) => a + b, 0);
                const pct   = total > 0 ? ((val / total) * 100).toFixed(1) : '0.0';
                return ` ${fmtDollar(val)} (${pct}%)`;
              },
              afterBody: (items) => {
                const idx = items[0].dataIndex;
                const seg = segments[idx];
                if (!seg || !seg.items || seg.items.length === 0) return [];
                const lines = [''];
                seg.items.forEach(it => {
                  if (parseNum(it.value) > 0) {
                    lines.push(`  ${it.name || 'Item'}: ${fmtDollar(parseNum(it.value))}`);
                  }
                });
                return lines.length > 1 ? lines : [];
              },
            },
          },
        },
      },
    });
  }

  // Track which legend index is active per legend container
  const legendActiveIndex = { 'legend-assets': -1, 'legend-liabilities': -1 };

  function renderLegend(containerId, segments, chart) {
    const container = el(containerId);
    if (!container) return;
    container.innerHTML = '';
    const total = segments.reduce((a, s) => a + s.value, 0);
    const breakdownId = containerId + '-breakdown';

    // Remove old breakdown panel if any
    const oldBd = el(breakdownId);
    if (oldBd) oldBd.remove();

    // Create breakdown panel (hidden initially)
    const bdPanel = document.createElement('div');
    bdPanel.id = breakdownId;
    bdPanel.className = 'al-legend-breakdown';
    bdPanel.style.display = 'none';

    segments.forEach((seg, i) => {
      const pct = total > 0 ? ((seg.value / total) * 100).toFixed(1) : '0.0';
      const item = document.createElement('div');
      item.className = 'al-legend-item';
      item.style.cursor = seg.items && seg.items.length > 0 ? 'pointer' : 'default';
      item.innerHTML =
        `<span class="al-legend-dot" style="background:${seg.color}"></span>` +
        `<span class="al-legend-name">${seg.label}</span>` +
        `<span class="al-legend-amount">${fmtDollar(seg.value)}</span>` +
        `<span class="al-legend-pct">${pct}%</span>`;

      item.addEventListener('click', () => {
        const wasActive = legendActiveIndex[containerId] === i;
        // Clear all highlights
        container.querySelectorAll('.al-legend-item').forEach(it => it.classList.remove('al-legend-item--active'));
        // Restore chart segment opacity
        if (chart && chart.data) {
          chart.data.datasets[0].backgroundColor = segments.map(s => s.color);
          chart.update('none');
        }
        bdPanel.style.display = 'none';
        bdPanel.innerHTML = '';

        if (wasActive) {
          legendActiveIndex[containerId] = -1;
          return;
        }

        // Highlight this row
        item.classList.add('al-legend-item--active');
        legendActiveIndex[containerId] = i;

        // Dim other chart segments
        if (chart && chart.data) {
          chart.data.datasets[0].backgroundColor = segments.map((s, j) =>
            j === i ? s.color : s.color + '33'
          );
          chart.update('none');
        }

        // Show breakdown if items exist
        if (seg.items && seg.items.length > 0) {
          const visibleItems = seg.items.filter(it => parseNum(it.value) > 0);
          if (visibleItems.length > 0) {
            let html = `<div class="al-legend-breakdown-title" style="color:${seg.color}">${seg.label}</div>`;
            html += '<div class="al-legend-breakdown-rows">';
            visibleItems.forEach(it => {
              const itPct = seg.value > 0 ? ((parseNum(it.value) / seg.value) * 100).toFixed(1) : '0.0';
              html += `<div class="al-legend-breakdown-row">` +
                `<span class="al-legend-breakdown-name">${it.name || 'Item'}</span>` +
                `<span class="al-legend-breakdown-amt">${fmtDollar(parseNum(it.value))}</span>` +
                `<span class="al-legend-breakdown-pct">${itPct}%</span>` +
                `</div>`;
            });
            html += '</div>';
            bdPanel.innerHTML = html;
            bdPanel.style.display = '';
          }
        }
      });

      container.appendChild(item);
    });

    container.after(bdPanel);
  }

  function updateCharts(assetSegments, liabSegments) {
    const aLabels = assetSegments.map(s => s.label);
    const aData   = assetSegments.map(s => s.value);
    const aColors = assetSegments.map(s => s.color);
    const assetPlaceholder = el('chart-assets-placeholder');
    const assetWrap        = el('chart-assets') ? el('chart-assets').closest('.al-chart-wrap') : null;

    if (aData.length === 0) {
      if (assetPlaceholder) assetPlaceholder.style.display = '';
      if (assetWrap) assetWrap.style.display = 'none';
      el('legend-assets').innerHTML = '';
      if (chartAssets) { chartAssets.destroy(); chartAssets = null; }
    } else {
      if (assetPlaceholder) assetPlaceholder.style.display = 'none';
      if (assetWrap) assetWrap.style.display = '';
      if (chartAssets) {
        chartAssets._atlasSegments = assetSegments;
        chartAssets.data.labels = aLabels;
        chartAssets.data.datasets[0].data = aData;
        chartAssets.data.datasets[0].backgroundColor = aColors;
        chartAssets.update();
      } else {
        chartAssets = buildDonut('chart-assets', assetSegments);
      }
      renderLegend('legend-assets', assetSegments, chartAssets);
    }

    const lLabels = liabSegments.map(s => s.label);
    const lData   = liabSegments.map(s => s.value);
    const lColors = liabSegments.map(s => s.color);
    const liabPlaceholder = el('chart-liab-placeholder');
    const liabWrap        = el('chart-liabilities') ? el('chart-liabilities').closest('.al-chart-wrap') : null;

    if (lData.length === 0) {
      if (liabPlaceholder) liabPlaceholder.style.display = '';
      if (liabWrap) liabWrap.style.display = 'none';
      el('legend-liabilities').innerHTML = '';
      if (chartLiabilities) { chartLiabilities.destroy(); chartLiabilities = null; }
    } else {
      if (liabPlaceholder) liabPlaceholder.style.display = 'none';
      if (liabWrap) liabWrap.style.display = '';
      if (chartLiabilities) {
        chartLiabilities._atlasSegments = liabSegments;
        chartLiabilities.data.labels = lLabels;
        chartLiabilities.data.datasets[0].data = lData;
        chartLiabilities.data.datasets[0].backgroundColor = lColors;
        chartLiabilities.update();
      } else {
        chartLiabilities = buildDonut('chart-liabilities', liabSegments);
      }
      renderLegend('legend-liabilities', liabSegments, chartLiabilities);
    }
  }

  /* ── Ratio helpers ────────────────────────────────────── */
  function setRatio(cardId, valueText, badgeText, badgeClass, statusClass) {
    const card = el(cardId);
    if (!card) return;
    // Remove all status classes then apply new one
    card.classList.remove('al-ratio-card--healthy', 'al-ratio-card--adequate', 'al-ratio-card--review');
    if (statusClass) card.classList.add(statusClass);

    const valueEl = el(cardId + '-value');
    const badgeEl = el(cardId + '-badge');
    if (valueEl) valueEl.textContent = valueText;
    if (badgeEl) {
      badgeEl.textContent = badgeText;
      badgeEl.className = 'al-ratio-badge ' + (badgeClass || '');
    }
  }

  function setRatioPlaceholder(cardId, msg) {
    setRatio(cardId, '—', msg || 'Enter data to calculate', 'al-ratio-badge--placeholder', '');
  }

  /* ── Ratio hover tooltip ──────────────────────────────── */
  const ratioTipEl = (function () {
    const div = document.createElement('div');
    div.className = 'al-ratio-tip';
    document.body.appendChild(div);
    return div;
  })();

  function showRatioTip(card, components) {
    if (!components) return;
    let html = `<div class="al-ratio-tip-formula">${components.formula}</div>`;
    html += '<div class="al-ratio-tip-rows">';
    components.items.forEach(it => {
      html += `<div class="al-ratio-tip-row${it.total ? ' al-ratio-tip-row--total' : ''}">` +
        `<span class="al-ratio-tip-label">${it.name}</span>` +
        `<span class="al-ratio-tip-val">${it.value}</span>` +
        `</div>`;
    });
    html += '</div>';
    ratioTipEl.innerHTML = html;
    // Position before making visible so offsetHeight is readable
    positionRatioTip(card);
    ratioTipEl.classList.add('al-ratio-tip--visible');
  }

  function positionRatioTip(card) {
    const rect = card.getBoundingClientRect();
    const tipW = 240;
    // Fixed positioning — viewport coords only, no scrollY
    let left = rect.left + rect.width / 2 - tipW / 2;
    left = Math.max(8, Math.min(left, window.innerWidth - tipW - 8));
    ratioTipEl.style.left = left + 'px';
    // Prefer above the card; fall back to below if not enough space
    const tipH = ratioTipEl.offsetHeight || 160;
    const spaceAbove = rect.top;
    if (spaceAbove >= tipH + 12) {
      ratioTipEl.style.top = (rect.top - tipH - 10) + 'px';
    } else {
      ratioTipEl.style.top = (rect.bottom + 10) + 'px';
    }
    ratioTipEl.style.bottom = '';
  }

  function hideRatioTip() {
    ratioTipEl.classList.remove('al-ratio-tip--visible');
    ratioTipTarget = null;
  }

  function bindRatioTip(cardId, components) {
    const card = el(cardId);
    if (!card) return;
    card._ratioComponents = components;
    // Only attach listeners once
    if (!card._ratioTipBound) {
      card._ratioTipBound = true;
      card.addEventListener('mouseenter', () => showRatioTip(card, card._ratioComponents));
      card.addEventListener('mouseleave', hideRatioTip);
    }
  }

  /* ── Update ratios ────────────────────────────────────── */
  function updateRatios(totalAssets, totalLiabilities, netWorth, liquidTotal, cashSavings, investedAssets, investedAssetsExCPF, components) {
    // Ratio 1 — Debt to Assets
    if (totalAssets <= 0) {
      setRatioPlaceholder('ratio-dta', 'Enter assets to calculate');
    } else {
      const dta = (totalLiabilities / totalAssets) * 100;
      let badge, badgeClass, statusClass;
      if (dta < 25)      { badge = 'Healthy';       badgeClass = 'al-ratio-badge--healthy';  statusClass = 'al-ratio-card--healthy'; }
      else if (dta < 50) { badge = 'Adequate';      badgeClass = 'al-ratio-badge--adequate'; statusClass = 'al-ratio-card--adequate'; }
      else               { badge = 'Review Needed'; badgeClass = 'al-ratio-badge--review';   statusClass = 'al-ratio-card--review'; }
      setRatio('ratio-dta', dta.toFixed(1) + '%', badge, badgeClass, statusClass);
    }

    // Ratios 2–4 need positive net worth
    if (netWorth <= 0) {
      ['ratio-eff-incl', 'ratio-eff-excl', 'ratio-liquid'].forEach(id =>
        setRatioPlaceholder(id, 'Enter assets and liabilities to calculate')
      );
    } else {
      // Ratio 2 — Efficiency incl. CPF
      const eff2 = (investedAssets / netWorth) * 100;
      if (eff2 >= 50) setRatio('ratio-eff-incl', eff2.toFixed(1) + '%', 'Adequate',     'al-ratio-badge--healthy',  'al-ratio-card--healthy');
      else            setRatio('ratio-eff-incl', eff2.toFixed(1) + '%', 'Below Target', 'al-ratio-badge--adequate', 'al-ratio-card--adequate');

      // Ratio 3 — Efficiency excl. CPF
      const eff3 = (investedAssetsExCPF / netWorth) * 100;
      if (eff3 >= 50) setRatio('ratio-eff-excl', eff3.toFixed(1) + '%', 'Adequate',     'al-ratio-badge--healthy',  'al-ratio-card--healthy');
      else            setRatio('ratio-eff-excl', eff3.toFixed(1) + '%', 'Below Target', 'al-ratio-badge--adequate', 'al-ratio-card--adequate');

      // Ratio 4 — Liquid Assets Ratio
      const liq4 = (liquidTotal / netWorth) * 100;
      if (liq4 >= 15) setRatio('ratio-liquid', liq4.toFixed(1) + '%', 'Adequate',     'al-ratio-badge--healthy',  'al-ratio-card--healthy');
      else            setRatio('ratio-liquid', liq4.toFixed(1) + '%', 'Below Target', 'al-ratio-badge--adequate', 'al-ratio-card--adequate');
    }

    // Ratio 5 — Emergency Funds
    const monthlyExp = (window.expensesData && window.expensesData.totalMonthly > 0)
      ? window.expensesData.totalMonthly : null;
    if (monthlyExp === null) {
      setRatioPlaceholder('ratio-emergency', 'Complete Expenses tab to calculate');
    } else {
      const months = cashSavings / monthlyExp;
      let badge, badgeClass, statusClass;
      if (months > 12)      { badge = 'Excess — Review'; badgeClass = 'al-ratio-badge--review';   statusClass = 'al-ratio-card--review'; }
      else if (months >= 6) { badge = 'Healthy';          badgeClass = 'al-ratio-badge--healthy';  statusClass = 'al-ratio-card--healthy'; }
      else if (months >= 3) { badge = 'Adequate';         badgeClass = 'al-ratio-badge--adequate'; statusClass = 'al-ratio-card--adequate'; }
      else                  { badge = 'Review Needed';    badgeClass = 'al-ratio-badge--review';   statusClass = 'al-ratio-card--review'; }
      setRatio('ratio-emergency', months.toFixed(1) + ' months', badge, badgeClass, statusClass);
    }

    // Bind hover tooltips with component data
    if (components) {
      bindRatioTip('ratio-dta',       components.dta);
      bindRatioTip('ratio-eff-incl',  components.effIncl);
      bindRatioTip('ratio-eff-excl',  components.effExcl);
      bindRatioTip('ratio-liquid',    components.liquid);
      bindRatioTip('ratio-emergency', components.emergency);
    }
  }

  /* ── Tooltip behaviour ────────────────────────────────── */
  function initTooltips() {
    document.querySelectorAll('.al-info-icon').forEach(icon => {
      const tip = icon.querySelector('.al-tooltip');
      if (!tip) return;
      tip.textContent = icon.dataset.tooltip || '';

      // Mouse hover
      icon.addEventListener('mouseenter', () => tip.classList.add('al-tooltip--visible'));
      icon.addEventListener('mouseleave', () => tip.classList.remove('al-tooltip--visible'));

      // Mobile tap toggle
      icon.addEventListener('click', (e) => {
        e.stopPropagation();
        tip.classList.toggle('al-tooltip--visible');
      });
    });

    // Dismiss on outside tap
    document.addEventListener('click', () => {
      document.querySelectorAll('.al-tooltip--visible').forEach(t => t.classList.remove('al-tooltip--visible'));
    });
  }

  /* ── Init ─────────────────────────────────────────────── */
  function init() {
    loadState();
    loadInsurance();

    // Render all dynamic cards
    Object.keys(DYNAMIC_CARDS).forEach(id => renderDynamicCard(id));

    // Bind fixed inputs (after HTML is in DOM)
    bindFixedInputs();

    // Wire up "+" add buttons for asset/liability cards
    document.querySelectorAll('.al-add-btn[data-card]').forEach(btn => {
      btn.addEventListener('click', () => addRow(btn.dataset.card));
    });

    // Wire up insurance "+" button
    const addInsuranceBtn = el('btn-add-insurance');
    if (addInsuranceBtn) {
      addInsuranceBtn.addEventListener('click', () => {
        insuranceRows.push({ name: '', value: '' });
        renderInsurance();
        const container = el('rows-insurance');
        if (container) {
          const inputs = container.querySelectorAll('.al-input--name');
          if (inputs.length) inputs[inputs.length - 1].focus();
        }
        saveInsurance();
      });
    }

    // Render insurance rows
    renderInsurance();

    // Init tooltips
    initTooltips();

    // Initial calculation
    recalc();
    recalcInsurance();

    // Wire up Clear All button
    const clearBtn = el('btn-clear-assets');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        if (!confirm('Clear all assets, liabilities and insurance inputs? This cannot be undone.')) return;
        clearAll();
      });
    }
  }

  function clearAll() {
    // Reset dynamic card state to defaults
    Object.keys(DYNAMIC_CARDS).forEach(id => {
      state.dynamic[id] = DYNAMIC_CARDS[id].defaultRows.map(r => ({ ...r }));
    });
    // Reset fixed card state
    Object.keys(FIXED_ASSET_CARDS).forEach(id => {
      state.fixed[id] = {};
      FIXED_ASSET_CARDS[id].keys.forEach(k => { state.fixed[id][k] = ''; });
    });
    // Reset insurance
    insuranceRows = INSURANCE_DEFAULTS.map(r => ({ ...r }));

    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(INSURANCE_KEY);

    // Re-render rows and rebind inputs (add-row buttons are already wired)
    Object.keys(DYNAMIC_CARDS).forEach(id => renderDynamicCard(id));
    bindFixedInputs();
    renderInsurance();
    recalc();
    recalcInsurance();
  }

  // Run after DOM is ready (page HTML is already injected by app.js)
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
