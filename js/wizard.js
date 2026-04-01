/**
 * SiteInspect Pro — Multi-Page Wizard Controller
 */

const Wizard = (() => {

  let _step = 1;
  const MAX = 5;

  function goTo(step) {
    if (step < 1 || step > MAX) return;

    // Hide all pages
    for (let i = 1; i <= MAX; i++) {
      document.getElementById(`wp-${i}`)?.classList.add('d-none');
      document.getElementById(`ws-${i}`)?.classList.remove('active', 'done');
    }

    // Show target page
    document.getElementById(`wp-${step}`)?.classList.remove('d-none');
    document.getElementById(`ws-${step}`)?.classList.add('active');

    // Mark previous steps done
    for (let i = 1; i < step; i++) {
      document.getElementById(`ws-${i}`)?.classList.add('done');
    }

    _step = step;

    // Step-specific init
    if (step === 2) {
      const type = document.getElementById('insp-type').value;
      if (type && Checklist.getItems().length === 0) Checklist.init(type);
    }
    if (step === 4) Signature.init();
    if (step === 5) buildReview();

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function next() {
    if (_step === 1 && !validateStep1()) return;
    goTo(_step + 1);
  }

  function prev() {
    goTo(_step - 1);
  }

  function current() { return _step; }

  function reset() {
    _step = 1;
    goTo(1);
    Checklist.setItems([]);
    Media.init();
    Signature.clearAll();
  }

  function validateStep1() {
    const project   = document.getElementById('insp-project').value;
    const type      = document.getElementById('insp-type').value;
    const inspector = document.getElementById('insp-inspector').value.trim();

    if (!project)   { App.toast('Please select a project.', 'warning'); return false; }
    if (!type)      { App.toast('Please select an inspection type.', 'warning'); return false; }
    if (!inspector) { App.toast('Please enter inspector name.', 'warning'); return false; }
    return true;
  }

  function buildReview() {
    const container = document.getElementById('review-content');
    if (!container) return;

    const projectId = document.getElementById('insp-project').value;
    const projects  = JSON.parse(localStorage.getItem(Config.KEYS.PROJECTS) || '[]');
    const project   = projects.find(p => p.id === projectId);

    const summary = Checklist.getSummary();
    const mediaItems = Media.getItems();

    const lat = document.getElementById('insp-lat').value;
    const lng = document.getElementById('insp-lng').value;

    container.innerHTML = `
      <div class="review-section">
        <h6><i class="bi bi-info-circle me-1"></i>Details</h6>
        <div class="review-row"><span class="review-label">Project</span><span class="review-val">${project?.name || '—'}</span></div>
        <div class="review-row"><span class="review-label">Type</span><span class="review-val text-capitalize">${document.getElementById('insp-type').value || '—'}</span></div>
        <div class="review-row"><span class="review-label">Inspector</span><span class="review-val">${document.getElementById('insp-inspector').value || '—'}</span></div>
        <div class="review-row"><span class="review-label">Location</span><span class="review-val">${document.getElementById('insp-location').value || '—'}</span></div>
        <div class="review-row"><span class="review-label">Date/Time</span><span class="review-val">${document.getElementById('insp-datetime').value || '—'}</span></div>
        <div class="review-row"><span class="review-label">Status</span><span class="review-val">${document.getElementById('insp-status').value || '—'}</span></div>
        ${lat ? `<div class="review-row"><span class="review-label">GPS</span><span class="review-val"><a href="${GPS.getMapUrl(lat, lng)}" target="_blank">${lat}, ${lng}</a></span></div>` : ''}
      </div>
      <div class="review-section">
        <h6><i class="bi bi-list-check me-1"></i>Checklist</h6>
        <div class="review-row"><span class="review-label">Total Items</span><span class="review-val">${summary.total}</span></div>
        <div class="review-row"><span class="review-label text-success">Pass</span><span class="review-val text-success">${summary.pass}</span></div>
        <div class="review-row"><span class="review-label text-danger">Fail</span><span class="review-val text-danger">${summary.fail}</span></div>
        <div class="review-row"><span class="review-label">N/A</span><span class="review-val">${summary.na}</span></div>
        ${summary.unanswered ? `<div class="alert alert-warning py-2 small mt-2"><i class="bi bi-exclamation-triangle me-1"></i>${summary.unanswered} item(s) not yet answered.</div>` : ''}
      </div>
      <div class="review-section">
        <h6><i class="bi bi-images me-1"></i>Media</h6>
        <div class="review-row"><span class="review-label">Files attached</span><span class="review-val">${mediaItems.length}</span></div>
      </div>
      <div class="review-section">
        <h6><i class="bi bi-pen me-1"></i>Signatures</h6>
        <div class="row g-2">
          ${Signature.getBase64('inspector') ? `<div class="col-6"><p class="small text-muted mb-1">Inspector</p><img src="${Signature.getBase64('inspector')}" class="img-fluid border rounded" style="max-height:80px" /></div>` : '<div class="col-6 text-muted small">No inspector signature</div>'}
          ${Signature.getBase64('client') ? `<div class="col-6"><p class="small text-muted mb-1">Client</p><img src="${Signature.getBase64('client')}" class="img-fluid border rounded" style="max-height:80px" /></div>` : '<div class="col-6 text-muted small">No client signature</div>'}
        </div>
      </div>
    `;
  }

  return { goTo, next, prev, current, reset };
})();
