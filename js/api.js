/**
 * SiteInspect Pro — API Layer
 * ────────────────────────────
 * All communication with the Google Apps Script backend.
 * Automatically queues requests when offline.
 */

const API = (() => {

  async function request(action, data = {}, method = 'POST') {
    const url = Config.getApiUrl();
    if (!url) throw new Error('API URL not configured. Go to Settings and paste your Apps Script URL.');

    const payload = { action, ...data };

    let res;
    try {
      res = await fetch(url, {
        method: 'POST',
        // Apps Script requires text/plain to avoid CORS preflight
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(25000),
      });
    } catch (fetchErr) {
      throw new Error(`Network error (${action}): ${fetchErr.message}`);
    }

    if (!res.ok) throw new Error(`HTTP ${res.status} on action "${action}"`);

    let json;
    try {
      json = await res.json();
    } catch (parseErr) {
      const text = await res.text().catch(() => '');
      throw new Error(`Bad JSON from server (${action}): ${text.slice(0, 120)}`);
    }

    if (!json.success) throw new Error(json.error || `Backend error on action "${action}"`);
    return json.data;
  }

  // ── AUTH ──────────────────────────────────────────────────────────────────
  async function login(username, password) {
    return request('login', { username, password });
  }

  // ── INSPECTIONS ───────────────────────────────────────────────────────────
  async function getInspections() {
    return request('getInspections');
  }
  async function saveInspection(inspection) {
    return request('saveInspection', { inspection });
  }
  async function deleteInspection(id) {
    return request('deleteInspection', { id });
  }

  // ── PROJECTS ──────────────────────────────────────────────────────────────
  async function getProjects() {
    return request('getProjects');
  }
  async function saveProject(project) {
    return request('saveProject', { project });
  }
  async function deleteProject(id) {
    return request('deleteProject', { id });
  }

  // ── USERS ─────────────────────────────────────────────────────────────────
  async function getUsers() {
    return request('getUsers');
  }
  async function saveUser(user) {
    return request('saveUser', { user });
  }
  async function deleteUser(id) {
    return request('deleteUser', { id });
  }

  // ── MEDIA UPLOAD ──────────────────────────────────────────────────────────
  async function uploadMedia(inspectionId, base64Data, filename, mimeType) {
    return request('uploadMedia', { inspectionId, base64Data, filename, mimeType });
  }

  // ── EMAIL ─────────────────────────────────────────────────────────────────
  async function sendEmail(to, subject, body, pdfBase64, filename) {
    return request('sendEmail', { to, subject, body, pdfBase64, filename });
  }

  // ── SYNC (batch) ──────────────────────────────────────────────────────────
  async function sync(queueItems) {
    return request('sync', { items: queueItems });
  }

  return { login, getInspections, saveInspection, deleteInspection, getProjects, saveProject, deleteProject, getUsers, saveUser, deleteUser, uploadMedia, sendEmail, sync };
})();