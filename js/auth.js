/**
 * SiteInspect Pro — Authentication
 * ──────────────────────────────────
 * Role-based: admin | supervisor | inspector
 * Caches credentials for offline login.
 */

const Auth = (() => {

  let _session = null;

  function getSession() {
    if (_session) return _session;
    const raw = localStorage.getItem(Config.KEYS.SESSION);
    _session = raw ? JSON.parse(raw) : null;
    return _session;
  }

  function setSession(data) {
    _session = data;
    localStorage.setItem(Config.KEYS.SESSION, JSON.stringify(data));
  }

  function clearSession() {
    _session = null;
    localStorage.removeItem(Config.KEYS.SESSION);
  }

  async function login() {
    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value;

    if (!username || !password) {
      showError('Please enter username and password.');
      return;
    }

    setLoginLoading(true);

    try {
      let userData;

      if (navigator.onLine) {
        userData = await API.login(username, password);
        // Cache user data for offline login
        const cached = { username, passwordHash: btoa(password), ...userData };
        setSession(cached);
        // Also cache in users store for offline role checks
        await DB.put('users', { ...userData, cachedPasswordHash: btoa(password) });
      } else {
        // Offline: check cached credentials
        const cached = localStorage.getItem(Config.KEYS.SESSION);
        if (!cached) throw new Error('No cached session. Connect to internet first.');
        const cachedData = JSON.parse(cached);
        if (cachedData.username !== username || cachedData.passwordHash !== btoa(password)) {
          throw new Error('Incorrect credentials (offline mode).');
        }
        userData = cachedData;
        App.toast('Offline mode — using cached session', 'warning');
      }

      setSession(userData);
      App.boot();

    } catch (err) {
      showError(err.message || 'Login failed.');
    } finally {
      setLoginLoading(false);
    }
  }

  function logout() {
    clearSession();
    App.showLogin();
  }

  function isLoggedIn() {
    return !!getSession();
  }

  function currentUser() {
    return getSession();
  }

  function role() {
    const s = getSession();
    return s ? s.role : null;
  }

  function isAdmin() { return role() === 'admin'; }
  function isSupervisor() { return role() === 'admin' || role() === 'supervisor'; }

  function requireRole(minRole) {
    const r = role();
    const levels = { admin: 3, supervisor: 2, inspector: 1 };
    return (levels[r] || 0) >= (levels[minRole] || 0);
  }

  // Apply role-based UI visibility
  function applyRoleUI() {
    const r = role();
    document.querySelectorAll('.admin-only').forEach(el => {
      el.classList.toggle('d-none', r !== 'admin');
    });
    document.querySelectorAll('.supervisor-only').forEach(el => {
      el.classList.toggle('d-none', !isSupervisor());
    });
  }

  function showError(msg) {
    const el = document.getElementById('login-error');
    el.textContent = msg;
    el.classList.remove('d-none');
  }

  function setLoginLoading(loading) {
    const btn   = document.getElementById('login-btn');
    const text  = btn.querySelector('.btn-text');
    const spin  = btn.querySelector('.btn-loading');
    btn.disabled = loading;
    text.classList.toggle('d-none',  loading);
    spin.classList.toggle('d-none', !loading);
  }

  return { login, logout, isLoggedIn, currentUser, role, isAdmin, isSupervisor, requireRole, applyRoleUI, getSession };
})();
