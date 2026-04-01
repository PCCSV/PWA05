/**
 * SiteInspect Pro — Signature Pad
 * Uses SignaturePad library
 */

const Signature = (() => {

  let _pads = {};

  function init() {
    setTimeout(() => {
      ['inspector', 'client'].forEach(key => {
        const canvas = document.getElementById(`sig-${key}`);
        if (!canvas) return;
        canvas.height = 160;

        const pad = new SignaturePad(canvas, {
          backgroundColor: 'rgba(255,255,255,0)',
          penColor: '#1a2535',
          minWidth: 1, maxWidth: 3,
        });

        // Resize canvas on window resize
        window.addEventListener('resize', () => resizePad(key));
        _pads[key] = pad;
      });
    }, 300);
  }

  function resizePad(key) {
    const pad    = _pads[key];
    const canvas = document.getElementById(`sig-${key}`);
    if (!pad || !canvas) return;
    const data   = pad.toData();
    canvas.width = canvas.offsetWidth;
    pad.clear();
    pad.fromData(data);
  }

  function clear(key) {
    if (_pads[key]) _pads[key].clear();
  }

  function getBase64(key) {
    const pad = _pads[key];
    if (!pad || pad.isEmpty()) return null;
    return pad.toDataURL('image/png');
  }

  function loadFromBase64(key, dataUrl) {
    const pad = _pads[key];
    if (!pad || !dataUrl) return;
    pad.fromDataURL(dataUrl);
  }

  function clearAll() {
    Object.keys(_pads).forEach(k => clear(k));
  }

  return { init, clear, clearAll, getBase64, loadFromBase64 };
})();
