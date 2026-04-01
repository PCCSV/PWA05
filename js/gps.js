/**
 * SiteInspect Pro — GPS
 */
const GPS = (() => {

  async function capture() {
    const statusEl = document.getElementById('gps-status');
    statusEl.textContent = 'Acquiring location...';

    if (!navigator.geolocation) {
      statusEl.textContent = 'Geolocation not supported on this device.';
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(6);
        const lng = pos.coords.longitude.toFixed(6);
        const acc = Math.round(pos.coords.accuracy);

        document.getElementById('insp-lat').value = lat;
        document.getElementById('insp-lng').value = lng;
        statusEl.innerHTML = `<span class="text-success"><i class="bi bi-check-circle-fill me-1"></i>
          ${lat}, ${lng} (±${acc}m)</span>`;
      },
      (err) => {
        statusEl.textContent = `GPS error: ${err.message}`;
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  function getMapUrl(lat, lng) {
    return `https://maps.google.com/?q=${lat},${lng}`;
  }

  return { capture, getMapUrl };
})();
