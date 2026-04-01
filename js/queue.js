/**
 * SiteInspect Pro — Offline Sync Queue
 * Queues API operations when offline and syncs when back online.
 */

const Queue = (() => {

  let _items = [];
  let _syncing = false;

  async function load() {
    _items = await DB.getAll('queue');
    updateUI();
  }

  async function add(type, payload) {
    const item = {
      id:        DB.uid(),
      type,
      payload,
      status:    'pending',
      createdAt: new Date().toISOString(),
      attempts:  0,
    };
    await DB.put('queue', item);
    _items.push(item);
    updateUI();
  }

  async function sync() {
    if (_syncing || !navigator.onLine) return;
    const pending = _items.filter(i => i.status === 'pending');
    if (!pending.length) return;

    _syncing = true;
    updateUI();

    for (const item of pending) {
      try {
        await dispatchItem(item);
        item.status = 'done';
        await DB.put('queue', item);
      } catch (e) {
        item.attempts++;
        item.lastError = e.message;
        if (item.attempts >= 5) item.status = 'failed';
        await DB.put('queue', item);
      }
    }

    // Remove done items
    const done = _items.filter(i => i.status === 'done');
    for (const d of done) await DB.remove('queue', d.id);
    _items = await DB.getAll('queue');

    _syncing = false;
    updateUI();

    const remaining = _items.filter(i => i.status === 'pending').length;
    if (remaining === 0) {
      App.toast('All items synced!', 'success');
    } else {
      App.toast(`Synced. ${remaining} item(s) still pending.`, 'warning');
    }
  }

  async function dispatchItem(item) {
    switch (item.type) {
      case 'saveInspection':  return API.saveInspection(item.payload);
      case 'deleteInspection':return API.deleteInspection(item.payload.id);
      case 'saveProject':     return API.saveProject(item.payload);
      case 'deleteProject':   return API.deleteProject(item.payload.id);
      case 'saveUser':        return API.saveUser(item.payload);
      case 'deleteUser':      return API.deleteUser(item.payload.id);
      case 'sendEmail':       return API.sendEmail(item.payload.to, item.payload.subject, item.payload.body, item.payload.pdfBase64, item.payload.filename);
      default: throw new Error(`Unknown queue type: ${item.type}`);
    }
  }

  async function remove(id) {
    if (!confirm('Remove this queued item?')) return;
    await DB.remove('queue', id);
    _items = _items.filter(i => i.id !== id);
    updateUI();
  }

  async function retry(id) {
    const item = _items.find(i => i.id === id);
    if (!item) return;
    item.status   = 'pending';
    item.attempts = 0;
    await DB.put('queue', item);
    updateUI();
    sync();
  }

  function updateUI() {
    const pending = _items.filter(i => i.status === 'pending').length;

    // Nav badge
    const badge = document.getElementById('sidebar-queue-badge');
    if (badge) {
      badge.textContent = pending;
      badge.classList.toggle('d-none', pending === 0);
    }

    // Top sync indicator
    const syncEl = document.getElementById('sync-indicator');
    const countEl = document.getElementById('queue-count');
    if (syncEl && countEl) {
      countEl.textContent = pending;
      syncEl.classList.toggle('d-none', pending === 0);
      if (_syncing) syncEl.querySelector('i').classList.add('spin');
      else syncEl.querySelector('i').classList.remove('spin');
    }

    // Queue page
    renderQueuePage();
  }

  function renderQueuePage() {
    const container = document.getElementById('queue-list');
    if (!container) return;

    if (!_items.length) {
      container.innerHTML = `<div class="empty-state"><i class="bi bi-check2-all"></i><p>Queue is empty — all synced!</p></div>`;
      return;
    }

    container.innerHTML = _items.map(item => `
      <div class="queue-item">
        <div class="flex-grow-1">
          <div class="fw-semibold small">${item.type}</div>
          <div class="text-muted" style="font-size:.75rem">${new Date(item.createdAt).toLocaleString()} · Attempts: ${item.attempts}</div>
          ${item.lastError ? `<div class="text-danger" style="font-size:.72rem">Error: ${item.lastError}</div>` : ''}
        </div>
        <div class="d-flex align-items-center gap-2">
          <span class="badge ${item.status === 'pending' ? 'bg-warning text-dark' : item.status === 'failed' ? 'bg-danger' : 'bg-success'}">${item.status}</span>
          ${item.status === 'failed' ? `<button class="btn btn-xs btn-outline-primary" style="font-size:.75rem;padding:.2rem .5rem" onclick="Queue.retry('${item.id}')"><i class="bi bi-arrow-repeat"></i> Retry</button>` : ''}
          <button class="btn btn-xs btn-outline-danger" style="font-size:.75rem;padding:.2rem .5rem" onclick="Queue.remove('${item.id}')"><i class="bi bi-trash"></i></button>
        </div>
      </div>
    `).join('');
  }

  function count() { return _items.filter(i => i.status === 'pending').length; }

  // Auto-sync when coming back online
  window.addEventListener('online',  () => { App.updateOnlineStatus(); sync(); });
  window.addEventListener('offline', () => { App.updateOnlineStatus(); });

  return { load, add, sync, remove, retry, count, updateUI };
})();
