/**
 * SiteInspect Pro — Checklist
 */

const Checklist = (() => {

  let _items = [];

  function init(type) {
    const templates = Config.CHECKLISTS[type] || Config.CHECKLISTS.general;
    _items = templates.map(text => ({
      id:     DB.uid(),
      text,
      result: null,   // 'pass' | 'fail' | 'na'
      note:   '',
    }));
    render();
  }

  function getItems() { return _items; }

  function setItems(items) {
    _items = items || [];
    render();
  }

  function addItem() {
    _items.push({ id: DB.uid(), text: '', result: null, note: '' });
    render();
    // Focus new input
    setTimeout(() => {
      const inputs = document.querySelectorAll('.check-text');
      if (inputs.length) inputs[inputs.length - 1].focus();
    }, 50);
  }

  function setResult(id, result) {
    const item = _items.find(i => i.id === id);
    if (item) { item.result = item.result === result ? null : result; }
    render();
  }

  function updateText(id, text) {
    const item = _items.find(i => i.id === id);
    if (item) item.text = text;
  }

  function updateNote(id, note) {
    const item = _items.find(i => i.id === id);
    if (item) item.note = note;
  }

  function removeItem(id) {
    _items = _items.filter(i => i.id !== id);
    render();
  }

  function render() {
    const container = document.getElementById('checklist-items');
    if (!container) return;

    if (_items.length === 0) {
      container.innerHTML = `<div class="empty-state small"><i class="bi bi-list-check"></i><p>No checklist items. Add manually or select an inspection type.</p></div>`;
      return;
    }

    container.innerHTML = _items.map((item, i) => `
      <div class="checklist-item" id="ci-${item.id}">
        <div class="check-controls">
          <button class="check-btn ${item.result === 'pass' ? 'pass' : ''}" onclick="Checklist.setResult('${item.id}', 'pass')" title="Pass">
            <i class="bi bi-check-lg"></i>
          </button>
          <button class="check-btn ${item.result === 'fail' ? 'fail' : ''}" onclick="Checklist.setResult('${item.id}', 'fail')" title="Fail">
            <i class="bi bi-x-lg"></i>
          </button>
          <button class="check-btn ${item.result === 'na' ? 'na' : ''}" onclick="Checklist.setResult('${item.id}', 'na')" title="N/A" style="font-size:.65rem;font-weight:800;">
            N/A
          </button>
        </div>
        <div class="flex-grow-1">
          <input type="text" class="form-control form-control-sm check-text mb-1"
            value="${escHtml(item.text)}"
            placeholder="Checklist item description"
            onchange="Checklist.updateText('${item.id}', this.value)"
          />
          <input type="text" class="form-control form-control-sm"
            value="${escHtml(item.note)}"
            placeholder="Notes (optional)"
            onchange="Checklist.updateNote('${item.id}', this.value)"
          />
        </div>
        <button class="btn btn-sm btn-link text-danger p-0 ms-1" onclick="Checklist.removeItem('${item.id}')">
          <i class="bi bi-trash"></i>
        </button>
      </div>
    `).join('');
  }

  function getSummary() {
    const pass = _items.filter(i => i.result === 'pass').length;
    const fail = _items.filter(i => i.result === 'fail').length;
    const na   = _items.filter(i => i.result === 'na').length;
    return { total: _items.length, pass, fail, na, unanswered: _items.length - pass - fail - na };
  }

  function escHtml(str) {
    return (str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  return { init, getItems, setItems, addItem, setResult, updateText, updateNote, removeItem, render, getSummary };
})();
