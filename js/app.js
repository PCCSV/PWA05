/**
 * SiteInspect Pro — Main App Controller
 */

const App = (() => {

  let _currentPage = 'dashboard';
  let _settingsModal = null;

  // ── Boot Sequence ─────────────────────────────────────────────────────────
  async function init() {
    // Show splash, then proceed
    await new Promise(r => setTimeout(r, 2000));

    if (Auth.isLoggedIn()) {
      boot();
    } else {
      showLogin();
    }
  }

  async function boot() {
    const user = Auth.currentUser();
    if (!user) { showLogin(); return; }

    // Update nav
    document.getElementById('nav-username').textContent = user.name || user.username;
    document.getElementById('nav-role').textContent     = capitalize(user.role || 'inspector');

    // Apply role-based UI
    Auth.applyRoleUI();

    // Show app shell
    hideSplash();
    document.getElementById('login-screen').classList.add('d-none');
    document.getElementById('app-shell').classList.remove('d-none');

    // Pre-fill inspector name
    document.getElementById('insp-inspector').value = user.name || user.username;

    // Set default datetime
    document.getElementById('insp-datetime').value = new Date().toISOString().slice(0, 16);

    // Load data — Projects.load() internally awaits remote refresh,
    // so dropdowns are always populated before Inspections tries to use them.
    await DB.open();
    await Queue.load();
    await Projects.load();         // fetches remote + populates all dropdowns
    await Inspections.load();      // now safe to reference project names
    if (Auth.isAdmin()) await Users.load();

    updateOnlineStatus();
    navigate('dashboard');

    // Auto-sync every 2 min
    setInterval(() => Queue.sync(), 120_000);
  }

  // ── Navigation ────────────────────────────────────────────────────────────
  function navigate(page) {
    _currentPage = page;

    // Reset wizard if starting new
    if (page === 'new-inspection') {
      const id = document.getElementById('insp-id').value;
      if (!id) {
        document.getElementById('wizard-title').innerHTML = '<i class="bi bi-plus-circle me-2"></i>New Inspection';
        Wizard.reset();
        Checklist.setItems([]);
        Media.init();
        Signature.clearAll();
        document.getElementById('insp-id').value     = '';
        document.getElementById('insp-project').value = '';
        document.getElementById('insp-type').value    = '';
        document.getElementById('insp-location').value = '';
        document.getElementById('insp-inspector').value = Auth.currentUser()?.name || '';
        document.getElementById('insp-datetime').value  = new Date().toISOString().slice(0, 16);
        document.getElementById('insp-status').value    = 'draft';
        document.getElementById('insp-notes').value     = '';
        document.getElementById('insp-lat').value = '';
        document.getElementById('insp-lng').value = '';
        document.getElementById('gps-status').textContent = 'Not captured';
        document.getElementById('sig-inspector-name').value = '';
        document.getElementById('sig-client-name').value    = '';
      }
    }

    // Hide all pages
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    const pageEl = document.getElementById(`page-${page}`);
    if (pageEl) pageEl.classList.add('active');

    // Update nav active states
    document.querySelectorAll('.nav-item, .bottom-nav-item').forEach(a => {
      a.classList.toggle('active', a.dataset.page === page);
    });

    // Page-specific refresh
    if (page === 'inspections')    { Inspections.renderList(); Inspections.populateReportDropdown(); }
    if (page === 'projects')       { Projects.render(); }
    if (page === 'users')          { Users.render(); }
    if (page === 'queue')          { Queue.updateUI(); }
    if (page === 'reports')        { Inspections.populateReportDropdown(); }
    if (page === 'dashboard')      { Inspections.updateDashboard(); Projects.populateDropdowns(); }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ── Settings ──────────────────────────────────────────────────────────────
  function showSettings() {
    if (!_settingsModal) _settingsModal = new bootstrap.Modal(document.getElementById('settings-modal'));
    const settings = Config.getSettings();
    document.getElementById('setting-api-url').value = Config.getApiUrl();
    document.getElementById('setting-company').value = settings.company || '';
    document.getElementById('setting-logo').value    = settings.logo    || '';
    document.getElementById('setting-email').value   = settings.email   || '';
    _settingsModal.show();
  }

  function saveSettings() {
    const url     = document.getElementById('setting-api-url').value.trim();
    const company = document.getElementById('setting-company').value.trim();
    const logo    = document.getElementById('setting-logo').value.trim();
    const email   = document.getElementById('setting-email').value.trim();

    if (url) Config.setApiUrl(url);
    Config.saveSettings({ company, logo, email });

    _settingsModal?.hide();
    toast('Settings saved!', 'success');
  }

  // ── Online Status ─────────────────────────────────────────────────────────
  function updateOnlineStatus() {
    const offlineBadge = document.getElementById('offline-badge');
    const isOnline = navigator.onLine;
    offlineBadge?.classList.toggle('d-none', isOnline);
    document.getElementById('offline-notice')?.classList.toggle('d-none', isOnline);
  }

  // ── Sync ──────────────────────────────────────────────────────────────────
  async function syncNow() {
    if (!navigator.onLine) { toast('No internet connection.', 'warning'); return; }
    toast('Syncing...', 'info');
    await Projects.refresh();
    await Inspections.refresh();
    if (Auth.isAdmin()) await Users.refresh();
    await Queue.sync();
  }

  // ── Export data ───────────────────────────────────────────────────────────
  async function exportData() {
    const data = {
      inspections: await DB.getAll('inspections'),
      projects:    await DB.getAll('projects'),
      users:       await DB.getAll('users'),
      queue:       await DB.getAll('queue'),
      exported:    new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url;
    a.download = `siteinspect_export_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast('Data exported!', 'success');
  }

  // ── Login / Logout ────────────────────────────────────────────────────────
  function showLogin() {
    hideSplash();
    document.getElementById('login-screen').classList.remove('d-none');
    document.getElementById('app-shell').classList.add('d-none');
  }

  // ── Splash ────────────────────────────────────────────────────────────────
  function hideSplash() {
    const splash = document.getElementById('splash-screen');
    splash.classList.add('hidden');
    setTimeout(() => splash.remove(), 600);
  }

  // ── Toast ─────────────────────────────────────────────────────────────────
  function toast(message, type = 'info') {
    const colors = { success: 'bg-success', danger: 'bg-danger', warning: 'bg-warning text-dark', info: 'bg-primary' };
    const id   = 'toast_' + Date.now();
    const html = `
      <div id="${id}" class="toast align-items-center text-white ${colors[type] || 'bg-secondary'} border-0" role="alert" aria-live="assertive" aria-atomic="true">
        <div class="d-flex">
          <div class="toast-body fw-semibold" style="font-size:.85rem">${message}</div>
          <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>
        </div>
      </div>`;
    document.getElementById('toast-container').insertAdjacentHTML('beforeend', html);
    const toastEl = document.getElementById(id);
    const bsToast = new bootstrap.Toast(toastEl, { delay: 3500 });
    bsToast.show();
    toastEl.addEventListener('hidden.bs.toast', () => toastEl.remove());
  }

  // ── Cache ─────────────────────────────────────────────────────────────────
  const Cache = {
    async clearAll() {
      if (!confirm('Clear all cached data? You will need to re-sync.')) return;
      await DB.clearAll();
      ['si_inspections','si_projects','si_users'].forEach(k => localStorage.removeItem(k));
      toast('Cache cleared.', 'info');
    }
  };

  function capitalize(s) {
    return (s || '').replace(/\b\w/g, c => c.toUpperCase());
  }

  // ── Enter key login support ───────────────────────────────────────────────
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !document.getElementById('login-screen').classList.contains('d-none')) {
      Auth.login();
    }
  });

  // Register service worker
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }

  // Init
  window.addEventListener('DOMContentLoaded', init);

  return { init, boot, navigate, showLogin, showSettings, saveSettings, syncNow, toast, exportData, updateOnlineStatus };
})();

// Expose Cache to global scope for settings modal button
const Cache = { clearAll: () => App.exportData() && console.log('clear') };
// Re-expose correctly
window.Cache = {
  clearAll: async () => {
    if (!confirm('Clear all cached data?')) return;
    await DB.clearAll();
    ['si_inspections','si_projects','si_users'].forEach(k => localStorage.removeItem(k));
    App.toast('Cache cleared.', 'info');
  }
};