/* ═══════════════════════════════════════════════════════════
   Atlas Financial Advisory — Core App Logic
   js/app.js
   Handles: tab routing, page injection, theme toggle, client
            profile localStorage, settings form initialisation
═══════════════════════════════════════════════════════════ */

/* ─── Constants ─── */
const STORAGE_CLIENT = 'atlas-client-profile';
const STORAGE_THEME  = 'atlas-theme';

const TAB_PAGES = {
  dashboard : 'pages/dashboard.html',
  income    : 'pages/income.html',
  expenses  : 'pages/expenses.html',
  assets    : 'pages/assets.html',
  cpf       : 'pages/cpf.html',
  settings  : 'pages/settings.html',
};

const TAB_MODULES = {
  dashboard : 'js/dashboard.js',
  income    : 'js/income.js',
  expenses  : 'js/expenses.js',
  assets    : 'js/assets.js',
  cpf       : 'js/cpf.js',
  // settings has no separate module — logic lives here
};

const SETTINGS_FIELDS = {
  fullName    : 'f-name',
  age         : 'f-age',
  dob         : 'f-dob',
  gender      : 'f-gender',
  nationality : 'f-nationality',
  meetingDate : 'f-meeting',
  notes       : 'f-notes',
};

/* ─── Shortcuts ─── */
const el  = id  => document.getElementById(id);
const qs  = sel => document.querySelector(sel);
const qsa = sel => document.querySelectorAll(sel);

/* ═══════════════════════════════════════════════════════════
   COMMA INPUT UTILITY
   Formats number inputs with commas as the user types.
   Usage: attach via applyCommaFormatting(inputEl)
   Raw numeric value (no commas) available via getRawValue(inputEl)
═══════════════════════════════════════════════════════════ */
window.applyCommaFormatting = function applyCommaFormatting(input) {
  input.addEventListener('input', function () {
    const selStart = this.selectionStart;
    const prevLen  = this.value.length;
    const raw = this.value.replace(/[^0-9.]/g, '');
    if (!raw) { this.value = ''; return; }
    // Allow at most one decimal point
    const parts = raw.split('.');
    let formatted = Number(parts[0]).toLocaleString('en-SG');
    if (parts.length > 1) formatted += '.' + parts[1];
    this.value = formatted;
    const newLen = this.value.length;
    const pos = Math.max(0, selStart + (newLen - prevLen));
    try { this.setSelectionRange(pos, pos); } catch (_) {}
  });
};

window.formatCommaValue = function formatCommaValue(n) {
  if (n === '' || n === null || n === undefined) return '';
  const num = parseFloat(String(n).replace(/,/g, ''));
  if (isNaN(num)) return '';
  return num.toLocaleString('en-SG');
};

/* ═══════════════════════════════════════════════════════════
   THEME
═══════════════════════════════════════════════════════════ */
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const btn = el('theme-toggle');
  btn.textContent = theme === 'dark' ? '☀️' : '🌙';
  btn.setAttribute('aria-label',
    theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
  localStorage.setItem(STORAGE_THEME, theme);
}

el('theme-toggle').addEventListener('click', () => {
  const current = document.documentElement.getAttribute('data-theme');
  applyTheme(current === 'dark' ? 'light' : 'dark');
});

// Apply saved or default theme immediately (before first render)
applyTheme(localStorage.getItem(STORAGE_THEME) || 'light');

/* ═══════════════════════════════════════════════════════════
   HEADER DATE
═══════════════════════════════════════════════════════════ */
(function setHeaderDate() {
  const now  = new Date();
  const opts = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' };
  el('header-date').textContent = now.toLocaleDateString('en-SG', opts);
})();

/* ═══════════════════════════════════════════════════════════
   CLIENT NAME — HEADER
═══════════════════════════════════════════════════════════ */
function updateHeaderClient(name, age) {
  let display = '—';
  if (name && age) display = `${name}, ${age}`;
  else if (name)   display = name;
  el('header-client-name').textContent = display;
}

// Restore client name from localStorage on initial load
(function restoreClientName() {
  const raw = localStorage.getItem(STORAGE_CLIENT);
  if (!raw) return;
  try {
    const data = JSON.parse(raw);
    updateHeaderClient(data.fullName, data.age);
  } catch { /* malformed data — ignore */ }
})();

/* ═══════════════════════════════════════════════════════════
   TAB ROUTING — fetch & inject page HTML
═══════════════════════════════════════════════════════════ */
let activeModuleScript = null; // reference to currently loaded tab <script>

async function loadTab(tabKey) {
  const contentEl = el('content');
  const pageUrl   = TAB_PAGES[tabKey];
  if (!pageUrl) return;

  // Show loading state
  contentEl.innerHTML = '<div class="content-loading">Loading…</div>';

  try {
    const res  = await fetch(pageUrl);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const html = await res.text();

    contentEl.innerHTML = html;

    // Trigger fade-in animation
    contentEl.classList.remove('content-animate');
    void contentEl.offsetWidth; // force reflow
    contentEl.classList.add('content-animate');

    // Settings page: initialise form after injection
    if (tabKey === 'settings') initSettingsForm();

    // Remove previous tab module script (if any)
    if (activeModuleScript) {
      activeModuleScript.remove();
      activeModuleScript = null;
    }

    // Load this tab's module script (if defined)
    const moduleSrc = TAB_MODULES[tabKey];
    if (moduleSrc) {
      const script = document.createElement('script');
      script.src   = moduleSrc;
      document.body.appendChild(script);
      activeModuleScript = script;
    }

  } catch (err) {
    console.error(`[Atlas] Failed to load tab "${tabKey}":`, err);
    contentEl.innerHTML = `
      <div class="content-error">
        <strong>Could not load this page.</strong><br />
        Atlas requires a local web server to fetch page modules.<br />
        Try: <code>npx serve .</code> or the VS Code <em>Live Server</em> extension,
        then open <code>http://localhost:PORT</code> in your browser.
      </div>`;
  }
}

/* ─── Nav tab click handlers ─── */
const navTabs = qsa('.nav-tab');

function activateTab(tabKey) {
  navTabs.forEach(t => {
    const isActive = t.dataset.tab === tabKey;
    t.classList.toggle('active', isActive);
    t.setAttribute('aria-selected', String(isActive));
  });
  loadTab(tabKey);
}

navTabs.forEach(tab => {
  tab.addEventListener('click', () => activateTab(tab.dataset.tab));
});

/* ─── Default tab on first load ─── */
activateTab('dashboard');

/* ═══════════════════════════════════════════════════════════
   SETTINGS FORM — initialised after pages/settings.html loads
═══════════════════════════════════════════════════════════ */
function todayISO() {
  const d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
}

function initSettingsForm() {
  // Default meeting date to today
  const meetingEl = el('f-meeting');
  if (meetingEl) meetingEl.value = todayISO();

  // Restore previously saved values
  const raw = localStorage.getItem(STORAGE_CLIENT);
  if (raw) {
    try {
      const data = JSON.parse(raw);
      Object.entries(SETTINGS_FIELDS).forEach(([key, id]) => {
        const field = el(id);
        if (field && data[key] !== undefined && data[key] !== '') {
          field.value = data[key];
        }
      });
    } catch { /* malformed — ignore */ }
  }

  // Auto-calculate age from DOB
  function calcAge(dobValue) {
    if (!dobValue) return '';
    const today = new Date();
    const dob = new Date(dobValue);
    let age = today.getFullYear() - dob.getFullYear();
    const m = today.getMonth() - dob.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
    return age >= 0 ? age : '';
  }

  const dobEl = el('f-dob');
  const ageEl = el('f-age');
  if (dobEl && ageEl) {
    dobEl.addEventListener('change', () => {
      ageEl.value = calcAge(dobEl.value);
    });
    // Recalculate on load if DOB already set
    if (dobEl.value) ageEl.value = calcAge(dobEl.value);
  }

  // Submit handler
  const form = el('client-form');
  if (!form) return;

  form.addEventListener('submit', function handleSave(e) {
    e.preventDefault();

    const data = {};
    Object.entries(SETTINGS_FIELDS).forEach(([key, id]) => {
      const field = el(id);
      data[key] = field ? field.value.trim() : '';
    });

    localStorage.setItem(STORAGE_CLIENT, JSON.stringify(data));
    updateHeaderClient(data.fullName, data.age);

    // Show inline confirmation
    const msg = el('save-confirm');
    if (msg) {
      msg.classList.add('visible');
      setTimeout(() => msg.classList.remove('visible'), 2000);
    }
  });
}


