/**
 * SiteInspect Pro — Media Handler
 * ────────────────────────────────
 * Camera capture, file selection, image compression, preview grid.
 */

const Media = (() => {

  let _items = []; // { id, name, type, base64, thumbnail, isNew }
  let _stream = null;
  let _cameraModal = null;

  function init() {
    _items = [];
    renderGrid();
  }

  function getItems() { return _items; }

  function setItems(items) {
    _items = items || [];
    renderGrid();
  }

  // ── Drag & Drop ───────────────────────────────────────────────────────────
  function dragOver(e) {
    e.preventDefault();
    document.getElementById('upload-zone').classList.add('dragover');
  }

  function drop(e) {
    e.preventDefault();
    document.getElementById('upload-zone').classList.remove('dragover');
    handleFiles(e.dataTransfer.files);
  }

  // ── File Selection ────────────────────────────────────────────────────────
  async function handleFiles(fileList) {
    for (const file of fileList) {
      await processFile(file);
    }
    renderGrid();
  }

  async function processFile(file) {
    const isImage = file.type.startsWith('image/');
    let base64, thumbnail;

    if (isImage) {
      base64    = await compressImage(file);
      thumbnail = base64;
    } else {
      base64    = await readAsBase64(file);
      thumbnail = null;
    }

    _items.push({
      id:        DB.uid(),
      name:      file.name,
      type:      file.type,
      base64,
      thumbnail,
      isNew:     true,
      size:      file.size,
    });
  }

  // ── Image Compression ─────────────────────────────────────────────────────
  async function compressImage(file) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const { MAX_WIDTH, MAX_HEIGHT, QUALITY, FORMAT } = Config.IMAGE;
          let { width, height } = img;

          const ratio = Math.min(MAX_WIDTH / width, MAX_HEIGHT / height, 1);
          width  = Math.round(width  * ratio);
          height = Math.round(height * ratio);

          const canvas = document.createElement('canvas');
          canvas.width  = width;
          canvas.height = height;
          canvas.getContext('2d').drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL(FORMAT, QUALITY));
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function readAsBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload  = (e) => resolve(e.target.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  // ── Camera ────────────────────────────────────────────────────────────────
  async function openCamera() {
    try {
      _stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      const video = document.getElementById('camera-video');
      video.srcObject = _stream;

      if (!_cameraModal) {
        _cameraModal = new bootstrap.Modal(document.getElementById('camera-modal'));
        document.getElementById('camera-modal').addEventListener('hidden.bs.modal', stopCamera);
      }
      _cameraModal.show();
    } catch (err) {
      App.toast('Camera not available: ' + err.message, 'danger');
    }
  }

  function stopCamera() {
    if (_stream) {
      _stream.getTracks().forEach(t => t.stop());
      _stream = null;
    }
  }

  async function capturePhoto() {
    const video  = document.getElementById('camera-video');
    const canvas = document.getElementById('camera-canvas');
    canvas.width  = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0);

    const base64 = canvas.toDataURL(Config.IMAGE.FORMAT, Config.IMAGE.QUALITY);
    const name   = `photo_${Date.now()}.jpg`;

    _items.push({ id: DB.uid(), name, type: 'image/jpeg', base64, thumbnail: base64, isNew: true });
    renderGrid();

    if (_cameraModal) _cameraModal.hide();
    stopCamera();
    App.toast('Photo captured!', 'success');
  }

  // ── Grid Render ───────────────────────────────────────────────────────────
  function renderGrid() {
    const grid = document.getElementById('media-grid');
    if (!grid) return;

    if (_items.length === 0) {
      grid.innerHTML = '';
      return;
    }

    grid.innerHTML = _items.map((item, i) => `
      <div class="media-item" id="mi-${item.id}">
        ${item.thumbnail
          ? `<img src="${item.thumbnail}" alt="${item.name}" loading="lazy" />`
          : `<div class="file-icon"><i class="bi bi-file-earmark-pdf text-danger" style="font-size:2rem"></i><span>${item.name.slice(-12)}</span></div>`
        }
        <button class="remove-btn" onclick="Media.remove('${item.id}')">
          <i class="bi bi-x"></i>
        </button>
      </div>
    `).join('');
  }

  function remove(id) {
    _items = _items.filter(i => i.id !== id);
    renderGrid();
  }

  return { init, getItems, setItems, dragOver, drop, handleFiles, openCamera, capturePhoto, remove, renderGrid };
})();
