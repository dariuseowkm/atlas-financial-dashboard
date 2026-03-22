/* ═══════════════════════════════════════════════════════════
   Atlas Financial Advisory — Income Module
   js/income.js
   Loaded when the Income tab is active.
═══════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  /* ── Storage key ────────────────────────────────────────── */
  const STORAGE_KEY = 'atlas_income_v1';

  /* ── State ──────────────────────────────────────────────── */
  let state = {
    empType: 'employed',
    basicSalary: '',
    fixedAllowances: '',
    commission: '',
    commissionFreq: '12',
    directorFees: '',
    directorFeesFreq: '4',
    awsEnabled: true,
    bonusMode: 'months',
    bonusMonths: '',
    bonusAmount: '',
    otherRows: [],          // custom rows added by user
    otherFixed: {           // pre-filled rows
      rental:  { amount: '', freq: '12' },
      cpflife: { amount: '', freq: '12' }
    }
  };

  let customRowCount = 0;
  const MAX_CUSTOM_ROWS = 6;

  /* ── Helpers ─────────────────────────────────────────────── */
  const fmt = (n) => {
    if (!n && n !== 0) return '—';
    return Number(n).toLocaleString('en-SG', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  };

  const fmtDollar = (n) => '$' + fmt(n);

  const parseNum = (v) => {
    const n = parseFloat(String(v).replace(/,/g, ''));
    return isNaN(n) || n < 0 ? 0 : n;
  };

  const fmtInput = (v) => window.formatCommaValue ? window.formatCommaValue(v) : v;

  const el = (id) => document.getElementById(id);

  /* ── Save & restore ──────────────────────────────────────── */
  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) { /* storage unavailable */ }
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        // Merge saved into state (shallow for top-level, deep for nested)
        Object.assign(state, saved);
        if (saved.otherFixed) {
          state.otherFixed = Object.assign({}, state.otherFixed, saved.otherFixed);
        }
        if (saved.otherRows) {
          state.otherRows = saved.otherRows;
        }
      }
    } catch (e) { /* ignore */ }
  }

  /* ── Employment type toggle ──────────────────────────────── */
  function initEmpTypeToggle() {
    const toggle = el('emp-type-toggle');
    if (!toggle) return;
    toggle.querySelectorAll('.seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        toggle.querySelectorAll('.seg-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.empType = btn.dataset.value;
        window.incomeData = window.incomeData || {};
        window.incomeData.empType = state.empType;
        updateCpfVisibility();
        if (typeof window.cpfRecalc === 'function') window.cpfRecalc();
        saveState();
      });
    });
  }

  function updateCpfVisibility() {
    const isNonEmployed = state.empType === 'self-employed' || state.empType === 'freelance';
    const cardCpf = el('card-cpf');
    if (cardCpf) cardCpf.style.display = isNonEmployed ? 'none' : '';
    const cpfItem = el('bar-cpf-item');
    const cpfBefore = el('bar-cpf-divider-before');
    const cpfAfter = el('bar-cpf-divider-after');
    const disp = isNonEmployed ? 'none' : '';
    if (cpfItem)   cpfItem.style.display   = disp;
    if (cpfBefore) cpfBefore.style.display = disp;
    if (cpfAfter)  cpfAfter.style.display  = disp;
    if (isNonEmployed) {
      // Zero out CPF deduction so net income = gross
      window.incomeData = window.incomeData || {};
      window.incomeData.cpfDeduction = 0;
    }
  }

  function restoreEmpType() {
    const toggle = el('emp-type-toggle');
    if (!toggle) return;
    toggle.querySelectorAll('.seg-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.value === state.empType);
    });
    updateCpfVisibility();
  }

  /* ── AWS toggle ──────────────────────────────────────────── */
  function initAwsToggle() {
    const toggle = el('aws-toggle');
    if (!toggle) return;
    toggle.querySelectorAll('.pill-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        toggle.querySelectorAll('.pill-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.awsEnabled = btn.dataset.value === 'yes';
        updateAwsRow();
        recalcAll();
        saveState();
      });
    });
  }

  function updateAwsRow() {
    const row = el('aws-amount-row');
    if (!row) return;
    row.style.display = state.awsEnabled ? '' : 'none';
  }

  function restoreAwsToggle() {
    const toggle = el('aws-toggle');
    if (!toggle) return;
    toggle.querySelectorAll('.pill-btn').forEach(btn => {
      btn.classList.toggle('active', (btn.dataset.value === 'yes') === state.awsEnabled);
    });
    updateAwsRow();
  }

  /* ── Bonus mode toggle ───────────────────────────────────── */
  function initBonusModeToggle() {
    const toggle = el('bonus-mode-toggle');
    if (!toggle) return;
    toggle.querySelectorAll('.seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        toggle.querySelectorAll('.seg-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.bonusMode = btn.dataset.value;
        updateBonusModeRows();
        recalcAll();
        saveState();
      });
    });
  }

  function updateBonusModeRows() {
    const monthsRow = el('bonus-months-row');
    const amountRow = el('bonus-amount-row');
    if (!monthsRow || !amountRow) return;
    monthsRow.style.display = state.bonusMode === 'months' ? '' : 'none';
    amountRow.style.display = state.bonusMode === 'amount' ? '' : 'none';
  }

  function restoreBonusMode() {
    const toggle = el('bonus-mode-toggle');
    if (!toggle) return;
    toggle.querySelectorAll('.seg-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.value === state.bonusMode);
    });
    updateBonusModeRows();
  }

  /* ── Section 1 inputs ────────────────────────────────────── */
  function initSection1Inputs() {
    const fields = [
      ['basic-salary',      'basicSalary'],
      ['fixed-allowances',  'fixedAllowances'],
      ['commission',        'commission'],
      ['director-fees',     'directorFees'],
    ];
    fields.forEach(([id, key]) => {
      const input = el(id);
      if (!input) return;
      if (window.applyCommaFormatting) window.applyCommaFormatting(input);
      input.addEventListener('input', () => {
        state[key] = input.value.replace(/,/g, '');
        recalcAll();
        saveState();
      });
    });

    const commFreq = el('commission-freq');
    if (commFreq) {
      commFreq.addEventListener('change', () => {
        state.commissionFreq = commFreq.value;
        recalcAll();
        saveState();
      });
    }

    const dirFreq = el('director-fees-freq');
    if (dirFreq) {
      dirFreq.addEventListener('change', () => {
        state.directorFeesFreq = dirFreq.value;
        recalcAll();
        saveState();
      });
    }
  }

  function restoreSection1Inputs() {
    const setVal = (id, val) => { const i = el(id); if (i) i.value = val; };
    const setOpt = (id, val) => {
      const s = el(id);
      if (!s) return;
      for (let i = 0; i < s.options.length; i++) {
        if (s.options[i].value === String(val)) { s.selectedIndex = i; break; }
      }
    };
    setVal('basic-salary', fmtInput(state.basicSalary));
    setVal('fixed-allowances', fmtInput(state.fixedAllowances));
    setVal('commission', fmtInput(state.commission));
    setVal('director-fees', fmtInput(state.directorFees));
    setOpt('commission-freq', state.commissionFreq);
    setOpt('director-fees-freq', state.directorFeesFreq);
  }

  /* ── Section 2 inputs ────────────────────────────────────── */
  function initSection2Inputs() {
    const bonusMonthsInput = el('bonus-months');
    if (bonusMonthsInput) {
      bonusMonthsInput.addEventListener('input', () => {
        state.bonusMonths = bonusMonthsInput.value;
        recalcAll();
        saveState();
      });
    }

    const bonusAmountInput = el('bonus-amount');
    if (bonusAmountInput) {
      if (window.applyCommaFormatting) window.applyCommaFormatting(bonusAmountInput);
      bonusAmountInput.addEventListener('input', () => {
        state.bonusAmount = bonusAmountInput.value.replace(/,/g, '');
        recalcAll();
        saveState();
      });
    }
  }

  function restoreSection2Inputs() {
    const i1 = el('bonus-months'); if (i1) i1.value = state.bonusMonths;
    const i2 = el('bonus-amount'); if (i2) i2.value = fmtInput(state.bonusAmount);
  }

  /* ── Section 3 — fixed rows ──────────────────────────────── */
  function initFixedOtherRows() {
    document.querySelectorAll('.other-amount').forEach(input => {
      const id = input.dataset.id;
      if (window.applyCommaFormatting) window.applyCommaFormatting(input);
      input.addEventListener('input', () => {
        if (state.otherFixed[id]) state.otherFixed[id].amount = input.value.replace(/,/g, '');
        recalcAll();
        saveState();
      });
    });

    document.querySelectorAll('.other-freq').forEach(sel => {
      const id = sel.dataset.id;
      sel.addEventListener('change', () => {
        if (state.otherFixed[id]) state.otherFixed[id].freq = sel.value;
        recalcAll();
        saveState();
      });
    });
  }

  function restoreFixedOtherRows() {
    document.querySelectorAll('.other-amount').forEach(input => {
      const id = input.dataset.id;
      if (state.otherFixed[id]) input.value = fmtInput(state.otherFixed[id].amount);
    });
    document.querySelectorAll('.other-freq').forEach(sel => {
      const id = sel.dataset.id;
      if (state.otherFixed[id]) {
        const v = state.otherFixed[id].freq;
        for (let i = 0; i < sel.options.length; i++) {
          if (sel.options[i].value === String(v)) { sel.selectedIndex = i; break; }
        }
      }
    });
  }

  /* ── Section 3 — custom rows ─────────────────────────────── */
  function buildCustomRow(rowData) {
    const rowId = rowData.id;
    const row = document.createElement('div');
    row.className = 'other-income-row other-income-row--custom';
    row.dataset.id = rowId;

    row.innerHTML = `
      <div class="oir-col oir-label">
        <input type="text" class="oir-label-input custom-label" data-id="${rowId}"
               placeholder="Income name…" value="${rowData.label || ''}" />
      </div>
      <div class="oir-col oir-amount">
        <div class="input-prefix-wrap">
          <span class="input-prefix">$</span>
          <input type="text" inputmode="numeric" class="income-input income-input--right other-amount custom-amount" data-id="${rowId}"
                 placeholder="0" value="${fmtInput(rowData.amount)}" />
        </div>
      </div>
      <div class="oir-col oir-freq">
        <div class="select-wrapper">
          <select class="income-select other-freq custom-freq" data-id="${rowId}">
            <option value="12"${rowData.freq === '12' ? ' selected' : ''}>Monthly</option>
            <option value="4"${rowData.freq === '4' ? ' selected' : ''}>Quarterly</option>
            <option value="2"${rowData.freq === '2' ? ' selected' : ''}>Semi-Annually</option>
            <option value="1"${rowData.freq === '1' ? ' selected' : ''}>Annually</option>
          </select>
        </div>
      </div>
      <span class="oir-col oir-annual annualised-value custom-annual" data-id="${rowId}">—</span>
      <div class="oir-col oir-action">
        <button class="btn-remove-stream" data-id="${rowId}" aria-label="Remove row" type="button">✕</button>
      </div>
    `;

    // Bind events
    row.querySelector('.custom-label').addEventListener('input', (e) => {
      updateCustomRow(rowId, 'label', e.target.value);
      saveState();
    });

    const customAmtInput = row.querySelector('.custom-amount');
    if (window.applyCommaFormatting) window.applyCommaFormatting(customAmtInput);
    customAmtInput.addEventListener('input', (e) => {
      updateCustomRow(rowId, 'amount', e.target.value.replace(/,/g, ''));
      recalcAll();
      saveState();
    });

    row.querySelector('.custom-freq').addEventListener('change', (e) => {
      updateCustomRow(rowId, 'freq', e.target.value);
      recalcAll();
      saveState();
    });

    row.querySelector('.btn-remove-stream').addEventListener('click', () => {
      removeCustomRow(rowId);
    });

    return row;
  }

  function updateCustomRow(rowId, field, value) {
    const found = state.otherRows.find(r => r.id === rowId);
    if (found) found[field] = value;
  }

  function removeCustomRow(rowId) {
    state.otherRows = state.otherRows.filter(r => r.id !== rowId);
    customRowCount--;
    const row = document.querySelector(`.other-income-row[data-id="${rowId}"]`);
    if (row) row.remove();
    updateAddButton();
    recalcAll();
    saveState();
  }

  function updateAddButton() {
    const btn = el('btn-add-stream');
    const limitMsg = el('add-stream-limit');
    if (!btn) return;
    const atLimit = customRowCount >= MAX_CUSTOM_ROWS;
    btn.disabled = atLimit;
    if (limitMsg) limitMsg.style.display = atLimit ? '' : 'none';
  }

  function initAddStreamButton() {
    const btn = el('btn-add-stream');
    if (!btn) return;
    btn.addEventListener('click', () => {
      if (customRowCount >= MAX_CUSTOM_ROWS) return;
      const rowId = 'custom_' + Date.now();
      const rowData = { id: rowId, label: '', amount: '', freq: '12' };
      state.otherRows.push(rowData);
      customRowCount++;
      const container = el('other-income-rows');
      if (container) container.appendChild(buildCustomRow(rowData));
      updateAddButton();
      saveState();
    });
  }

  function restoreCustomRows() {
    const container = el('other-income-rows');
    if (!container || !state.otherRows.length) return;
    state.otherRows.forEach(rowData => {
      customRowCount++;
      container.appendChild(buildCustomRow(rowData));
    });
    updateAddButton();
  }

  /* ── Breakdown bar ───────────────────────────────────────── */
  const BAR_SEGMENTS = [
    { key: 'base',       label: 'Base Salary',   cls: 'seg--base'       },
    { key: 'allowance',  label: 'Allowances',    cls: 'seg--allowance'  },
    { key: 'commission', label: 'Commission',    cls: 'seg--commission' },
    { key: 'director',   label: 'Director Fees', cls: 'seg--director'   },
    { key: 'bonus',      label: 'Bonus',         cls: 'seg--bonus'      },
    { key: 'other',      label: 'Other Income',  cls: 'seg--other'      },
    { key: 'cpf',        label: 'CPF (est.)',     cls: 'seg--cpf'        },
  ];

  function updateBreakdownBar(components) {
    const gross = components.base + components.allowance + components.commission +
                  components.director + components.bonus + components.other;

    // CPF deduction from CPF module
    const cpfDeduction = (window.incomeData && window.incomeData.cpfDeduction) || 0;
    components.cpf = cpfDeduction;

    const total = gross + cpfDeduction;

    // Update CPF figure in summary bar
    const barCpf = el('bar-cpf');
    if (barCpf) barCpf.textContent = cpfDeduction > 0 ? fmtDollar(cpfDeduction) : '$0';

    // Render standalone chart card
    renderIncomeChart(components, total);
  }

  function renderIncomeChart(components, total) {
    const chartsRow = el('inc-charts-row');
    const wrap      = el('inc-chart-wrap');
    if (!wrap) return;

    const active = BAR_SEGMENTS
      .filter(({ key }) => (components[key] || 0) > 0)
      .sort((a, b) => (components[b.key] || 0) - (components[a.key] || 0));

    if (chartsRow) chartsRow.style.display = active.length === 0 ? 'none' : '';
    if (active.length === 0) { wrap.innerHTML = ''; return; }

    // Use the largest segment as 100% for bar widths
    const maxVal = Math.max(...active.map(({ key }) => components[key] || 0));

    wrap.innerHTML = '';
    active.forEach(({ key, label, cls }) => {
      const val    = components[key] || 0;
      const pct    = maxVal > 0 ? (val / maxVal) * 100 : 0;
      const sharePct = total > 0 ? ((val / total) * 100).toFixed(1) : '0.0';

      const row = document.createElement('div');
      row.className = 'inc-bar-row';
      row.innerHTML = `
        <div class="inc-bar-label">${label}</div>
        <div class="inc-bar-track">
          <div class="inc-bar-fill ${cls}" style="width:${pct.toFixed(2)}%"></div>
        </div>
        <div class="inc-bar-amount">${fmtDollar(val)}</div>
        <div class="inc-bar-pct">${sharePct}%</div>
      `;
      wrap.appendChild(row);
    });
  }

  /* ── Calculations ────────────────────────────────────────── */
  function recalcAll() {
    const basic         = parseNum(state.basicSalary);
    const allowances    = parseNum(state.fixedAllowances);
    const grossMonthly  = basic + allowances;

    // Gross Monthly display
    const gmEl = el('gross-monthly');
    if (gmEl) gmEl.textContent = fmt(grossMonthly);

    // Section 1 trio — Employee CPF + Net Monthly (CPF module may update later)
    const eeMonthlyVal = (window.incomeData && window.incomeData.eeMonthly) || 0;
    const eeCpfEl = el('gross-monthly-ee-cpf');
    if (eeCpfEl) eeCpfEl.textContent = fmt(eeMonthlyVal);
    const netMonthlyEl = el('gross-monthly-net');
    if (netMonthlyEl) netMonthlyEl.textContent = fmt(Math.max(0, grossMonthly - eeMonthlyVal));

    // Commission annualised
    const commAmt    = parseNum(state.commission);
    const commMult   = parseInt(state.commissionFreq, 10) || 12;
    const commAnnual = commAmt * commMult;
    const commEl = el('commission-annual');
    if (commEl) commEl.textContent = commAmt > 0 ? fmtDollar(commAnnual) + ' / yr' : '—';

    // Director fees annualised
    const dirAmt    = parseNum(state.directorFees);
    const dirMult   = parseInt(state.directorFeesFreq, 10) || 4;
    const dirAnnual = dirAmt * dirMult;
    const dirEl = el('director-fees-annual');
    if (dirEl) dirEl.textContent = dirAmt > 0 ? fmtDollar(dirAnnual) + ' / yr' : '—';

    // AWS — based on basic salary only (not allowances)
    const awsAmount = state.awsEnabled ? basic : 0;
    const awsEl = el('aws-amount');
    if (awsEl) awsEl.textContent = fmt(awsAmount);

    // Performance bonus
    let perfBonus = 0;
    if (state.bonusMode === 'months') {
      const months = parseNum(state.bonusMonths);
      perfBonus = months * basic;
      const calcEl = el('bonus-months-calc');
      if (calcEl) calcEl.textContent = months > 0 ? fmtDollar(perfBonus) : '—';
    } else {
      perfBonus = parseNum(state.bonusAmount);
    }

    // Total Bonus
    const totalBonus = awsAmount + perfBonus;
    const tbEl = el('total-bonus');
    if (tbEl) tbEl.textContent = fmt(totalBonus);

    // Other income — fixed rows
    let otherAnnual = 0;
    ['rental', 'cpflife'].forEach(id => {
      const row = state.otherFixed[id];
      const amt = parseNum(row.amount);
      const mult = parseInt(row.freq, 10) || 12;
      const annual = amt * mult;
      otherAnnual += annual;
      const annEl = document.querySelector(`.oir-annual[data-id="${id}"]`);
      if (annEl) annEl.textContent = amt > 0 ? fmtDollar(annual) + ' / yr' : '—';
    });

    // Other income — custom rows
    state.otherRows.forEach(row => {
      const amt  = parseNum(row.amount);
      const mult = parseInt(row.freq, 10) || 12;
      const annual = amt * mult;
      otherAnnual += annual;
      const annEl = document.querySelector(`.custom-annual[data-id="${row.id}"]`);
      if (annEl) annEl.textContent = amt > 0 ? fmtDollar(annual) + ' / yr' : '—';
    });

    // Gross Annual Income
    const baseSalaryAnnual  = basic * 12;
    const allowanceAnnual   = allowances * 12;
    const grossAnnual = baseSalaryAnnual + allowanceAnnual + totalBonus + commAnnual + dirAnnual + otherAnnual;

    // Summary bar figures
    const barGross = el('bar-gross');
    if (barGross) barGross.textContent = fmtDollar(grossAnnual);

    // Net income — uses CPF deduction if available, else shows gross
    const cpfDeduction = (window.incomeData && window.incomeData.cpfDeduction) || 0;
    const netAnnual    = grossAnnual - cpfDeduction;
    const barNet = el('bar-net');
    if (barNet) {
      barNet.textContent = fmtDollar(Math.max(0, netAnnual));
      barNet.classList.toggle('inc-summary-value--placeholder', cpfDeduction === 0);
    }
    const barMonthly = el('bar-monthly');
    if (barMonthly) {
      barMonthly.textContent = fmtDollar(Math.max(0, netAnnual / 12));
      barMonthly.classList.toggle('inc-summary-value--placeholder', cpfDeduction === 0);
    }

    // Breakdown bar
    updateBreakdownBar({
      base:       baseSalaryAnnual,
      allowance:  allowanceAnnual,
      commission: commAnnual,
      director:   dirAnnual,
      bonus:      totalBonus,
      other:      otherAnnual,
    });

    // Export for CPF module
    window.incomeData = window.incomeData || {};
    window.incomeData.grossAnnual      = grossAnnual;
    window.incomeData.grossMonthly     = grossMonthly;
    window.incomeData.basicSalary      = basic;
    window.incomeData.empType          = state.empType;
    window.incomeData.totalBonus       = totalBonus;
    window.incomeData._barComponents   = {
      base: baseSalaryAnnual, allowance: allowanceAnnual,
      commission: commAnnual, director: dirAnnual,
      bonus: totalBonus, other: otherAnnual,
    };

    // Expose breakdown bar updater for CPF module
    window.incomeUpdateBreakdownBar = updateBreakdownBar;

    // Trigger CPF recalc if loaded (CPF will update summary bar and breakdown)
    if (typeof window.cpfRecalc === 'function') window.cpfRecalc();
  }

  /* ── Init ────────────────────────────────────────────────── */
  function init() {
    loadState();

    // Restore saved values
    restoreEmpType();
    restoreSection1Inputs();
    restoreAwsToggle();
    restoreBonusMode();
    restoreSection2Inputs();
    restoreFixedOtherRows();
    restoreCustomRows();

    // Bind interactive elements
    initEmpTypeToggle();
    initAwsToggle();
    initBonusModeToggle();
    initSection1Inputs();
    initSection2Inputs();
    initFixedOtherRows();
    initAddStreamButton();

    // Initial calculation pass
    recalcAll();

    // Wire up Clear All button
    const clearBtn = el('btn-clear-income');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        if (!confirm('Clear all income inputs? This cannot be undone.')) return;
        clearAll();
      });
    }
  }

  function clearAll() {
    // Reset state to defaults
    state = {
      empType: 'employed',
      basicSalary: '',
      fixedAllowances: '',
      commission: '',
      commissionFreq: '12',
      directorFees: '',
      directorFeesFreq: '4',
      awsEnabled: true,
      bonusMode: 'months',
      bonusMonths: '',
      bonusAmount: '',
      otherRows: [],
      otherFixed: {
        rental:  { amount: '', freq: '12' },
        cpflife: { amount: '', freq: '12' }
      }
    };
    customRowCount = 0;
    localStorage.removeItem(STORAGE_KEY);

    // Remove custom rows from DOM
    const container = el('other-income-rows');
    if (container) {
      container.querySelectorAll('.other-income-row--custom').forEach(r => r.remove());
    }
    updateAddButton();

    // Re-apply all defaults to UI
    restoreEmpType();
    restoreSection1Inputs();
    restoreAwsToggle();
    restoreBonusMode();
    restoreSection2Inputs();
    restoreFixedOtherRows();
    recalcAll();
  }

  // Run when DOM is ready (page is injected into #content)
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();


/* ═══════════════════════════════════════════════════════════
   Section 4 — CPF Breakdown Module
═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  /* ── CPF Contribution Rates ──────────────────────────────── */
  const CONTRIB_RATES = [
    { key: '55below', label: '55 & below', maxAge: 55,  er: 0.17,   ee: 0.20   },
    { key: '55to60',  label: 'Above 55–60', maxAge: 60,  er: 0.16,   ee: 0.18   },
    { key: '60to65',  label: 'Above 60–65', maxAge: 65,  er: 0.125,  ee: 0.125  },
    { key: '65to70',  label: 'Above 65–70', maxAge: 70,  er: 0.09,   ee: 0.075  },
    { key: 'above70', label: 'Above 70',    maxAge: 999, er: 0.075,  ee: 0.05   },
  ];

  /* ── CPF Allocation Rates ────────────────────────────────── */
  const ALLOC_RATES = [
    { key: '35below', maxAge: 35,  oa: 0.6217, sara: 0.1621, ma: 0.2162, saLabel: 'SA' },
    { key: '35to45',  maxAge: 45,  oa: 0.5677, sara: 0.1891, ma: 0.2432, saLabel: 'SA' },
    { key: '45to50',  maxAge: 50,  oa: 0.5136, sara: 0.2162, ma: 0.2702, saLabel: 'SA' },
    { key: '50to55',  maxAge: 55,  oa: 0.4055, sara: 0.3108, ma: 0.2837, saLabel: 'SA' },
    { key: '55to60',  maxAge: 60,  oa: 0.3530, sara: 0.3382, ma: 0.3088, saLabel: 'RA' },
    { key: '60to65',  maxAge: 65,  oa: 0.1400, sara: 0.4400, ma: 0.4200, saLabel: 'RA' },
    { key: '65to70',  maxAge: 70,  oa: 0.0607, sara: 0.3030, ma: 0.6363, saLabel: 'RA' },
    { key: 'above70', maxAge: 999, oa: 0.0800, sara: 0.0800, ma: 0.8400, saLabel: 'RA' },
  ];

  const OW_CEILING     = 8000;
  const AW_ANNUAL_CAP  = 102000;

  /* ── Helpers ─────────────────────────────────────────────── */
  const el = (id) => document.getElementById(id);
  const fmt = (n) => Number(n).toLocaleString('en-SG', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  const fmtDollar = (n) => '$' + fmt(n);
  const parseNum = (v) => { const n = parseFloat(v); return isNaN(n) || n < 0 ? 0 : n; };

  /* ── Rate lookup ─────────────────────────────────────────── */
  function getContribRate(age) {
    return CONTRIB_RATES.find(r => age <= r.maxAge) || CONTRIB_RATES[CONTRIB_RATES.length - 1];
  }

  function getAllocRate(age) {
    return ALLOC_RATES.find(r => age <= r.maxAge) || ALLOC_RATES[ALLOC_RATES.length - 1];
  }

  /* ── Highlight table rows ────────────────────────────────── */
  function highlightContribTable(age) {
    const tbody = document.querySelector('#cpf-contrib-table tbody');
    if (!tbody) return;
    const rate = getContribRate(age);
    tbody.querySelectorAll('tr').forEach(tr => {
      tr.classList.toggle('cpf-row-active', tr.dataset.ageKey === rate.key);
    });
  }

  function highlightAllocTable(age) {
    const tbody = document.querySelector('#cpf-alloc-table tbody');
    if (!tbody) return;
    const alloc = getAllocRate(age);
    tbody.querySelectorAll('tr').forEach(tr => {
      tr.classList.toggle('cpf-row-active', tr.dataset.ageKey === alloc.key);
    });
  }

  /* ── Main recalc ─────────────────────────────────────────── */
  function cpfRecalc() {
    // No CPF for self-employed or freelance
    const empType = (window.incomeData && window.incomeData.empType) || 'employed';
    if (empType === 'self-employed' || empType === 'freelance') {
      clearCpfFields();
      const grossAnnual = (window.incomeData && window.incomeData.grossAnnual) || 0;
      updateSummaryBar(0, grossAnnual);
      return;
    }

    const age = getAgeFromSettings();

    // Update age display
    updateAgeDisplay(age);

    // Pull income data from Part 1
    const grossMonthly = (window.incomeData && window.incomeData.grossMonthly) || 0;
    const totalBonus   = (window.incomeData && window.incomeData.totalBonus)   || 0;

    // Highlight tables (only if age available)
    if (age > 0) {
      highlightContribTable(age);
      highlightAllocTable(age);
    }

    // OW subject to CPF
    const owSubject = Math.min(grossMonthly, OW_CEILING);
    const owEl = el('cpf-ow-subject');
    if (owEl) owEl.textContent = fmt(owSubject);

    if (age <= 0) {
      // No age in Settings — clear all CPF fields
      clearCpfFields();
      const grossAnnual = (window.incomeData && window.incomeData.grossAnnual) || 0;
      updateSummaryBar(0, grossAnnual);
      return;
    }

    const contribRate = getContribRate(age);
    const allocRate   = getAllocRate(age);

    // Rates labels
    const rateLabel = contribRate.label;
    const eeRateEl  = el('cpf-ee-rate-label');
    const erRateEl  = el('cpf-er-rate-label');
    if (eeRateEl) eeRateEl.textContent = (contribRate.ee * 100) + '% (' + rateLabel + ')';
    if (erRateEl) erRateEl.textContent = (contribRate.er * 100) + '% (' + rateLabel + ')';

    // Monthly contributions
    const eeMonthly    = Math.round(owSubject * contribRate.ee);
    const erMonthly    = Math.round(owSubject * contribRate.er);
    const totalMonthly = eeMonthly + erMonthly;

    const eeMonthlyEl = el('cpf-ee-monthly');
    const erMonthlyEl = el('cpf-er-monthly');
    const totalMonthlyEl = el('cpf-total-monthly');
    if (eeMonthlyEl) eeMonthlyEl.textContent = fmt(eeMonthly);
    if (erMonthlyEl) erMonthlyEl.textContent = fmt(erMonthly);
    if (totalMonthlyEl) totalMonthlyEl.textContent = fmt(totalMonthly);

    // Account allocation — computed in order: MA first, then SA/RA, remainder to OA
    const maMonthly   = Math.round(totalMonthly * allocRate.ma);
    const saraMonthly = Math.round(totalMonthly * allocRate.sara);
    const oaMonthly   = totalMonthly - maMonthly - saraMonthly;

    // SA / RA label
    const saraLabel   = allocRate.saLabel;
    const saraLabelEl = el('cpf-sara-label');
    const saraSubEl   = el('cpf-sara-sub');
    if (saraLabelEl) saraLabelEl.textContent = saraLabel;
    if (saraSubEl) saraSubEl.textContent = saraLabel === 'RA' ? 'Retirement Account' : 'Special Account';

    const oaMonthlyEl   = el('cpf-oa-monthly');
    const oaAnnualEl    = el('cpf-oa-annual');
    const saraMonthlyEl = el('cpf-sara-monthly');
    const saraAnnualEl  = el('cpf-sara-annual');
    const maMonthlyEl   = el('cpf-ma-monthly');
    const maAnnualEl    = el('cpf-ma-annual');

    if (oaMonthlyEl)   oaMonthlyEl.textContent   = fmtDollar(oaMonthly);
    if (oaAnnualEl)    oaAnnualEl.textContent     = fmtDollar(oaMonthly * 12) + ' / yr';
    if (saraMonthlyEl) saraMonthlyEl.textContent  = fmtDollar(saraMonthly);
    if (saraAnnualEl)  saraAnnualEl.textContent   = fmtDollar(saraMonthly * 12) + ' / yr';
    if (maMonthlyEl)   maMonthlyEl.textContent    = fmtDollar(maMonthly);
    if (maAnnualEl)    maAnnualEl.textContent      = fmtDollar(maMonthly * 12) + ' / yr';

    // ── Bonus CPF (Sub-section C) ──────────────────────────
    const owAnnual  = owSubject * 12;
    const awCeiling = Math.max(0, AW_ANNUAL_CAP - owAnnual);
    const awSubject = Math.min(totalBonus, awCeiling);

    const eeBonus   = Math.round(awSubject * contribRate.ee);
    const erBonus   = Math.round(awSubject * contribRate.er);

    const awSubjectEl = el('cpf-aw-subject');
    const eeBonusEl   = el('cpf-ee-bonus');
    const erBonusEl   = el('cpf-er-bonus');
    if (awSubjectEl) awSubjectEl.textContent = fmt(awSubject);
    if (eeBonusEl)   eeBonusEl.textContent   = fmt(eeBonus);
    if (erBonusEl)   erBonusEl.textContent   = fmt(erBonus);

    // ── Total employee CPF deduction (salary + bonus) ──────
    const totalEeAnnual = (eeMonthly * 12) + eeBonus;

    // Export to window.incomeData
    window.incomeData = window.incomeData || {};
    window.incomeData.cpfDeduction = totalEeAnnual;
    window.incomeData.eeMonthly    = eeMonthly;

    // Update summary bar
    const grossAnnual = (window.incomeData && window.incomeData.grossAnnual) || 0;
    updateSummaryBar(totalEeAnnual, grossAnnual);
  }

  function clearCpfFields() {
    const ids = [
      'cpf-ee-rate-label', 'cpf-er-rate-label',
      'cpf-ee-monthly', 'cpf-er-monthly', 'cpf-total-monthly',
      'cpf-aw-subject', 'cpf-ee-bonus', 'cpf-er-bonus',
    ];
    ids.forEach(id => { const e = el(id); if (e) e.textContent = '—'; });
    ['cpf-oa-monthly','cpf-sara-monthly','cpf-ma-monthly'].forEach(id => {
      const e = el(id); if (e) e.textContent = '$0';
    });
    ['cpf-oa-annual','cpf-sara-annual','cpf-ma-annual'].forEach(id => {
      const e = el(id); if (e) e.textContent = '$0 / yr';
    });
    window.incomeData = window.incomeData || {};
    window.incomeData.cpfDeduction = 0;
    window.incomeData.eeMonthly    = 0;
  }

  /* ── Summary bar update ──────────────────────────────────── */
  function updateSummaryBar(cpfDeduction, grossAnnual) {
    const barCpf     = el('bar-cpf');
    const barNet     = el('bar-net');
    const barMonthly = el('bar-monthly');

    if (barCpf) barCpf.textContent = cpfDeduction > 0 ? fmtDollar(cpfDeduction) : '$0';

    const netAnnual = grossAnnual - cpfDeduction;
    if (barNet) {
      barNet.textContent = fmtDollar(Math.max(0, netAnnual));
      barNet.classList.toggle('inc-summary-value--placeholder', cpfDeduction === 0);
    }
    if (barMonthly) {
      barMonthly.textContent = fmtDollar(Math.max(0, netAnnual / 12));
      barMonthly.classList.toggle('inc-summary-value--placeholder', cpfDeduction === 0);
    }

    // Update Section 1 trio row
    const eeMonthly = (window.incomeData && window.incomeData.eeMonthly) || 0;
    const grossMonthly = (window.incomeData && window.incomeData.grossMonthly) || 0;
    const eeCpfEl = el('gross-monthly-ee-cpf');
    const netMonthlyEl = el('gross-monthly-net');
    if (eeCpfEl)     eeCpfEl.textContent     = fmt(eeMonthly);
    if (netMonthlyEl) netMonthlyEl.textContent = fmt(Math.max(0, grossMonthly - eeMonthly));

    // Refresh breakdown bar with updated CPF segment
    const comps = (window.incomeData && window.incomeData._barComponents) || {};
    if (typeof window.incomeUpdateBreakdownBar === 'function') {
      window.incomeUpdateBreakdownBar(comps);
    }
  }

  /* ── Collapsible toggle ──────────────────────────────────── */
  function initCollapsible() {
    const btn  = el('cpf-collapse-btn');
    const body = el('cpf-collapse-body');
    const chev = el('cpf-chevron');
    if (!btn || !body) return;

    btn.addEventListener('click', () => {
      const isOpen = body.classList.contains('open');
      body.classList.toggle('open', !isOpen);
      chev && chev.classList.toggle('open', !isOpen);
      btn.setAttribute('aria-expanded', String(!isOpen));
    });
  }

  /* ── Read age from Settings (atlas-client-profile) ──────── */
  function getAgeFromSettings() {
    try {
      const raw = localStorage.getItem('atlas-client-profile');
      if (raw) {
        const profile = JSON.parse(raw);
        const age = parseInt(profile.age, 10);
        if (!isNaN(age) && age > 0) return age;
      }
    } catch (e) {}
    return 0;
  }

  function updateAgeDisplay(age) {
    const displayEl = el('cpf-age-display');
    const hintEl    = el('cpf-age-hint');
    if (displayEl) displayEl.textContent = age > 0 ? age : '—';
    if (hintEl) {
      hintEl.textContent = age > 0
        ? ''
        : 'Enter age in Settings → Client Profile to enable CPF calculations.';
    }
  }

  /* ── Init ────────────────────────────────────────────────── */
  function initCpf() {
    initCollapsible();

    // Expose recalc for Part 1 to call
    window.cpfRecalc = cpfRecalc;

    // Initial calculation
    cpfRecalc();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCpf);
  } else {
    initCpf();
  }

})();
