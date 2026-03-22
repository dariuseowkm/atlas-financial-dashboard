/* ═══════════════════════════════════════════════════════════
   Atlas Financial Advisory — Expenses Module
   js/expenses.js
   Loaded when the Expenses tab is active.
═══════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  const STORAGE_KEY = 'atlas_expenses_v1';

  /* ─── Category definitions ─────────────────────────── */
  const CATEGORIES = [
    { value: 'Personal Spending',         badge: 'personal',  label: 'Personal Spending' },
    { value: 'Transportation',            badge: 'transport', label: 'Transportation' },
    { value: 'Family',                    badge: 'family',    label: 'Family' },
    { value: 'Travel',                    badge: 'travel',    label: 'Travel' },
    { value: 'Gifts/Special Occasions',   badge: 'gifts',     label: 'Gifts/Special Occasions' },
    { value: 'Miscellaneous',             badge: 'misc',      label: 'Miscellaneous' },
    { value: 'Taxes',                     badge: 'taxes',     label: 'Taxes' },
    { value: 'Insurance',                 badge: 'insurance', label: 'Insurance' },
    { value: 'Long Term Accumulation',    badge: 'lta',       label: 'Long Term Accumulation' },
    { value: 'Loan Repayment',            badge: 'loan',      label: 'Loan Repayment' },
  ];

  const BADGE_MAP = {};
  CATEGORIES.forEach(c => { BADGE_MAP[c.value] = c.badge; });

  /* ─── Pre-filled row definitions ───────────────────── */
  const PREFILLED = [
    { details: 'Personal Subscriptions', category: 'Personal Spending' },
    { details: 'Meals',                  category: 'Personal Spending' },
    { details: 'Self-Care',              category: 'Personal Spending' },
    { details: 'Shopping',               category: 'Personal Spending' },
    { details: 'Education/Learning',     category: 'Personal Spending' },
    { details: 'Public Transport',       category: 'Transportation' },
    { details: 'Grab / Private Hire',    category: 'Transportation' },
    { details: 'Household Allowance',    category: 'Family' },
    { details: 'Travel',                 category: 'Travel' },
    { details: 'Chinese New Year',       category: 'Gifts/Special Occasions' },
    { details: 'Hari Raya',             category: 'Gifts/Special Occasions' },
    { details: 'Deepavali',             category: 'Gifts/Special Occasions' },
    { details: 'Christmas',             category: 'Gifts/Special Occasions' },
    { details: 'Medisave Contributions', category: 'Miscellaneous' },
    { details: 'Income Tax',             category: 'Taxes' },
    { details: 'Insurance Premiums',     category: 'Insurance' },
    { details: 'Long Term Accumulation', category: 'Long Term Accumulation' },
    { details: 'Housing Loan Repayment', category: 'Loan Repayment' },
    { details: 'Car Loan Repayment',     category: 'Loan Repayment' },
  ];

  /* ─── State ─────────────────────────────────────────── */
  let rows   = [];
  let nextId = 1;

  /* ─── Helpers ───────────────────────────────────────── */
  const el       = id => document.getElementById(id);
  const fmt      = n  => '$' + Number(n || 0).toLocaleString('en-SG', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  const parseNum = v  => { const n = parseFloat(String(v).replace(/,/g, '')); return isNaN(n) ? 0 : n; };

  function annualise(row) {
    return parseNum(row.monthly)    * 12
         + parseNum(row.quarterly)  * 4
         + parseNum(row.halfYearly) * 2
         + parseNum(row.annual);
  }

  function escHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function buildSelectOptions(selected) {
    return CATEGORIES.map(c =>
      `<option value="${c.value}"${c.value === selected ? ' selected' : ''}>${c.label}</option>`
    ).join('');
  }

  /* ─── DOM: build a table row ────────────────────────── */
  function buildRow(row) {
    const tr = document.createElement('tr');
    tr.className = 'exp-tr';
    tr.dataset.id = row.id;

    tr.innerHTML = `
      <td class="exp-td">
        <input class="exp-input-text" type="text" data-field="details"
          value="${escHtml(row.details)}" placeholder="Description" />
      </td>
      <td class="exp-td">
        <select class="exp-select exp-select-cat exp-cat-${BADGE_MAP[row.category] || 'misc'}" data-field="category">
          ${buildSelectOptions(row.category)}
        </select>
      </td>
      <td class="exp-td">
        <input class="exp-input-num" type="text" inputmode="numeric" data-field="monthly"
          value="${window.formatCommaValue ? window.formatCommaValue(row.monthly) : (row.monthly || '')}" placeholder="0" />
      </td>
      <td class="exp-td">
        <input class="exp-input-num" type="text" inputmode="numeric" data-field="quarterly"
          value="${window.formatCommaValue ? window.formatCommaValue(row.quarterly) : (row.quarterly || '')}" placeholder="0" />
      </td>
      <td class="exp-td">
        <input class="exp-input-num" type="text" inputmode="numeric" data-field="halfYearly"
          value="${window.formatCommaValue ? window.formatCommaValue(row.halfYearly) : (row.halfYearly || '')}" placeholder="0" />
      </td>
      <td class="exp-td">
        <input class="exp-input-num" type="text" inputmode="numeric" data-field="annual"
          value="${window.formatCommaValue ? window.formatCommaValue(row.annual) : (row.annual || '')}" placeholder="0" />
      </td>
      <td class="exp-td exp-ann-cell" data-ann="${row.id}">
        ${fmt(annualise(row))}
      </td>
      <td class="exp-td" style="text-align:center;">
        <button class="exp-remove-btn ${row.prefilled ? 'exp-remove-hidden' : ''}"
          type="button" data-remove="${row.id}" title="Remove row">✕</button>
      </td>
    `;
    if (window.applyCommaFormatting) {
      tr.querySelectorAll('.exp-input-num').forEach(input => window.applyCommaFormatting(input));
    }
    return tr;
  }

  /* ─── DOM: render all rows ──────────────────────────── */
  function renderRows() {
    const tbody = el('exp-tbody');
    if (!tbody) return;
    tbody.innerHTML = '';
    rows.forEach(row => tbody.appendChild(buildRow(row)));
  }

  /* ─── Recalculate & update display ─────────────────── */
  function recalc() {
    let totalAnnual    = 0;
    let footMonthly    = 0;
    let footQuarterly  = 0;
    let footHalfYearly = 0;
    let footAnnual     = 0;
    // byCategory: { catName: { total, items: [{details, ann}] } }
    const byCategory = {};

    rows.forEach(row => {
      const ann = annualise(row);
      totalAnnual    += ann;
      footMonthly    += parseNum(row.monthly);
      footQuarterly  += parseNum(row.quarterly);
      footHalfYearly += parseNum(row.halfYearly);
      footAnnual     += parseNum(row.annual);

      const annCell = document.querySelector(`[data-ann="${row.id}"]`);
      if (annCell) annCell.textContent = fmt(ann);

      const cat = row.category || 'Miscellaneous';
      if (!byCategory[cat]) byCategory[cat] = { total: 0, items: [] };
      byCategory[cat].total += ann;
      if (ann > 0) {
        byCategory[cat].items.push({ details: row.details || '(unnamed)', ann });
      }
    });

    const totalMonthly = totalAnnual / 12;

    // Summary bar
    const smEl = el('exp-total-monthly');
    const saEl = el('exp-total-annual');
    const slEl = el('exp-largest-cat');
    if (smEl) smEl.textContent = fmt(totalMonthly);
    if (saEl) saEl.textContent = fmt(totalAnnual);

    if (slEl) {
      let largestCat = '—', largestAmt = 0;
      Object.entries(byCategory).forEach(([cat, data]) => {
        if (data.total > largestAmt) { largestAmt = data.total; largestCat = cat; }
      });
      slEl.textContent = largestAmt > 0 ? `${largestCat} (${fmt(largestAmt)})` : '—';
    }

    // Footer
    if (el('exp-foot-monthly'))    el('exp-foot-monthly').textContent    = fmt(footMonthly);
    if (el('exp-foot-quarterly'))  el('exp-foot-quarterly').textContent  = fmt(footQuarterly);
    if (el('exp-foot-halfyearly')) el('exp-foot-halfyearly').textContent = fmt(footHalfYearly);
    if (el('exp-foot-annual'))     el('exp-foot-annual').textContent     = fmt(footAnnual);
    if (el('exp-foot-annualised')) el('exp-foot-annualised').textContent = fmt(totalAnnual);

    // Build plain byCategory totals for export
    const byCatTotals = {};
    Object.entries(byCategory).forEach(([k, v]) => { byCatTotals[k] = v.total; });

    renderBarChart(byCategory, totalAnnual);
    renderInsights(byCategory, totalAnnual);
    renderRatios(byCatTotals);

    // Export
    window.expensesData = {
      totalAnnual,
      totalMonthly,
      byCategory: byCatTotals,
      loanRepaymentAnnual:  byCatTotals['Loan Repayment']         || 0,
      insuranceAnnual:      byCatTotals['Insurance']              || 0,
      ltaAnnual:            byCatTotals['Long Term Accumulation'] || 0,
    };
  }

  /* ─── Insights Strip ─────────────────────────────────── */
  function setInsight(cardId, bodyId, text, status) {
    const card = el(cardId);
    const body = el(bodyId);
    if (!card || !body) return;
    body.innerHTML = text;
    card.className = 'exp-insight-card' + (status ? ' ins-' + status : '');
  }

  function renderInsights(byCategory, totalAnnual) {
    const strip = el('exp-insights-strip');
    if (!strip) return;
    strip.style.display = totalAnnual > 0 ? '' : 'none';
    if (totalAnnual <= 0) return;

    // ── Largest Category ──
    let largestCat = '', largestAmt = 0;
    Object.entries(byCategory).forEach(([cat, d]) => {
      if (d.total > largestAmt) { largestAmt = d.total; largestCat = cat; }
    });
    const largestPct = ((largestAmt / totalAnnual) * 100).toFixed(1);
    setInsight('ins-largest', 'ins-largest-body',
      `Your biggest spending area is <strong>${escHtml(largestCat)}</strong> at <strong>${fmt(largestAmt)}</strong> per year (${largestPct}% of expenses)`,
      'blue');

    // ── Loan Burden ──
    const loanAmt  = (byCategory['Loan Repayment']  || { total: 0 }).total;
    const loanPct  = (loanAmt / totalAnnual) * 100;
    const loanPctS = loanPct.toFixed(1);
    let loanStatus = 'green';
    if (loanPct > 40) loanStatus = 'red';
    else if (loanPct > 30) loanStatus = 'amber';
    setInsight('ins-loan', 'ins-loan-body',
      `Loan repayments make up <strong>${loanPctS}%</strong> of your annual expenses`,
      loanStatus);

    // ── Protection Coverage ──
    const insAmt   = (byCategory['Insurance'] || { total: 0 }).total;
    const gross    = (window.incomeData && window.incomeData.grossAnnual) || 0;
    if (gross > 0) {
      const insPct  = (insAmt / gross) * 100;
      const insPctS = insPct.toFixed(1);
      let insStatus, insNote;
      if (insPct < 8) {
        insStatus = 'amber';
        insNote   = '<span class="ins-warn">Consider reviewing your coverage</span>';
      } else if (insPct <= 15) {
        insStatus = 'green';
        insNote   = '';
      } else {
        insStatus = 'amber';
        insNote   = '<span class="ins-warn">Premiums may be above typical range</span>';
      }
      setInsight('ins-protection', 'ins-protection-body',
        `Insurance premiums are <strong>${insPctS}%</strong> of gross annual income${insNote}`,
        insStatus);
      el('ins-protection').style.display = '';
    } else {
      el('ins-protection').style.display = 'none';
    }

    // ── Savings Rate ──
    const incomeCard = el('ins-savings');
    const incomeBody = el('ins-savings-body');
    if (incomeCard && incomeBody) {
      const gross = (window.incomeData && window.incomeData.grossAnnual) || 0;
      if (gross > 0) {
        const saved      = gross - totalAnnual;
        const savingsPct = (saved / gross) * 100;
        const savingsS   = savingsPct.toFixed(1);
        if (saved < 0) {
          setInsight('ins-savings', 'ins-savings-body',
            `Expenses exceed income — review your cashflow`,
            'red');
        } else {
          setInsight('ins-savings', 'ins-savings-body',
            `After expenses, your estimated savings rate is <strong>${savingsS}%</strong> of gross income`,
            'green');
        }
        incomeCard.style.display = '';
      } else {
        incomeCard.style.display = 'none';
      }
    }
  }

  /* ─── Financial Ratios ──────────────────────────────── */
  function renderRatios(byCatTotals) {
    const gross = (window.incomeData && window.incomeData.grossAnnual) || 0;
    const noIncome = gross <= 0;

    // TDSR
    const loanAnnual   = byCatTotals['Loan Repayment'] || 0;
    const loanMonthly  = loanAnnual / 12;
    const grossMonthly = gross / 12;

    const tdsrEl     = el('tdsr-value');
    const tdsrBadge  = el('tdsr-badge');
    const tdsrBorder = el('tdsr-border');
    const tdsrTarget = el('tdsr-target');

    if (noIncome) {
      if (tdsrEl)     tdsrEl.textContent    = '—';
      if (tdsrBadge)  { tdsrBadge.textContent = 'Complete Income tab to calculate'; tdsrBadge.className = 'exp-ratio-badge'; }
      if (tdsrBorder) tdsrBorder.className  = 'exp-ratio-top-border';
      setRatioTooltipNA('tdsr-tooltip');
    } else {
      const tdsr     = grossMonthly > 0 ? (loanMonthly / grossMonthly) * 100 : 0;
      const isGreen  = tdsr <= 30;
      const status   = isGreen ? 'green' : 'red';
      const label    = isGreen ? 'Healthy' : 'Needs Review';

      if (tdsrEl)     tdsrEl.textContent   = tdsr.toFixed(1) + '%';
      if (tdsrBadge)  { tdsrBadge.textContent = label; tdsrBadge.className = 'exp-ratio-badge badge-' + status; }
      if (tdsrBorder) tdsrBorder.className = 'exp-ratio-top-border ratio-' + status;

      // Tooltip values
      setText('tdsr-tt-annual',  fmt(loanAnnual));
      setText('tdsr-tt-monthly', fmt(loanMonthly) + '/mo');
      setText('tdsr-tt-income',  fmt(grossMonthly) + '/mo');
      setText('tdsr-tt-result',  tdsr.toFixed(1) + '%');
    }
    if (tdsrTarget) tdsrTarget.textContent = 'Ideal: 30% and below';

    // LTA
    const ltaAnnual  = byCatTotals['Long Term Accumulation'] || 0;

    const ltaEl     = el('lta-value');
    const ltaBadge  = el('lta-badge');
    const ltaBorder = el('lta-border');
    const ltaTarget = el('lta-target');

    if (noIncome) {
      if (ltaEl)     ltaEl.textContent    = '—';
      if (ltaBadge)  { ltaBadge.textContent = 'Complete Income tab to calculate'; ltaBadge.className = 'exp-ratio-badge'; }
      if (ltaBorder) ltaBorder.className  = 'exp-ratio-top-border';
      setRatioTooltipNA('lta-tooltip');
    } else {
      const lta      = gross > 0 ? (ltaAnnual / gross) * 100 : 0;
      const isGreen  = lta >= 20;
      const status   = isGreen ? 'green' : 'amber';
      const label    = isGreen ? 'Adequate' : 'Below Target';

      if (ltaEl)     ltaEl.textContent   = lta.toFixed(1) + '%';
      if (ltaBadge)  { ltaBadge.textContent = label; ltaBadge.className = 'exp-ratio-badge badge-' + status; }
      if (ltaBorder) ltaBorder.className = 'exp-ratio-top-border ratio-' + status;

      // Tooltip values
      setText('lta-tt-lta',    fmt(ltaAnnual));
      setText('lta-tt-income', fmt(gross));
      setText('lta-tt-result', lta.toFixed(1) + '%');
    }
    if (ltaTarget) ltaTarget.textContent = 'Ideal: at least 20% of gross income';
  }

  function setText(id, text) {
    const node = el(id);
    if (node) node.textContent = text;
  }

  function setRatioTooltipNA(tooltipId) {
    // Clear all .ert-val inside the tooltip when income not available
    const tt = el(tooltipId);
    if (!tt) return;
    tt.querySelectorAll('.ert-val').forEach(v => { v.textContent = '—'; });
  }

  /* ─── Ratio Tooltip Events ───────────────────────────── */
  function initRatioTooltips() {
    ['ratio-tdsr', 'ratio-lta'].forEach(cardId => {
      const card    = el(cardId);
      const ttId    = cardId === 'ratio-tdsr' ? 'tdsr-tooltip' : 'lta-tooltip';
      const tt      = el(ttId);
      if (!card || !tt) return;

      let mobileOpen = false;

      function showTT() {
        // Position: above if space, else below
        const rect    = card.getBoundingClientRect();
        const ttH     = 120; // rough estimate
        const above   = rect.top > ttH + 20;
        tt.classList.remove('tt-below');
        if (!above) tt.classList.add('tt-below');
        tt.classList.add('tt-visible');
      }

      function hideTT() {
        tt.classList.remove('tt-visible');
      }

      // Desktop: hover
      card.addEventListener('mouseenter', showTT);
      card.addEventListener('mouseleave', hideTT);

      // Mobile: tap to toggle
      card.addEventListener('click', e => {
        // Only toggle on touch (pointer type check not always available, use a flag)
        mobileOpen = !mobileOpen;
        if (mobileOpen) showTT(); else hideTT();
      });

      // Close on outside click (mobile)
      document.addEventListener('click', e => {
        if (mobileOpen && !card.contains(e.target)) {
          mobileOpen = false;
          hideTT();
        }
      });
    });
  }

  /* ─── Bar Chart ─────────────────────────────────────── */
  function renderBarChart(byCategory, totalAnnual) {
    const chartsRow = el('exp-charts-row');
    const wrap      = el('exp-chart-wrap');
    if (!wrap) return;

    const active = Object.entries(byCategory)
      .filter(([, d]) => d.total > 0)
      .sort((a, b) => b[1].total - a[1].total);

    if (chartsRow) chartsRow.style.display = active.length === 0 ? 'none' : '';
    if (active.length === 0) return;

    wrap.innerHTML = '';
    const maxVal = active[0][1].total;

    active.forEach(([cat, data]) => {
      const badge  = BADGE_MAP[cat] || 'misc';
      const pct    = maxVal > 0 ? (data.total / maxVal) * 100 : 0;

      const sharePct = totalAnnual > 0 ? ((data.total / totalAnnual) * 100).toFixed(1) : 0;

      const row = document.createElement('div');
      row.className = 'exp-bar-row';
      row.innerHTML = `
        <div class="exp-bar-label">
          <span class="exp-badge exp-badge-${badge}">${escHtml(cat)}</span>
        </div>
        <div class="exp-bar-track">
          <div class="exp-bar-fill ${badge}" style="width:${pct}%" data-cat="${escHtml(cat)}"></div>
        </div>
        <div class="exp-bar-amount">${fmt(data.total)}</div>
        <div class="exp-bar-pct">${sharePct}%</div>
      `;

      // Hover: show tooltip on bar fill and track
      const fill  = row.querySelector('.exp-bar-fill');
      const track = row.querySelector('.exp-bar-track');

      [fill, track].forEach(target => {
        target.addEventListener('mouseenter', e => showTooltip(e, cat, data, totalAnnual));
        target.addEventListener('mousemove',  e => moveTooltip(e));
        target.addEventListener('mouseleave', hideTooltip);
      });

      wrap.appendChild(row);
    });
  }

  /* ─── Tooltip ───────────────────────────────────────── */
  const tooltip = { el: null };

  function getTooltipEl() {
    if (!tooltip.el) tooltip.el = el('exp-tooltip');
    return tooltip.el;
  }

  function showTooltip(e, cat, data, totalAnnual) {
    const t   = getTooltipEl();
    if (!t) return;
    const pct = totalAnnual > 0 ? ((data.total / totalAnnual) * 100).toFixed(1) : 0;

    let itemsHtml = '';
    // Sort items descending
    const sortedItems = [...data.items].sort((a, b) => b.ann - a.ann);
    sortedItems.forEach(item => {
      itemsHtml += `
        <div class="exp-tooltip-item">
          <span class="exp-tooltip-item-name">${escHtml(item.details)}</span>
          <span class="exp-tooltip-item-val">${fmt(item.ann)}</span>
        </div>`;
    });

    t.innerHTML = `
      <div class="exp-tooltip-title">${escHtml(cat)} · ${pct}% of total</div>
      <div class="exp-tooltip-total">${fmt(data.total)} / yr</div>
      ${itemsHtml}
    `;
    positionTooltip(e);
    t.classList.add('visible');
  }

  function positionTooltip(e) {
    const t = getTooltipEl();
    if (!t) return;
    const margin = 14;
    const tw = t.offsetWidth  || 230;
    const th = t.offsetHeight || 120;
    let x = e.clientX + margin;
    let y = e.clientY + margin;
    if (x + tw > window.innerWidth  - margin) x = e.clientX - tw - margin;
    if (y + th > window.innerHeight - margin) y = e.clientY - th - margin;
    t.style.left = x + 'px';
    t.style.top  = y + 'px';
  }

  function moveTooltip(e) {
    positionTooltip(e);
  }

  function hideTooltip() {
    const t = getTooltipEl();
    if (t) t.classList.remove('visible');
  }

  /* ─── Persistence ───────────────────────────────────── */
  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ rows, nextId }));
  }

  function loadState() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    try {
      const data = JSON.parse(raw);
      if (data.rows && Array.isArray(data.rows)) {
        rows   = data.rows;
        nextId = data.nextId || rows.length + 1;
        return true;
      }
    } catch (e) { /* ignore */ }
    return false;
  }

  /* ─── Init pre-filled rows ──────────────────────────── */
  function initDefaultRows() {
    rows = PREFILLED.map(p => ({
      id:         nextId++,
      details:    p.details,
      category:   p.category,
      monthly:    '',
      quarterly:  '',
      halfYearly: '',
      annual:     '',
      prefilled:  true,
    }));
  }

  /* ─── Add a blank custom row ────────────────────────── */
  function addRow() {
    const row = {
      id:         nextId++,
      details:    '',
      category:   'Personal Spending',
      monthly:    '',
      quarterly:  '',
      halfYearly: '',
      annual:     '',
      prefilled:  false,
    };
    rows.push(row);
    const tbody = el('exp-tbody');
    if (tbody) tbody.appendChild(buildRow(row));
    saveState();
    recalc();
  }

  /* ─── Remove a row ──────────────────────────────────── */
  function removeRow(id) {
    rows = rows.filter(r => r.id !== id);
    const tr = document.querySelector(`tr[data-id="${id}"]`);
    if (tr) tr.remove();
    saveState();
    recalc();
  }

  /* ─── Update a field in state ───────────────────────── */
  function updateField(id, field, value) {
    const row = rows.find(r => r.id === id);
    if (!row) return;
    row[field] = value;

    // Live-update the color class on the select
    if (field === 'category') {
      const sel = document.querySelector(`tr[data-id="${id}"] .exp-select-cat`);
      if (sel) {
        sel.className = sel.className.replace(/exp-cat-\S+/, '');
        sel.classList.add('exp-cat-' + (BADGE_MAP[value] || 'misc'));
      }
    }

    saveState();
    recalc();
  }

  /* ─── Event delegation ──────────────────────────────── */
  function attachEvents() {
    const tbody = el('exp-tbody');
    if (tbody) {
      tbody.addEventListener('input', e => {
        const input = e.target;
        const tr    = input.closest('tr[data-id]');
        if (!tr) return;
        const id    = parseInt(tr.dataset.id, 10);
        const field = input.dataset.field;
        if (field) updateField(id, field, input.classList.contains('exp-input-num') ? input.value.replace(/,/g, '') : input.value);
      });

      tbody.addEventListener('change', e => {
        const input = e.target;
        const tr    = input.closest('tr[data-id]');
        if (!tr) return;
        const id    = parseInt(tr.dataset.id, 10);
        const field = input.dataset.field;
        if (field) updateField(id, field, input.classList.contains('exp-input-num') ? input.value.replace(/,/g, '') : input.value);
      });

      tbody.addEventListener('click', e => {
        const btn = e.target.closest('[data-remove]');
        if (!btn) return;
        const id = parseInt(btn.dataset.remove, 10);
        removeRow(id);
      });
    }

    const addBtn = el('exp-add-btn');
    if (addBtn) addBtn.addEventListener('click', addRow);
  }

  /* ─── Bootstrap ─────────────────────────────────────── */
  function init() {
    const restored = loadState();
    if (!restored) initDefaultRows();
    renderRows();
    attachEvents();
    initRatioTooltips();
    recalc();

    // Wire up Clear All button
    const clearBtn = document.getElementById('btn-clear-expenses');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        if (!confirm('Clear all expense inputs? This cannot be undone.')) return;
        clearAll();
      });
    }
  }

  function clearAll() {
    rows = [];
    nextId = 1;
    localStorage.removeItem(STORAGE_KEY);
    initDefaultRows();
    renderRows();
    recalc();
  }

  init();
})();
