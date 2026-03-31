/**
 * SiteInspect Pro — Inspections
 * CRUD, filtering, wizard population
 */

const Inspections = (() => {

  let _all = [];
  let _filters = { project: '', status: '', location: '', search: '' };

  // ── Load ──────────────────────────────────────────────────────────────────
  async function load() {
    _all = await DB.getAll('inspections');
    renderList();
    updateDashboard();
    populateReportDropdown();
  }

  async function refresh() {
    if (!navigator.onLine) { App.toast('Offline — showing cached data', 'info'); return; }
    try {
      const remote = await API.getInspections();
      // Merge: remote wins for synced items; keep local drafts
      const localDrafts = _all.filter(i => i.syncStatus === 'pending');
      for (const r of remote) {
        await DB.put('inspections', { ...r, syncStatus: 'synced' });
      }
      for (const d of localDrafts) {
        await DB.put('inspections', d);
      }
      _all = await DB.getAll('inspections');
      // Cache for offline
      localStorage.setItem(Config.KEYS.INSPECTIONS, JSON.stringify(_all));
      renderList();
      updateDashboard();
    } catch (e) {
      App.toast('Sync failed: ' + e.message, 'danger');
    }
  }

  // ── Collect form data ─────────────────────────────────────────────────────
  function collectFromForm() {
    return {
      id:             document.getElementById('insp-id').value || DB.uid(),
      projectId:      document.getElementById('insp-project').value,
      type:           document.getElementById('insp-type').value,
      location:       document.getElementById('insp-location').value,
      inspector:      document.getElementById('insp-inspector').value,
      datetime:       document.getElementById('insp-datetime').value,
      status:         document.getElementById('insp-status').value,
      notes:          document.getElementById('insp-notes').value,
      lat:            document.getElementById('insp-lat').value,
      lng:            document.getElementById('insp-lng').value,
      checklist:      Checklist.getItems(),
      media:          Media.getItems(),
      sigInspector:   Signature.getBase64('inspector'),
      sigClient:      Signature.getBase64('client'),
      sigInspectorName: document.getElementById('sig-inspector-name').value,
      sigClientName:    document.getElementById('sig-client-name').value,
      createdBy:      Auth.currentUser()?.username,
      createdAt:      new Date().toISOString(),
      syncStatus:     'pending',
    };
  }

  // ── Save Draft ────────────────────────────────────────────────────────────
  async function saveDraft() {
    const insp = collectFromForm();
    insp.status = 'draft';
    await DB.put('inspections', insp);
    _all = await DB.getAll('inspections');
    localStorage.setItem(Config.KEYS.INSPECTIONS, JSON.stringify(_all));
    Queue.add('saveInspection', insp);
    renderList();
    updateDashboard();
    App.toast('Draft saved!', 'success');
    App.navigate('inspections');
    Wizard.reset();
  }

  // ── Submit ────────────────────────────────────────────────────────────────
  async function submit() {
    const insp = collectFromForm();
    insp.status = 'submitted';
    await DB.put('inspections', insp);
    _all = await DB.getAll('inspections');
    localStorage.setItem(Config.KEYS.INSPECTIONS, JSON.stringify(_all));

    if (navigator.onLine) {
      try {
        await API.saveInspection(insp);
        insp.syncStatus = 'synced';
        await DB.put('inspections', insp);
        App.toast('Inspection submitted!', 'success');
      } catch (e) {
        Queue.add('saveInspection', insp);
        App.toast('Saved offline — will sync when online.', 'warning');
      }
    } else {
      Queue.add('saveInspection', insp);
      App.toast('Saved offline — will sync when online.', 'warning');
    }

    renderList();
    updateDashboard();
    App.navigate('inspections');
    Wizard.reset();
  }

  // ── Edit ──────────────────────────────────────────────────────────────────
  async function edit(id) {
    const insp = await DB.get('inspections', id) || _all.find(i => i.id === id);
    if (!insp) return;

    document.getElementById('wizard-title').innerHTML = '<i class="bi bi-pencil me-2"></i>Edit Inspection';
    document.getElementById('insp-id').value          = insp.id;
    document.getElementById('insp-project').value     = insp.projectId;
    document.getElementById('insp-type').value        = insp.type;
    document.getElementById('insp-location').value    = insp.location || '';
    document.getElementById('insp-inspector').value   = insp.inspector || '';
    document.getElementById('insp-datetime').value    = insp.datetime || '';
    document.getElementById('insp-status').value      = insp.status || 'draft';
    document.getElementById('insp-notes').value       = insp.notes || '';
    document.getElementById('insp-lat').value         = insp.lat || '';
    document.getElementById('insp-lng').value         = insp.lng || '';

    if (insp.lat && insp.lng) {
      document.getElementById('gps-status').innerHTML =
        `<span class="text-success"><i class="bi bi-check-circle-fill me-1"></i>${insp.lat}, ${insp.lng}</span>`;
    }

    Checklist.setItems(insp.checklist || []);
    Media.setItems(insp.media || []);

    if (insp.sigInspector) {
      setTimeout(() => {
        Signature.loadFromBase64('inspector', insp.sigInspector);
        Signature.loadFromBase64('client', insp.sigClient);
        document.getElementById('sig-inspector-name').value = insp.sigInspectorName || '';
        document.getElementById('sig-client-name').value    = insp.sigClientName    || '';
      }, 500);
    }

    App.navigate('new-inspection');
    Wizard.goTo(1);
  }

  // ── Delete ────────────────────────────────────────────────────────────────
  async function remove(id) {
    if (!confirm('Delete this inspection?')) return;
    await DB.remove('inspections', id);
    _all = _all.filter(i => i.id !== id);
    localStorage.setItem(Config.KEYS.INSPECTIONS, JSON.stringify(_all));
    if (navigator.onLine) {
      try { await API.deleteInspection(id); } catch (e) { Queue.add('deleteInspection', { id }); }
    } else {
      Queue.add('deleteInspection', { id });
    }
    renderList();
    updateDashboard();
    App.toast('Inspection deleted.', 'info');
  }

  // ── Filters ───────────────────────────────────────────────────────────────
  function applyFilters() {
    _filters.project  = document.getElementById('filter-project').value;
    _filters.status   = document.getElementById('filter-status').value;
    _filters.location = document.getElementById('filter-location').value;
    _filters.search   = document.getElementById('filter-search').value.toLowerCase();
    renderList();
  }

  function clearFilters() {
    document.getElementById('filter-project').value  = '';
    document.getElementById('filter-status').value   = '';
    document.getElementById('filter-location').value = '';
    document.getElementById('filter-search').value   = '';
    _filters = { project: '', status: '', location: '', search: '' };
    renderList();
  }

  function filtered() {
    return _all.filter(i => {
      if (_filters.project  && i.projectId !== _filters.project)                          return false;
      if (_filters.status   && i.status    !== _filters.status)                           return false;
      if (_filters.location && !i.location?.toLowerCase().includes(_filters.location.toLowerCase())) return false;
      if (_filters.search   && !JSON.stringify(i).toLowerCase().includes(_filters.search)) return false;
      return true;
    });
  }

  function populateFilterDropdowns() {
    // Projects
    const projects = JSON.parse(localStorage.getItem(Config.KEYS.PROJECTS) || '[]');
    const pSel     = document.getElementById('filter-project');
    if (pSel) {
      const cur = pSel.value;
      pSel.innerHTML = '<option value="">All Projects</option>' +
        projects.map(p => `<option value="${p.id}" ${cur===p.id?'selected':''}>${p.name}</option>`).join('');
    }

    // Unique locations
    const locs  = [...new Set(_all.map(i => i.location).filter(Boolean))];
    const lSel  = document.getElementById('filter-location');
    if (lSel) {
      const cur = lSel.value;
      lSel.innerHTML = '<option value="">All Locations</option>' +
        locs.map(l => `<option value="${l}" ${cur===l?'selected':''}>${l}</option>`).join('');
    }
  }

  // ── Render list ───────────────────────────────────────────────────────────
  function renderList() {
    populateFilterDropdowns();
    const container = document.getElementById('inspections-list');
    if (!container) return;

    const items    = filtered();
    const projects = JSON.parse(localStorage.getItem(Config.KEYS.PROJECTS) || '[]');

    if (items.length === 0) {
      container.innerHTML = `<div class="empty-state"><i class="bi bi-clipboard2"></i><p>No inspections found</p></div>`;
      return;
    }

    container.innerHTML = items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).map(i => {
      const project = projects.find(p => p.id === i.projectId);
      return `
        <div class="inspection-card ${i.status}" onclick="Inspections.edit('${i.id}')">
          <div class="d-flex align-items-start justify-content-between">
            <div class="flex-grow-1">
              <div class="insp-title text-capitalize">${i.type || 'Inspection'}</div>
              <div class="insp-meta mt-1">
                <span><i class="bi bi-buildings me-1"></i>${project?.name || '—'}</span>
                ${i.location ? `<span class="ms-2"><i class="bi bi-geo-alt me-1"></i>${i.location}</span>` : ''}
                ${i.datetime ? `<span class="ms-2"><i class="bi bi-calendar me-1"></i>${new Date(i.datetime).toLocaleDateString()}</span>` : ''}
                ${i.inspector ? `<span class="ms-2"><i class="bi bi-person me-1"></i>${i.inspector}</span>` : ''}
              </div>
            </div>
            <div class="d-flex flex-column align-items-end gap-1">
              <span class="status-badge status-${i.status}">${i.status}</span>
              ${i.syncStatus === 'pending' ? '<span class="badge bg-warning text-dark" style="font-size:.65rem">Unsynced</span>' : ''}
            </div>
          </div>
          <div class="insp-actions mt-2" onclick="event.stopPropagation()">
            <button class="btn btn-xs btn-outline-primary" style="font-size:.75rem;padding:.2rem .55rem" onclick="Inspections.edit('${i.id}')">
              <i class="bi bi-pencil me-1"></i>Edit
            </button>
            <button class="btn btn-xs btn-outline-danger" style="font-size:.75rem;padding:.2rem .55rem" onclick="Inspections.remove('${i.id}')">
              <i class="bi bi-trash me-1"></i>Delete
            </button>
            <button class="btn btn-xs btn-outline-secondary" style="font-size:.75rem;padding:.2rem .55rem" onclick="Reports.quickGenerate('${i.id}')">
              <i class="bi bi-file-earmark-pdf me-1"></i>PDF
            </button>
          </div>
        </div>
      `;
    }).join('');
  }

  // ── Dashboard stats ───────────────────────────────────────────────────────
  function updateDashboard() {
    const total    = _all.length;
    const pending  = _all.filter(i => i.status === 'in-progress' || i.status === 'draft').length;
    const complete = _all.filter(i => i.status === 'completed' || i.status === 'submitted').length;
    const issues   = _all.reduce((sum, i) => sum + (i.checklist || []).filter(c => c.result === 'fail').length, 0);

    document.getElementById('stat-total')?.textContent   = total;
    document.getElementById('stat-pending')?.textContent  = pending;
    document.getElementById('stat-complete')?.textContent = complete;
    document.getElementById('stat-issues')?.textContent   = issues;

    // Recent list
    const recent = [..._all].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 6);
    const projects = JSON.parse(localStorage.getItem(Config.KEYS.PROJECTS) || '[]');
    const recentEl = document.getElementById('recent-inspections-list');
    if (recentEl) {
      if (!recent.length) {
        recentEl.innerHTML = `<div class="empty-state"><i class="bi bi-clipboard2"></i><p>No inspections yet</p></div>`;
      } else {
        recentEl.innerHTML = recent.map(i => {
          const p = projects.find(pr => pr.id === i.projectId);
          return `
            <div class="recent-item" onclick="Inspections.edit('${i.id}')">
              <div class="recent-icon"><i class="bi bi-clipboard2-check"></i></div>
              <div class="recent-meta">
                <div class="recent-title text-capitalize">${i.type || 'Inspection'}</div>
                <div class="recent-sub">${p?.name || '—'} · ${i.inspector || '—'}</div>
              </div>
              <span class="status-badge status-${i.status}">${i.status}</span>
            </div>
          `;
        }).join('');
      }
    }
  }

  function getAll() { return _all; }

  function populateReportDropdown() {
    const sel = document.getElementById('report-inspection');
    if (!sel) return;
    const items = _all.filter(i => i.status === 'completed' || i.status === 'submitted');
    const projects = JSON.parse(localStorage.getItem(Config.KEYS.PROJECTS) || '[]');
    sel.innerHTML = '<option value="">Select inspection...</option>' +
      items.map(i => {
        const p = projects.find(pr => pr.id === i.projectId);
        return `<option value="${i.id}">${i.type} — ${p?.name || '—'} (${new Date(i.createdAt).toLocaleDateString()})</option>`;
      }).join('');
  }

  function getById(id) { return _all.find(i => i.id === id); }

  return { load, refresh, edit, remove, submit, saveDraft, applyFilters, clearFilters, getAll, getById, renderList, updateDashboard, populateReportDropdown };
})();