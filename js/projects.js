/**
 * SiteInspect Pro — Projects
 */

const Projects = (() => {

  let _all = [];
  let _modal = null;

  async function load() {
    // 1. Try local IndexedDB first
    _all = await DB.getAll('projects');

    // 2. Fall back to localStorage cache if IDB empty
    if (!_all.length) {
      const cached = localStorage.getItem(Config.KEYS.PROJECTS);
      if (cached) {
        try {
          _all = JSON.parse(cached);
          // Re-hydrate IDB from cache so future reads are consistent
          for (const p of _all) await DB.put('projects', p);
        } catch (e) { _all = []; }
      }
    }

    render();
    populateDropdowns();

    // 3. Always attempt a remote refresh (awaited so dropdowns stay correct)
    await refresh();
  }

  async function refresh() {
    if (!navigator.onLine) return;
    const url = Config.getApiUrl();
    if (!url) return; // no endpoint configured yet

    try {
      const remote = await API.getProjects();
      if (!Array.isArray(remote)) return;

      // Merge remote into local: remote is authoritative
      for (const p of remote) await DB.put('projects', p);
      _all = await DB.getAll('projects');
      localStorage.setItem(Config.KEYS.PROJECTS, JSON.stringify(_all));
      render();
      populateDropdowns();
    } catch (e) {
      // Surface the error so developers can see it; don't silently swallow
      console.warn('Projects.refresh() failed:', e.message);
    }
  }

  function populateDropdowns() {
    ['insp-project', 'filter-project'].forEach(id => {
      const sel = document.getElementById(id);
      if (!sel) return;
      const cur = sel.value;
      const placeholder = id === 'insp-project' ? '<option value="">Select Project</option>' : '<option value="">All Projects</option>';
      sel.innerHTML = placeholder + _all.map(p =>
        `<option value="${p.id}" ${cur===p.id?'selected':''}>${p.name}</option>`
      ).join('');
    });

    // Dashboard project summary
    const summEl = document.getElementById('project-summary-list');
    if (summEl) {
      if (!_all.length) {
        summEl.innerHTML = `<div class="empty-state"><i class="bi bi-buildings"></i><p>No projects</p></div>`;
      } else {
        const inspections = Inspections.getAll();
        summEl.innerHTML = _all.slice(0, 6).map(p => {
          const count = inspections.filter(i => i.projectId === p.id).length;
          return `
            <div class="recent-item" onclick="App.navigate('projects')">
              <div class="recent-icon"><i class="bi bi-buildings"></i></div>
              <div class="recent-meta">
                <div class="recent-title">${p.name}</div>
                <div class="recent-sub">${p.client || '—'} · ${count} inspections</div>
              </div>
              <span class="status-badge status-${p.status || 'active'}">${p.status || 'active'}</span>
            </div>
          `;
        }).join('');
      }
    }
  }

  function render() {
    const container = document.getElementById('projects-list');
    if (!container) return;

    if (!_all.length) {
      container.innerHTML = `<div class="empty-state"><i class="bi bi-buildings"></i><p>No projects yet. Add your first project.</p></div>`;
      return;
    }

    const inspections = Inspections.getAll();
    container.innerHTML = _all.map(p => {
      const count = inspections.filter(i => i.projectId === p.id).length;
      const canEdit = Auth.isSupervisor();
      return `
        <div class="project-card">
          <div>
            <div class="project-name">${p.name}</div>
            <div class="small text-muted mt-1">
              ${p.client ? `<span><i class="bi bi-person me-1"></i>${p.client}</span>` : ''}
              ${p.location ? `<span class="ms-2"><i class="bi bi-geo-alt me-1"></i>${p.location}</span>` : ''}
              <span class="ms-2"><i class="bi bi-clipboard2 me-1"></i>${count} inspections</span>
            </div>
            ${p.desc ? `<div class="small text-muted mt-1">${p.desc}</div>` : ''}
          </div>
          <div class="d-flex align-items-center gap-2">
            <span class="status-badge status-${p.status || 'active'}">${p.status || 'active'}</span>
            ${canEdit ? `
              <button class="btn btn-sm btn-outline-secondary" onclick="Projects.openModal('${p.id}')"><i class="bi bi-pencil"></i></button>
              <button class="btn btn-sm btn-outline-danger" onclick="Projects.remove('${p.id}')"><i class="bi bi-trash"></i></button>
            ` : ''}
          </div>
        </div>
      `;
    }).join('');
  }

  function openModal(id) {
    if (!_modal) _modal = new bootstrap.Modal(document.getElementById('project-modal'));
    if (id) {
      const p = _all.find(x => x.id === id);
      if (!p) return;
      document.getElementById('project-modal-title').textContent = 'Edit Project';
      document.getElementById('project-id').value     = p.id;
      document.getElementById('project-name').value   = p.name || '';
      document.getElementById('project-client').value = p.client || '';
      document.getElementById('project-location').value = p.location || '';
      document.getElementById('project-status').value = p.status || 'active';
      document.getElementById('project-desc').value   = p.desc || '';
    } else {
      document.getElementById('project-modal-title').textContent = 'New Project';
      document.getElementById('project-id').value     = '';
      document.getElementById('project-name').value   = '';
      document.getElementById('project-client').value = '';
      document.getElementById('project-location').value = '';
      document.getElementById('project-status').value = 'active';
      document.getElementById('project-desc').value   = '';
    }
    _modal.show();
  }

  async function save() {
    const name = document.getElementById('project-name').value.trim();
    if (!name) { App.toast('Project name required.', 'warning'); return; }

    const project = {
      id:       document.getElementById('project-id').value || DB.uid(),
      name,
      client:   document.getElementById('project-client').value.trim(),
      location: document.getElementById('project-location').value.trim(),
      status:   document.getElementById('project-status').value,
      desc:     document.getElementById('project-desc').value.trim(),
      createdAt: new Date().toISOString(),
    };

    await DB.put('projects', project);
    if (navigator.onLine) {
      try { await API.saveProject(project); } catch (e) { Queue.add('saveProject', project); }
    } else {
      Queue.add('saveProject', project);
    }

    _all = await DB.getAll('projects');
    localStorage.setItem(Config.KEYS.PROJECTS, JSON.stringify(_all));
    render();
    populateDropdowns();
    _modal.hide();
    App.toast('Project saved!', 'success');
  }

  async function remove(id) {
    if (!confirm('Delete this project? All related inspections will remain.')) return;
    await DB.remove('projects', id);
    _all = _all.filter(p => p.id !== id);
    localStorage.setItem(Config.KEYS.PROJECTS, JSON.stringify(_all));
    if (navigator.onLine) {
      try { await API.deleteProject(id); } catch (e) { Queue.add('deleteProject', { id }); }
    } else {
      Queue.add('deleteProject', { id });
    }
    render();
    populateDropdowns();
    App.toast('Project deleted.', 'info');
  }

  function getAll() { return _all; }

  return { load, refresh, render, openModal, save, remove, populateDropdowns, getAll };
})();


/**
 * SiteInspect Pro — Users
 */
const Users = (() => {

  let _all = [];
  let _modal = null;

  async function load() {
    if (!Auth.isAdmin()) return;
    try {
      _all = await DB.getAll('users');
      render();
    } catch (e) {}
  }

  async function refresh() {
    if (!navigator.onLine || !Auth.isAdmin()) return;
    try {
      const remote = await API.getUsers();
      for (const u of remote) await DB.put('users', u);
      _all = await DB.getAll('users');
      render();
    } catch (e) {}
  }

  function render() {
    const container = document.getElementById('users-list');
    if (!container) return;

    if (!_all.length) {
      container.innerHTML = `<div class="empty-state"><i class="bi bi-people"></i><p>No users found.</p></div>`;
      return;
    }

    container.innerHTML = _all.map(u => `
      <div class="project-card">
        <div>
          <div class="project-name">${u.name || u.username}</div>
          <div class="small text-muted mt-1">
            <span><i class="bi bi-person-badge me-1"></i>${u.username}</span>
            ${u.email ? `<span class="ms-2"><i class="bi bi-envelope me-1"></i>${u.email}</span>` : ''}
          </div>
        </div>
        <div class="d-flex align-items-center gap-2">
          <span class="badge ${u.role === 'admin' ? 'bg-danger' : u.role === 'supervisor' ? 'bg-warning text-dark' : 'bg-primary'}">${u.role}</span>
          <button class="btn btn-sm btn-outline-secondary" onclick="Users.openModal('${u.id}')"><i class="bi bi-pencil"></i></button>
          <button class="btn btn-sm btn-outline-danger" onclick="Users.remove('${u.id}')"><i class="bi bi-trash"></i></button>
        </div>
      </div>
    `).join('');
  }

  function openModal(id) {
    if (!_modal) _modal = new bootstrap.Modal(document.getElementById('user-modal'));
    if (id) {
      const u = _all.find(x => x.id === id);
      if (!u) return;
      document.getElementById('user-modal-title').textContent = 'Edit User';
      document.getElementById('user-id').value       = u.id;
      document.getElementById('user-name').value     = u.name || '';
      document.getElementById('user-username').value = u.username || '';
      document.getElementById('user-email').value    = u.email || '';
      document.getElementById('user-role').value     = u.role || 'inspector';
      document.getElementById('user-password').value = '';
    } else {
      document.getElementById('user-modal-title').textContent = 'Add User';
      ['user-id','user-name','user-username','user-email','user-password'].forEach(id => {
        document.getElementById(id).value = '';
      });
      document.getElementById('user-role').value = 'inspector';
    }
    _modal.show();
  }

  async function save() {
    const name     = document.getElementById('user-name').value.trim();
    const username = document.getElementById('user-username').value.trim();
    const role     = document.getElementById('user-role').value;
    if (!name || !username) { App.toast('Name and username required.', 'warning'); return; }

    const user = {
      id:       document.getElementById('user-id').value || DB.uid(),
      name, username, role,
      email:    document.getElementById('user-email').value.trim(),
      password: document.getElementById('user-password').value || undefined,
    };

    await DB.put('users', user);
    if (navigator.onLine) {
      try { await API.saveUser(user); } catch (e) { Queue.add('saveUser', user); }
    } else {
      Queue.add('saveUser', user);
    }

    _all = await DB.getAll('users');
    render();
    _modal.hide();
    App.toast('User saved!', 'success');
  }

  async function remove(id) {
    const sess = Auth.currentUser();
    if (sess?.id === id) { App.toast('Cannot delete current user.', 'danger'); return; }
    if (!confirm('Delete this user?')) return;
    await DB.remove('users', id);
    _all = _all.filter(u => u.id !== id);
    if (navigator.onLine) {
      try { await API.deleteUser(id); } catch (e) { Queue.add('deleteUser', { id }); }
    } else { Queue.add('deleteUser', { id }); }
    render();
    App.toast('User deleted.', 'info');
  }

  return { load, refresh, render, openModal, save, remove };
})();