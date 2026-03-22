/* ═══════════════════════════════════════════════════════════
   Atlas Financial Advisory — Dashboard Module
   js/dashboard.js
   Loaded when the Dashboard tab is active.
   All data read from localStorage — no window.* objects used.
═══════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  /* ── Storage keys (must match each module) ─────────────── */
  const KEY_CLIENT   = 'atlas-client-profile';
  const KEY_INCOME   = 'atlas_income_v1';
  const KEY_EXPENSES = 'atlas_expenses_v1';
  const KEY_ASSETS   = 'atlas_assets_v2';

  /* ── Helpers ────────────────────────────────────────────── */
  const el  = id => document.getElementById(id);
  const fmt = n  => '$' + Number(n || 0).toLocaleString('en-SG', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  const pct = n  => n.toFixed(1) + '%';

  function parseNum(v) {
    const n = parseFloat(String(v || '').replace(/,/g, ''));
    return isNaN(n) || n < 0 ? 0 : n;
  }

  function setText(id, text) {
    const node = el(id);
    if (node) node.textContent = text;
  }

  /* ── Load & parse localStorage data ────────────────────── */
  function loadJSON(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (_) { return null; }
  }

  /* ── Reconstruct income from saved state ───────────────── */
  function deriveIncome(raw) {
    if (!raw) return null;

    const parseN = v => { const n = parseFloat(String(v || '').replace(/,/g, '')); return isNaN(n) || n < 0 ? 0 : n; };

    const basic      = parseN(raw.basicSalary);
    const allowances = parseN(raw.fixedAllowances);
    const commAmt    = parseN(raw.commission);
    const commMult   = parseInt(raw.commissionFreq, 10) || 12;
    const commAnnual = commAmt * commMult;

    const dirAmt     = parseN(raw.directorFees);
    const dirMult    = parseInt(raw.directorFeesFreq, 10) || 4;
    const dirAnnual  = dirAmt * dirMult;

    const awsAmount  = (raw.awsEnabled !== false) ? basic : 0;

    let perfBonus = 0;
    if (raw.bonusMode === 'amount') {
      perfBonus = parseN(raw.bonusAmount);
    } else {
      const bonusMonths = parseN(raw.bonusMonths);
      perfBonus = bonusMonths * basic;
    }

    const totalBonus     = awsAmount + perfBonus;
    const baseSalaryAnn  = basic * 12;
    const allowanceAnn   = allowances * 12;

    // Other fixed income (rental, cpflife)
    let otherAnnual = 0;
    const otherFixed = raw.otherFixed || {};
    ['rental', 'cpflife'].forEach(id => {
      const row = otherFixed[id] || {};
      const amt  = parseN(row.amount);
      const mult = parseInt(row.freq, 10) || 12;
      otherAnnual += amt * mult;
    });

    // Custom other income rows
    const otherRows = raw.otherRows || [];
    otherRows.forEach(row => {
      const amt  = parseN(row.amount);
      const mult = parseInt(row.freq, 10) || 12;
      otherAnnual += amt * mult;
    });

    const grossAnnual  = baseSalaryAnn + allowanceAnn + totalBonus + commAnnual + dirAnnual + otherAnnual;
    const grossMonthly = basic + allowances;

    // CPF deduction — try to read from incomeData export if available (set by cpf.js)
    // Otherwise estimate as 0 (conservative)
    const cpfDeduction = (typeof window !== 'undefined' && window.incomeData && window.incomeData.cpfDeduction)
      ? window.incomeData.cpfDeduction : 0;

    const netAnnual    = Math.max(0, grossAnnual - cpfDeduction);
    const netMonthly   = netAnnual / 12;

    return {
      grossAnnual,
      grossMonthly,
      netAnnual,
      netMonthly,
      cpfDeduction,
      empType: raw.empType || 'employed',
      // Individual components for legend/tooltip breakdown
      components: {
        baseSalaryAnn,
        allowanceAnn,
        commAnnual,
        dirAnnual,
        totalBonus,
        otherAnnual,
      },
    };
  }

  /* ── Reconstruct expenses from saved rows ──────────────── */
  function deriveExpenses(raw) {
    if (!raw || !Array.isArray(raw.rows)) return null;

    let totalAnnual = 0;
    const byCategory = {};

    raw.rows.forEach(row => {
      const ann = parseNum(row.monthly)    * 12
                + parseNum(row.quarterly)  * 4
                + parseNum(row.halfYearly) * 2
                + parseNum(row.annual);

      totalAnnual += ann;
      const cat = row.category || 'Miscellaneous';
      byCategory[cat] = (byCategory[cat] || 0) + ann;
    });

    return {
      totalAnnual,
      totalMonthly: totalAnnual / 12,
      byCategory,
      loanAnnual:      byCategory['Loan Repayment']         || 0,
      insuranceAnnual: byCategory['Insurance']              || 0,
      ltaAnnual:       byCategory['Long Term Accumulation'] || 0,
      taxesAnnual:     byCategory['Taxes']                  || 0,
    };
  }

  /* ── Reconstruct assets / cash savings from saved state ── */
  function deriveAssets(raw) {
    if (!raw) return null;

    const parseN = v => { const n = parseFloat(String(v || '').replace(/,/g, '')); return isNaN(n) || n < 0 ? 0 : n; };

    const dyn = raw.dynamic || {};
    const fix = raw.fixed   || {};

    function sumDyn(cardId) {
      return (dyn[cardId] || []).reduce((s, r) => s + parseN(r.value), 0);
    }

    const resProperty  = sumDyn('res-property');
    const invProperty  = sumDyn('inv-property');
    const carAsset     = sumDyn('car');
    const cashSavings  = sumDyn('cash');
    const liquidAssets = sumDyn('liquid');
    const lockedAssets = sumDyn('locked');

    // CPF breakdown
    const cpfFixed  = fix['cpf'] || {};
    const cpfOA     = parseN(cpfFixed.oa);
    const cpfSA     = parseN(cpfFixed.sa);
    const cpfMA     = parseN(cpfFixed.ma);
    const cpfRA     = parseN(cpfFixed.ra);
    const cpfisOA   = parseN(cpfFixed.cpfis_oa);
    const cpfisSA   = parseN(cpfFixed.cpfis_sa);
    const cpfTotal  = cpfOA + cpfSA + cpfMA + cpfRA + cpfisOA + cpfisSA;

    // Liabilities
    const propLoans   = sumDyn('prop-loans');
    const carLoans    = sumDyn('car-loans');
    const liabOthers  = sumDyn('liab-others');
    const personalDebt = Object.values(fix['personal-debt'] || {}).reduce((s, v) => s + parseN(v), 0);
    const totalLiabilities = propLoans + carLoans + liabOthers + personalDebt;

    // Totals & ratios
    const totalAssets = resProperty + invProperty + carAsset + cpfTotal + cashSavings + liquidAssets + lockedAssets;
    const netWorth    = totalAssets - totalLiabilities;

    const liquidTotal         = liquidAssets + cashSavings;
    const investedAssets      = invProperty + cpfTotal + liquidAssets + lockedAssets;
    const investedAssetsExCPF = invProperty + liquidAssets + lockedAssets + cpfisOA + cpfisSA;

    return {
      cashSavings,
      totalLiabilities,
      // Expanded for Net Worth panel
      resProperty,
      invProperty,
      carAsset,
      liquidAssets,
      lockedAssets,
      cpfTotal,
      cpfisOA,
      cpfisSA,
      totalAssets,
      netWorth,
      liquidTotal,
      investedAssets,
      investedAssetsExCPF,
      propLoans,
      carLoans,
      liabOthers,
      personalDebt,
    };
  }

  /* ── Format meeting date ────────────────────────────────── */
  function formatMeetingDate(iso) {
    if (!iso) return '—';
    const [y, m, d] = iso.split('-').map(Number);
    if (!y || !m || !d) return '—';
    const months = ['January','February','March','April','May','June',
                    'July','August','September','October','November','December'];
    return `${d} ${months[m - 1]} ${y}`;
  }

  /* ── Client header ─────────────────────────────────────── */
  function renderClientBar(client) {
    const nameEl = el('db-client-name');
    const dateEl = el('db-meeting-date');

    if (!nameEl) return;

    if (client && client.fullName) {
      const display = client.age
        ? `${client.fullName}, ${client.age}`
        : client.fullName;
      nameEl.textContent = display;
      nameEl.className = 'db-client-name';
    } else {
      nameEl.textContent = 'Client Profile Incomplete — go to Settings';
      nameEl.className = 'db-client-name db-client-name--incomplete';
    }

    if (dateEl) {
      dateEl.textContent = client && client.meetingDate
        ? formatMeetingDate(client.meetingDate)
        : '—';
    }
  }

  /* ── Ratio statuses (used for health bar + pills) ──────── */
  /* Returns { id, label, status: 'green'|'amber'|'red'|'na', scrollTarget } */
  function computeRatioStatuses(income, expenses, assets) {
    const ratios = [];

    // 1. Emergency Funds
    {
      const cash     = assets ? assets.cashSavings : 0;
      const monthlyE = expenses ? expenses.totalMonthly : 0;
      let status = 'na';
      if (assets && expenses && monthlyE > 0) {
        const months = cash / monthlyE;
        if (months >= 6 && months <= 12) status = 'green';
        else if (months >= 3)            status = 'amber';
        else                             status = 'red';
      }
      ratios.push({ id: 'emergency', label: 'Emergency Funds', status, scrollTarget: 'db-ratio-row-emergency' });
    }

    // 2. TDSR
    {
      let status = 'na';
      if (income && expenses) {
        const loanMonthly  = expenses.loanAnnual / 12;
        const grossMonthly = income.grossAnnual / 12;
        if (grossMonthly > 0) {
          const tdsr = (loanMonthly / grossMonthly) * 100;
          status = tdsr <= 30 ? 'green' : 'red';
        }
      }
      ratios.push({ id: 'tdsr', label: 'TDSR', status, scrollTarget: 'db-ratio-row-tdsr' });
    }

    // 3. LTA
    {
      let status = 'na';
      if (income && expenses && income.grossAnnual > 0) {
        const lta = (expenses.ltaAnnual / income.grossAnnual) * 100;
        status = lta >= 20 ? 'green' : 'amber';
      }
      ratios.push({ id: 'lta', label: 'LTA', status, scrollTarget: 'db-ratio-row-lta' });
    }

    // 4. Protection Coverage
    {
      let status = 'na';
      if (income && expenses && income.grossAnnual > 0) {
        const ins = (expenses.insuranceAnnual / income.grossAnnual) * 100;
        if (ins >= 8 && ins <= 15) status = 'green';
        else                       status = 'amber';
      }
      ratios.push({ id: 'protection', label: 'Protection', status, scrollTarget: 'db-ratio-row-protection' });
    }

    // 5. Debt to Assets
    {
      let status = 'na';
      if (assets && assets.totalAssets > 0) {
        const dta = (assets.totalLiabilities / assets.totalAssets) * 100;
        status = dta < 25 ? 'green' : dta < 50 ? 'amber' : 'red';
      }
      ratios.push({ id: 'dta', label: 'Debt to Assets', status, scrollTarget: 'db-ratio-row-dta' });
    }

    // 6. Efficiency Ratio excl. CPF
    {
      let status = 'na';
      if (assets && assets.netWorth > 0) {
        const effE = (assets.investedAssetsExCPF / assets.netWorth) * 100;
        status = effE >= 50 ? 'green' : 'amber';
      }
      ratios.push({ id: 'eff-excl', label: 'Efficiency (ex-CPF)', status, scrollTarget: 'db-ratio-row-eff-excl' });
    }

    // 7. Liquid Assets Ratio
    {
      let status = 'na';
      if (assets && assets.netWorth > 0) {
        const liq = (assets.liquidTotal / assets.netWorth) * 100;
        status = liq >= 15 ? 'green' : 'amber';
      }
      ratios.push({ id: 'liquid', label: 'Liquid Assets', status, scrollTarget: 'db-ratio-row-liquid' });
    }

    return ratios;
  }

  /* ── Health summary bar ─────────────────────────────────── */
  function renderHealthBar(ratioStatuses) {
    const dot    = el('db-health-dot');
    const label  = el('db-health-label');
    const sentence = el('db-health-sentence');

    const known      = ratioStatuses.filter(r => r.status !== 'na');
    const greenCount = known.filter(r => r.status === 'green').length;

    let overallStatus, overallLabel;

    if (known.length === 0) {
      overallStatus = 'na';
      overallLabel  = 'Incomplete Data';
    } else if (greenCount >= 5) {
      overallStatus = 'green';
      overallLabel  = 'Good';
    } else if (greenCount >= 3) {
      overallStatus = 'amber';
      overallLabel  = 'Fair';
    } else {
      overallStatus = 'red';
      overallLabel  = 'Needs Attention';
    }

    if (dot) {
      dot.className = `db-health-dot db-health-dot--${overallStatus === 'na' ? 'amber' : overallStatus}`;
    }
    if (label) {
      label.textContent = overallLabel;
      label.className   = `db-health-label db-health-label--${overallStatus === 'na' ? 'amber' : overallStatus}`;
    }

    // Auto-generated sentence
    if (sentence) {
      if (known.length === 0) {
        sentence.textContent = 'Complete the Income and Expenses tabs to see your health summary.';
      } else {
        const issues = [];
        const tdsr    = ratioStatuses.find(r => r.id === 'tdsr');
        const emg     = ratioStatuses.find(r => r.id === 'emergency');
        const lta     = ratioStatuses.find(r => r.id === 'lta');
        const dta     = ratioStatuses.find(r => r.id === 'dta');
        const effExcl = ratioStatuses.find(r => r.id === 'eff-excl');
        const liq     = ratioStatuses.find(r => r.id === 'liquid');

        if (tdsr    && tdsr.status === 'red')                         issues.push('consider reviewing loan commitments');
        if (emg     && (emg.status === 'amber' || emg.status === 'red')) issues.push('build emergency reserves');
        if (lta     && lta.status === 'amber')                        issues.push('increase long term savings contributions');
        if (effExcl && effExcl.status === 'amber')                    issues.push('consider deploying more into invested assets');
        if (dta     && (dta.status === 'amber' || dta.status === 'red')) issues.push('work towards reducing total debt');
        if (liq     && liq.status === 'amber')                        issues.push('improve liquid asset coverage');

        if (issues.length === 0) {
          sentence.textContent = 'Strong overall financial health across all key areas.';
        } else if (issues.length === 1) {
          sentence.textContent = issues[0].charAt(0).toUpperCase() + issues[0].slice(1) + '.';
        } else {
          sentence.textContent = issues.slice(0, 2).join(' and ') + '.';
        }
      }
    }

    // Pills
    const pillsContainer = el('db-ratio-pills');
    if (pillsContainer) {
      pillsContainer.innerHTML = '';
      ratioStatuses.forEach(r => {
        const pill = document.createElement('div');
        pill.className = `db-ratio-pill db-ratio-pill--${r.status === 'na' ? 'na' : r.status}`;
        pill.innerHTML = `<span class="db-ratio-pill-dot"></span>${r.label}`;
        pill.title = 'Jump to ' + r.label;
        pill.addEventListener('click', () => {
          const target = el(r.scrollTarget);
          if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
        pillsContainer.appendChild(pill);
      });
    }
  }

  /* ── Key numbers ────────────────────────────────────────── */
  function renderKeyNumbers(income, expenses) {
    const netAnnualEl   = el('db-net-annual');
    const expEl         = el('db-annual-expenses');
    const netEl         = el('db-net-cashflow');

    const netAnnual     = income   ? income.netAnnual        : 0;
    const totalExpenses = expenses ? expenses.totalAnnual    : 0;
    const netCashflow   = netAnnual - totalExpenses;

    if (netAnnualEl) {
      netAnnualEl.textContent = income ? fmt(netAnnual) : '—';
      netAnnualEl.className   = 'db-key-value';
    }

    if (expEl) {
      expEl.textContent = expenses ? fmt(totalExpenses) : '—';
      expEl.className   = 'db-key-value';
    }

    if (netEl) {
      if (!income || !expenses) {
        netEl.textContent = '—';
        netEl.className   = 'db-key-value db-key-value--large';
      } else {
        const absVal = fmt(Math.abs(netCashflow));
        netEl.textContent = netCashflow < 0 ? '−' + absVal : absVal;
        netEl.className   = 'db-key-value db-key-value--large ' +
          (netCashflow >= 0 ? 'db-key-value--positive' : 'db-key-value--negative');
      }
    }
  }

  /* ── Income vs Expenses horizontal bars ─────────────────── */
  function renderBarChart(income, expenses) {
    const incomeBar    = el('db-income-bar');
    const expensesBar  = el('db-expenses-bar');
    const incomeAmt    = el('db-income-bar-amt');
    const expensesAmt  = el('db-expenses-bar-amt');
    const placeholder  = el('db-bar-placeholder');

    const hasIncome   = income   && income.netAnnual    > 0;
    const hasExpenses = expenses && expenses.totalAnnual > 0;

    if (!hasIncome && !hasExpenses) {
      if (placeholder) placeholder.style.display = '';
      if (incomeBar)   incomeBar.style.width   = '0%';
      if (expensesBar) expensesBar.innerHTML = '';
      if (incomeAmt)   incomeAmt.textContent  = '—';
      if (expensesAmt) expensesAmt.textContent = '—';
      return;
    }

    if (placeholder) placeholder.style.display = 'none';

    const netAnnual     = hasIncome   ? income.netAnnual      : 0;
    const grossAnnual   = hasIncome   ? income.grossAnnual    : 0;
    const cpfDeduction  = hasIncome   ? income.cpfDeduction   : 0;
    const totalExpenses = hasExpenses ? expenses.totalAnnual  : 0;
    const maxVal        = Math.max(netAnnual, totalExpenses, 1);

    // Income bar — net annual as baseline
    if (incomeBar)  incomeBar.style.width  = ((netAnnual / maxVal) * 100).toFixed(2) + '%';
    if (incomeAmt)  incomeAmt.textContent  = hasIncome ? fmt(netAnnual) : '—';

    // ── Income bar tooltip components (per-source breakdown) ──
    const comp = hasIncome ? income.components : null;
    const incomeComponents = hasIncome ? (() => {
      const rows = [];
      const add = (label, amt) => {
        if (amt > 0) rows.push({
          label,
          val: fmt(amt) + ' (' + ((amt / grossAnnual) * 100).toFixed(1) + '%)',
        });
      };
      add('Basic Salary', comp.baseSalaryAnn);
      add('Fixed Allowances', comp.allowanceAnn);
      add('Commission', comp.commAnnual);
      add('Director Fees', comp.dirAnnual);
      add('Bonus', comp.totalBonus);
      add('Other Income', comp.otherAnnual);
      if (cpfDeduction > 0) rows.push({ label: 'CPF Deduction', val: '−' + fmt(cpfDeduction) });
      rows.push({ label: 'Net Annual Income', val: fmt(netAnnual), total: true });
      return rows;
    })() : null;

    // Expense segments
    const SEG_DEFS = [
      { key: 'Long Term Accumulation', cls: 'db-seg-lta',       color: '#c9a84c', label: 'Long Term Accumulation' },
      { key: 'Loan Repayment',         cls: 'db-seg-loan',      color: '#78350f', label: 'Loan Repayment' },
      { key: 'Insurance',              cls: 'db-seg-insurance', color: '#0f766e', label: 'Insurance' },
      { key: 'Taxes',                  cls: 'db-seg-taxes',     color: '#b91c1c', label: 'Taxes' },
    ];

    let namedTotal = 0;
    const byCat   = expenses ? (expenses.byCategory || {}) : {};
    const segData = SEG_DEFS.map(s => {
      const amt = byCat[s.key] || 0;
      namedTotal += amt;
      return { ...s, amt };
    });
    const otherAmt = Math.max(0, totalExpenses - namedTotal);
    const allSegs  = [...segData, { cls: 'db-seg-other', color: '#4b5563', label: 'Other', amt: otherAmt }]
                       .filter(s => s.amt > 0);

    // Expenses bar — segmented
    if (expensesBar && hasExpenses) {
      expensesBar.style.width = ((totalExpenses / maxVal) * 100).toFixed(2) + '%';
      expensesBar.innerHTML = allSegs.map(s => {
        const w = ((s.amt / totalExpenses) * 100).toFixed(3);
        return `<div class="db-bar-seg ${s.cls}" style="width:${w}%"></div>`;
      }).join('');
    }

    if (expensesAmt) expensesAmt.textContent = hasExpenses ? fmt(totalExpenses) : '—';

    // ── Expenses tooltip components ──
    const expComponents = hasExpenses ? [
      ...allSegs.map(s => ({
        label: s.label,
        val: fmt(s.amt) + ' (' + ((s.amt / totalExpenses) * 100).toFixed(1) + '%)',
      })),
      { label: 'Total Expenses', val: fmt(totalExpenses), total: true },
    ] : null;

    // ── Tooltip wiring ──
    bindBarTooltip('db-income-bar-track',   'Income',   incomeComponents);
    bindBarTooltip('db-expenses-bar-track', 'Expenses', expComponents);
  }

  /* ── Bar hover tooltip ──────────────────────────────────── */
  function bindBarTooltip(trackId, title, components) {
    const track = el(trackId);
    const tip   = el('db-bar-tooltip');
    if (!track || !tip) return;

    function buildHTMLProperly() {
      if (!components || !components.length) return '';
      let html = `<div class="db-bar-tt-title">${title}</div>`;
      const nonTotal = components.filter(c => !c.total);
      const totals   = components.filter(c => c.total);
      nonTotal.forEach(c => {
        html += `<div class="db-bar-tt-row"><span class="db-tt-label">${c.label}</span><span class="db-tt-val">${c.val}</span></div>`;
      });
      if (totals.length) {
        html += '<div class="db-bar-tt-divider"></div>';
        totals.forEach(c => {
          html += `<div class="db-bar-tt-row db-bar-tt-row--total"><span class="db-tt-label">${c.label}</span><span class="db-tt-val">${c.val}</span></div>`;
        });
      }
      return html;
    }

    function position(e) {
      const margin = 14;
      const tw = tip.offsetWidth  || 220;
      const th = tip.offsetHeight || 120;
      let x = e.clientX + margin;
      let y = e.clientY + margin;
      if (x + tw > window.innerWidth  - margin) x = e.clientX - tw - margin;
      if (y + th > window.innerHeight - margin) y = e.clientY - th - margin;
      tip.style.left = x + 'px';
      tip.style.top  = y + 'px';
    }

    // Remove old listeners by cloning
    const newTrack = track.cloneNode(true);
    track.parentNode.replaceChild(newTrack, track);

    newTrack.style.cursor = components ? 'default' : 'default';

    newTrack.addEventListener('mouseenter', e => {
      if (!components) return;
      tip.innerHTML = buildHTMLProperly();
      position(e);
      tip.style.opacity = '1';
    });
    newTrack.addEventListener('mousemove', position);
    newTrack.addEventListener('mouseleave', () => { tip.style.opacity = '0'; });
  }

  /* ── Monthly comparison ─────────────────────────────────── */
  function renderMonthlyComparison(income, expenses) {
    const takeEl    = el('db-monthly-takehome');
    const expEl     = el('db-monthly-expenses');
    const surplusEl = el('db-monthly-surplus');
    const progWrap  = el('db-monthly-progress-wrap');
    const progFill  = el('db-monthly-progress-fill');
    const progPct   = el('db-monthly-progress-pct');

    const takeHome      = income   ? income.netMonthly        : null;
    const monthlyExp    = expenses ? expenses.totalMonthly     : null;

    if (takeEl) takeEl.textContent = takeHome !== null ? fmt(takeHome) : '—';
    if (expEl)  expEl.textContent  = monthlyExp !== null ? fmt(monthlyExp) : '—';

    if (takeHome !== null && monthlyExp !== null) {
      const surplus = takeHome - monthlyExp;
      if (surplusEl) {
        surplusEl.textContent = fmt(Math.abs(surplus));
        // Prepend minus for deficit
        if (surplus < 0) surplusEl.textContent = '−$' + Number(Math.abs(surplus)).toLocaleString('en-SG', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
        surplusEl.className = 'db-monthly-row-value ' + (surplus >= 0 ? 'db-monthly-row-value--positive' : 'db-monthly-row-value--negative');
      }

      // Progress bar
      if (progWrap) progWrap.style.display = '';
      if (takeHome > 0) {
        const expPct = Math.min((monthlyExp / takeHome) * 100, 100);
        const expPctDisplay = ((monthlyExp / takeHome) * 100).toFixed(1);
        if (progFill) {
          progFill.style.width = expPct.toFixed(2) + '%';
          progFill.className = 'db-monthly-progress-fill ' + (
            expPct <= 70  ? 'db-monthly-progress-fill--good' :
            expPct <= 90  ? 'db-monthly-progress-fill--warning' :
                            'db-monthly-progress-fill--danger'
          );
        }
        if (progPct) progPct.textContent = expPctDisplay + '% of take-home';
      }
    } else {
      if (surplusEl) {
        surplusEl.textContent = '—';
        surplusEl.className = 'db-monthly-row-value';
      }
      if (progWrap) progWrap.style.display = 'none';
    }
  }

  /* ── Cashflow ratios ────────────────────────────────────── */
  function renderCashflowRatios(income, expenses, assets) {
    const grossAnnual  = income   ? income.grossAnnual      : 0;
    const grossMonthly = income   ? income.grossAnnual / 12 : 0;
    const monthlyExp   = expenses ? expenses.totalMonthly   : 0;
    const cashSavings  = assets   ? assets.cashSavings      : null;

    // Emergency Funds
    setRatioRow(
      'emergency',
      (assets && expenses && monthlyExp > 0) ? (() => {
        const months = cashSavings / monthlyExp;
        const badge  = months > 12    ? 'Excess — Review' :
                       months >= 6    ? 'Healthy'         :
                       months >= 3    ? 'Adequate'        : 'Review Needed';
        const status = months > 12    ? 'red'   :
                       months >= 6    ? 'green' :
                       months >= 3    ? 'amber' : 'red';
        return { value: months.toFixed(1) + ' months', badge, status };
      })() : { value: '—', badge: 'Complete Assets & Expenses', status: 'na' }
    );

    // TDSR
    setRatioRow(
      'tdsr',
      (income && expenses) ? (() => {
        const loanMonthly = expenses.loanAnnual / 12;
        const tdsr        = grossMonthly > 0 ? (loanMonthly / grossMonthly) * 100 : 0;
        const isGreen     = tdsr <= 30;
        return {
          value: pct(tdsr),
          badge: isGreen ? 'Healthy' : 'Needs Review',
          status: isGreen ? 'green' : 'red',
        };
      })() : { value: '—', badge: 'Complete Income & Expenses', status: 'na' }
    );

    // LTA
    setRatioRow(
      'lta',
      (income && expenses && grossAnnual > 0) ? (() => {
        const ltaRatio = (expenses.ltaAnnual / grossAnnual) * 100;
        const isGreen  = ltaRatio >= 20;
        return {
          value: pct(ltaRatio),
          badge: isGreen ? 'Adequate' : 'Below Target',
          status: isGreen ? 'green' : 'amber',
        };
      })() : { value: '—', badge: 'Complete Income & Expenses', status: 'na' }
    );

    // Protection Coverage
    setRatioRow(
      'protection',
      (income && expenses && grossAnnual > 0) ? (() => {
        const insPct   = (expenses.insuranceAnnual / grossAnnual) * 100;
        const isGreen  = insPct >= 8 && insPct <= 15;
        return {
          value: pct(insPct),
          badge: isGreen ? 'Adequate' : 'Review',
          status: isGreen ? 'green' : 'amber',
        };
      })() : { value: '—', badge: 'Complete Income & Expenses', status: 'na' }
    );

    // Tooltip values
    if (assets && expenses && monthlyExp > 0) {
      setText('db-tt-emg-cash',   fmt(cashSavings));
      setText('db-tt-emg-exp',    fmt(monthlyExp) + '/mo');
      const months = cashSavings / monthlyExp;
      setText('db-tt-emg-result', months.toFixed(1) + ' months');
    }

    if (income && expenses) {
      const loanMonthly = expenses.loanAnnual / 12;
      setText('db-tt-tdsr-annual',  fmt(expenses.loanAnnual));
      setText('db-tt-tdsr-monthly', fmt(loanMonthly) + '/mo');
      setText('db-tt-tdsr-income',  fmt(grossMonthly) + '/mo');
      const tdsr = grossMonthly > 0 ? (loanMonthly / grossMonthly) * 100 : 0;
      setText('db-tt-tdsr-result',  pct(tdsr));
    }

    if (income && expenses && grossAnnual > 0) {
      const ltaRatio = (expenses.ltaAnnual / grossAnnual) * 100;
      setText('db-tt-lta-amt',    fmt(expenses.ltaAnnual));
      setText('db-tt-lta-income', fmt(grossAnnual));
      setText('db-tt-lta-result', pct(ltaRatio));

      const insPct = (expenses.insuranceAnnual / grossAnnual) * 100;
      setText('db-tt-prot-amt',    fmt(expenses.insuranceAnnual));
      setText('db-tt-prot-income', fmt(grossAnnual));
      setText('db-tt-prot-result', pct(insPct));
    }
  }

  function setRatioRow(id, { value, badge, status }) {
    const valEl   = el('db-ratio-val-'   + id);
    const badgeEl = el('db-ratio-badge-' + id);
    if (valEl)   valEl.textContent   = value;
    if (badgeEl) {
      badgeEl.textContent = badge;
      badgeEl.className   = 'db-ratio-row-badge db-badge--' + status;
    }
  }

  /* ═══════════════════════════════════════════════════════════
     NET WORTH PANEL FUNCTIONS
  ═══════════════════════════════════════════════════════════ */

  /* Asset category colors (matches assets.js ASSET_COLORS order) */
  const NW_ASSET_COLORS = {
    resProperty: '#0a1628',   // navy
    invProperty: '#1d4ed8',   // blue
    cpf:         '#c9a84c',   // gold
    cash:        '#0f766e',   // teal
    liquid:      '#16a34a',   // green
    locked:      '#7c3aed',   // purple
    car:         '#6b7280',   // grey
  };

  /* ── Net Worth key numbers ──────────────────────────────── */
  function renderNetWorthKeyNumbers(assets) {
    const placeholder = el('db-nw-placeholder');
    const card1       = el('db-nw-key-numbers');
    const card2       = el('db-nw-bar-card');
    const card3       = el('db-nw-donut-card');
    const card4       = el('db-nw-ratios-card');

    const hasData = assets && assets.totalAssets > 0;

    // Show/hide placeholder
    if (placeholder) placeholder.style.display = hasData ? 'none' : '';
    [card1, card2, card3, card4].forEach(c => {
      if (c) c.style.display = hasData ? '' : 'none';
    });

    if (!hasData) return;

    // Total Assets
    const assetsEl = el('db-nw-total-assets');
    if (assetsEl) {
      assetsEl.textContent = fmt(assets.totalAssets);
      assetsEl.className   = 'db-key-value';
    }

    // Total Liabilities
    const liabEl = el('db-nw-total-liab');
    if (liabEl) {
      liabEl.textContent = fmt(assets.totalLiabilities);
      liabEl.className   = 'db-key-value';
    }

    // Net Worth
    const nwEl = el('db-nw-net-worth');
    if (nwEl) {
      const nw = assets.netWorth;
      nwEl.textContent = (nw < 0 ? '−$' : '$') + Math.abs(nw).toLocaleString('en-SG', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
      nwEl.className   = 'db-key-value db-key-value--large ' + (nw >= 0 ? 'db-key-value--positive' : 'db-key-value--negative');
    }
  }

  /* ── Assets vs Liabilities horizontal bars ──────────────── */
  function renderNetWorthBars(assets) {
    if (!assets || assets.totalAssets <= 0) {
      const ph = el('db-nw-bar-placeholder');
      if (ph) ph.style.display = '';
      return;
    }
    const ph = el('db-nw-bar-placeholder');
    if (ph) ph.style.display = 'none';

    const totalA = assets.totalAssets;
    const totalL = assets.totalLiabilities;

    // Asset segments (ordered, exclude zero-value)
    const segments = [
      { key: 'resProperty', label: 'Residential Property', val: assets.resProperty,  color: NW_ASSET_COLORS.resProperty },
      { key: 'invProperty', label: 'Investment Property',  val: assets.invProperty,  color: NW_ASSET_COLORS.invProperty },
      { key: 'cpf',         label: 'CPF',                  val: assets.cpfTotal,     color: NW_ASSET_COLORS.cpf },
      { key: 'cash',        label: 'Cash Savings',         val: assets.cashSavings,  color: NW_ASSET_COLORS.cash },
      { key: 'liquid',      label: 'Liquid Assets',        val: assets.liquidAssets, color: NW_ASSET_COLORS.liquid },
      { key: 'locked',      label: 'Locked Assets',        val: assets.lockedAssets, color: NW_ASSET_COLORS.locked },
      { key: 'car',         label: 'Car',                  val: assets.carAsset,     color: NW_ASSET_COLORS.car },
    ].filter(s => s.val > 0);

    // Assets bar — segmented
    const assetsBar = el('db-nw-assets-bar');
    if (assetsBar) {
      assetsBar.innerHTML = segments.map(s => {
        const w = ((s.val / totalA) * 100).toFixed(3);
        return `<div style="width:${w}%;height:100%;background:${s.color};flex-shrink:0;" title="${s.label}"></div>`;
      }).join('');
    }
    const assetsAmt = el('db-nw-assets-amt');
    if (assetsAmt) assetsAmt.textContent = fmt(totalA);

    // Liabilities bar — proportional width relative to assets
    const liabBar = el('db-nw-liab-bar');
    if (liabBar) {
      const liabWidth = totalA > 0 ? Math.min((totalL / totalA) * 100, 100).toFixed(2) : '0';
      liabBar.style.width = liabWidth + '%';
    }
    const liabAmt = el('db-nw-liab-amt');
    if (liabAmt) liabAmt.textContent = totalL > 0 ? fmt(totalL) : '$0';

    // Tooltip for assets bar
    const assetTooltipRows = [
      ...segments.map(s => ({
        label: s.label,
        val: fmt(s.val) + ' (' + ((s.val / totalA) * 100).toFixed(1) + '%)',
      })),
      { label: 'Total Assets', val: fmt(totalA), total: true },
    ];

    // Tooltip for liabilities bar
    const liabSegments = [
      { label: 'Property Loans',  val: assets.propLoans    },
      { label: 'Car Loans',       val: assets.carLoans     },
      { label: 'Personal Debt',   val: assets.personalDebt },
      { label: 'Other Liabilities', val: assets.liabOthers },
    ].filter(s => s.val > 0).map(s => ({
      label: s.label,
      val: fmt(s.val) + (totalL > 0 ? ' (' + ((s.val / totalL) * 100).toFixed(1) + '%)' : ''),
    }));
    liabSegments.push({ label: 'Total Liabilities', val: fmt(totalL), total: true });

    bindNWBarTooltip('db-nw-assets-track', 'Assets',      assetTooltipRows);
    bindNWBarTooltip('db-nw-liab-track',   'Liabilities', liabSegments);
  }

  /* ── NW bar tooltip binding ─────────────────────────────── */
  function bindNWBarTooltip(trackId, title, components) {
    const track = el(trackId);
    const tip   = el('db-nw-bar-tooltip');
    if (!track || !tip) return;

    function buildHTML() {
      if (!components || !components.length) return '';
      let html = `<div class="db-bar-tt-title">${title}</div>`;
      const nonTotal = components.filter(c => !c.total);
      const totals   = components.filter(c => c.total);
      nonTotal.forEach(c => {
        html += `<div class="db-bar-tt-row"><span class="db-tt-label">${c.label}</span><span class="db-tt-val">${c.val}</span></div>`;
      });
      if (totals.length) {
        html += '<div class="db-bar-tt-divider"></div>';
        totals.forEach(c => {
          html += `<div class="db-bar-tt-row db-bar-tt-row--total"><span class="db-tt-label">${c.label}</span><span class="db-tt-val">${c.val}</span></div>`;
        });
      }
      return html;
    }

    function position(e) {
      const margin = 14;
      const tw = tip.offsetWidth  || 240;
      const th = tip.offsetHeight || 120;
      let x = e.clientX + margin;
      let y = e.clientY + margin;
      if (x + tw > window.innerWidth  - margin) x = e.clientX - tw - margin;
      if (y + th > window.innerHeight - margin) y = e.clientY - th - margin;
      tip.style.left = x + 'px';
      tip.style.top  = y + 'px';
    }

    const newTrack = track.cloneNode(true);
    track.parentNode.replaceChild(newTrack, track);

    newTrack.addEventListener('mouseenter', e => {
      tip.innerHTML = buildHTML();
      position(e);
      tip.style.opacity = '1';
    });
    newTrack.addEventListener('mousemove', position);
    newTrack.addEventListener('mouseleave', () => { tip.style.opacity = '0'; });
  }

  /* ── Asset Allocation Donut ─────────────────────────────── */
  let _donutChart = null;   // hold reference for destroy on re-render

  function renderAssetDonut(assets) {
    const wrap   = el('db-nw-donut-wrap');
    const ph     = el('db-nw-donut-placeholder');
    const canvas = el('db-nw-donut-canvas');
    const legend = el('db-nw-donut-legend');

    if (!assets || assets.totalAssets <= 0) {
      if (wrap)   wrap.style.display   = 'none';
      if (ph)     ph.style.display     = '';
      return;
    }

    if (wrap)   wrap.style.display   = '';
    if (ph)     ph.style.display     = 'none';

    const segments = [
      { label: 'Residential Property', val: assets.resProperty,  color: NW_ASSET_COLORS.resProperty },
      { label: 'Investment Property',  val: assets.invProperty,  color: NW_ASSET_COLORS.invProperty },
      { label: 'CPF',                  val: assets.cpfTotal,     color: NW_ASSET_COLORS.cpf         },
      { label: 'Cash Savings',         val: assets.cashSavings,  color: NW_ASSET_COLORS.cash        },
      { label: 'Liquid Assets',        val: assets.liquidAssets, color: NW_ASSET_COLORS.liquid      },
      { label: 'Locked Assets',        val: assets.lockedAssets, color: NW_ASSET_COLORS.locked      },
      { label: 'Car',                  val: assets.carAsset,     color: NW_ASSET_COLORS.car         },
    ].filter(s => s.val > 0);

    const totalA = assets.totalAssets;

    // Legend
    if (legend) {
      legend.innerHTML = segments.map(s => {
        const p = ((s.val / totalA) * 100).toFixed(1);
        return `<div class="db-nw-legend-row">` +
          `<span class="db-nw-legend-dot" style="background:${s.color}"></span>` +
          `<span class="db-nw-legend-name">${s.label}</span>` +
          `<span class="db-nw-legend-amt">${fmt(s.val)}</span>` +
          `<span class="db-nw-legend-pct">${p}%</span>` +
          `</div>`;
      }).join('');
    }

    // Chart
    if (!canvas || typeof Chart === 'undefined') return;

    if (_donutChart) {
      _donutChart.destroy();
      _donutChart = null;
    }

    _donutChart = new Chart(canvas.getContext('2d'), {
      type: 'doughnut',
      data: {
        labels: segments.map(s => s.label),
        datasets: [{
          data:            segments.map(s => s.val),
          backgroundColor: segments.map(s => s.color),
          borderWidth:     2,
          borderColor:     getComputedStyle(document.documentElement).getPropertyValue('--bg-card').trim() || '#ffffff',
          hoverOffset:     4,
        }],
      },
      options: {
        cutout: '62%',
        responsive: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: ctx => {
                const val = ctx.parsed;
                const p   = ((val / totalA) * 100).toFixed(1);
                return ` ${fmt(val)}  (${p}%)`;
              },
            },
            backgroundColor: '#0a1628',
            titleColor:      '#c9a84c',
            bodyColor:       '#ffffff',
            borderColor:     'rgba(201,168,76,0.30)',
            borderWidth:     1,
          },
        },
        animation: { duration: 400 },
      },
    });
  }

  /* ── Net Worth Ratios ───────────────────────────────────── */
  function renderNetWorthRatios(assets) {
    if (!assets) {
      ['dta', 'eff-incl', 'eff-excl', 'liquid'].forEach(id =>
        setRatioRow(id, { value: '—', badge: 'Complete Assets & Liabilities', status: 'na' })
      );
      return;
    }

    const { totalAssets, totalLiabilities, netWorth,
            investedAssets, investedAssetsExCPF, liquidTotal,
            cashSavings, liquidAssets, invProperty, cpfTotal,
            lockedAssets, cpfisOA, cpfisSA } = assets;

    // Debt to Assets
    if (totalAssets <= 0) {
      setRatioRow('dta', { value: '—', badge: 'Enter assets', status: 'na' });
    } else {
      const dta = (totalLiabilities / totalAssets) * 100;
      const status = dta < 25 ? 'green' : dta < 50 ? 'amber' : 'red';
      const badge  = dta < 25 ? 'Healthy' : dta < 50 ? 'Adequate' : 'Needs Review';
      setRatioRow('dta', { value: pct(dta), badge, status });
      setText('db-tt-dta-liab',   fmt(totalLiabilities));
      setText('db-tt-dta-assets', fmt(totalAssets));
      setText('db-tt-dta-result', pct(dta));
    }

    // Efficiency incl. CPF & excl. CPF + Liquid — need positive net worth
    if (netWorth <= 0) {
      ['eff-incl', 'eff-excl', 'liquid'].forEach(id =>
        setRatioRow(id, { value: '—', badge: 'Net worth must be positive', status: 'na' })
      );
    } else {
      // Efficiency incl. CPF
      const effI = (investedAssets / netWorth) * 100;
      setRatioRow('eff-incl', {
        value: pct(effI),
        badge:   effI >= 50 ? 'Adequate' : 'Below Target',
        status:  effI >= 50 ? 'green' : 'amber',
      });
      setText('db-tt-effi-invprop',  fmt(invProperty));
      setText('db-tt-effi-cpf',      fmt(cpfTotal));
      setText('db-tt-effi-liquid',   fmt(liquidAssets));
      setText('db-tt-effi-locked',   fmt(lockedAssets));
      setText('db-tt-effi-invested', fmt(investedAssets));
      setText('db-tt-effi-nw',       fmt(netWorth));
      setText('db-tt-effi-result',   pct(effI));

      // Efficiency excl. CPF
      const effE = (investedAssetsExCPF / netWorth) * 100;
      setRatioRow('eff-excl', {
        value: pct(effE),
        badge:  effE >= 50 ? 'Adequate' : 'Below Target',
        status: effE >= 50 ? 'green' : 'amber',
      });
      setText('db-tt-effe-invprop',  fmt(invProperty));
      setText('db-tt-effe-liquid',   fmt(liquidAssets));
      setText('db-tt-effe-locked',   fmt(lockedAssets));
      setText('db-tt-effe-cpfis',    fmt(cpfisOA + cpfisSA));
      setText('db-tt-effe-invested', fmt(investedAssetsExCPF));
      setText('db-tt-effe-nw',       fmt(netWorth));
      setText('db-tt-effe-result',   pct(effE));

      // Liquid Assets Ratio
      const liq = (liquidTotal / netWorth) * 100;
      const liqStatus = liq >= 15 ? 'green' : 'amber';
      setRatioRow('liquid', {
        value: pct(liq),
        badge: liq >= 15 ? 'Adequate' : 'Below Target',
        status: liqStatus,
      });
      setText('db-tt-liq-cash',   fmt(cashSavings));
      setText('db-tt-liq-liquid', fmt(liquidAssets));
      setText('db-tt-liq-total',  fmt(liquidTotal));
      setText('db-tt-liq-nw',     fmt(netWorth));
      setText('db-tt-liq-result', pct(liq));
    }
  }

  /* ── Ratio tooltip interactions ─────────────────────────── */
  function initRatioTooltips() {
    ['emergency', 'tdsr', 'lta', 'protection', 'dta', 'eff-incl', 'eff-excl', 'liquid'].forEach(id => {
      const row    = el('db-ratio-row-' + id);
      const tt     = el('db-tt-' + id);
      if (!row || !tt) return;

      let mobileOpen = false;

      function showTT() {
        const rect = row.getBoundingClientRect();
        const ttH  = 140;
        const above = rect.top > ttH + 20;
        tt.classList.remove('db-ratio-tooltip--below');
        if (!above) tt.classList.add('db-ratio-tooltip--below');
        tt.classList.add('db-ratio-tooltip--visible');
      }

      function hideTT() {
        tt.classList.remove('db-ratio-tooltip--visible');
      }

      row.addEventListener('mouseenter', showTT);
      row.addEventListener('mouseleave', hideTT);

      row.addEventListener('click', () => {
        mobileOpen = !mobileOpen;
        if (mobileOpen) showTT(); else hideTT();
      });

      document.addEventListener('click', e => {
        if (mobileOpen && !row.contains(e.target)) {
          mobileOpen = false;
          hideTT();
        }
      });
    });
  }

  /* ── Main init ──────────────────────────────────────────── */
  function init() {
    // Read all data fresh from localStorage
    const clientRaw   = loadJSON(KEY_CLIENT);
    const incomeRaw   = loadJSON(KEY_INCOME);
    const expensesRaw = loadJSON(KEY_EXPENSES);
    const assetsRaw   = loadJSON(KEY_ASSETS);

    // Derive computed values
    const income   = deriveIncome(incomeRaw);
    const expenses = deriveExpenses(expensesRaw);
    const assets   = deriveAssets(assetsRaw);

    // Render all sections
    renderClientBar(clientRaw);
    renderKeyNumbers(income, expenses);
    renderBarChart(income, expenses);
    renderMonthlyComparison(income, expenses);
    renderCashflowRatios(income, expenses, assets);

    // Net Worth panel
    renderNetWorthKeyNumbers(assets);
    renderNetWorthBars(assets);
    renderAssetDonut(assets);
    renderNetWorthRatios(assets);

    // Health bar — after all ratios are computed
    const ratioStatuses = computeRatioStatuses(income, expenses, assets);
    renderHealthBar(ratioStatuses);

    // Wire up tooltips
    initRatioTooltips();
  }

  init();
})();
