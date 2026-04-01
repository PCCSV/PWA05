# SiteInspect Pro — Setup Guide

A fully-featured Progressive Web App for professional site inspections,
with a Google Sheets + Apps Script backend.

---

## 📁 File Structure

```
inspection-pwa/
├── index.html          ← Main PWA shell
├── manifest.json       ← PWA manifest (install to homescreen)
├── sw.js               ← Service Worker (offline caching)
├── Code.gs             ← Google Apps Script backend
├── css/
│   └── app.css         ← All styles
├── js/
│   ├── config.js       ← ★ Central endpoint config (edit API URL here)
│   ├── db.js           ← IndexedDB local database
│   ├── api.js          ← Backend API calls
│   ├── auth.js         ← Login, logout, role-based access
│   ├── gps.js          ← GPS tagging
│   ├── media.js        ← Camera, file upload, image compression
│   ├── signature.js    ← Signature capture (SignaturePad)
│   ├── checklist.js    ← Inspection checklist with pass/fail/NA
│   ├── wizard.js       ← Multi-page wizard controller
│   ├── inspections.js  ← Inspections CRUD + filtering
│   ├── projects.js     ← Projects + Users CRUD
│   ├── reports.js      ← PDF generation + email
│   ├── queue.js        ← Offline sync queue
│   └── app.js          ← Main app controller
└── icons/
    ├── icon-192.png    ← PWA icon (provide your own)
    └── icon-512.png    ← PWA icon (provide your own)
```

---

## 🚀 Deployment Steps

### Step 1 — Set Up Google Sheet

1. Go to [sheets.google.com](https://sheets.google.com) and create a new spreadsheet.
2. Name it `SiteInspect Pro`.
3. Go to **Extensions → Apps Script**.
4. Delete any existing code and paste the entire contents of `Code.gs`.
5. Click **Save** (Ctrl+S).

### Step 2 — Initialize Sheets

1. In the Apps Script editor, select the function `initializeSheets` from the dropdown.
2. Click **▶ Run**.
3. Grant any permissions requested.
4. A dialog will confirm success and show default login credentials.

### Step 3 — Deploy as Web App

1. Click **Deploy → New deployment**.
2. Click the ⚙️ gear icon → Select type: **Web app**.
3. Set:
   - **Description:** `SiteInspect Pro API v1`
   - **Execute as:** `Me`
   - **Who has access:** `Anyone`
4. Click **Deploy**.
5. **Copy the Web App URL** — you'll need this in Step 5.

> ⚠️ Each time you update `Code.gs`, click **Deploy → Manage deployments → Edit → New version** to publish updates.

### Step 4 — Host the PWA

Upload all files (except `Code.gs`) to any static web host:

| Option | How |
|--------|-----|
| **GitHub Pages** | Push to a repo, enable Pages in Settings |
| **Netlify** | Drag & drop the folder at netlify.com |
| **Firebase Hosting** | `firebase deploy` |
| **Any web server** | Copy files to `/var/www/html` |

> For HTTPS (required for PWA install + camera + GPS), GitHub Pages and Netlify provide free SSL.

### Step 5 — Configure the App

1. Open the app in your browser.
2. Log in with: `admin` / `admin123`
3. Click the **user menu (top right) → Settings**.
4. Paste your **Google Apps Script Web App URL** into the *Backend API URL* field.
5. Fill in Company Name and report email recipients.
6. Click **Save Settings**.

### Step 6 — Install as PWA

- **Android:** Chrome will show "Add to Home Screen" banner, or use the ⋮ menu.
- **iOS:** Safari → Share → Add to Home Screen.
- **Desktop:** Chrome address bar shows install icon.

---

## 👥 Default Users

| Username | Password | Role |
|----------|----------|------|
| `admin` | `admin123` | Admin |
| `supervisor` | `super123` | Supervisor |
| `inspector` | `inspect123` | Inspector |

> ⚠️ **Change all passwords immediately after first login!**

---

## 🔐 Role Permissions

| Feature | Inspector | Supervisor | Admin |
|---------|-----------|------------|-------|
| Create/edit inspections | ✅ | ✅ | ✅ |
| Delete inspections | ✅ | ✅ | ✅ |
| View all inspections | ✅ | ✅ | ✅ |
| Create/edit projects | ❌ | ✅ | ✅ |
| Delete projects | ❌ | ✅ | ✅ |
| Manage users | ❌ | ❌ | ✅ |
| Generate PDF reports | ✅ | ✅ | ✅ |
| Email reports | ✅ | ✅ | ✅ |

---

## 📋 Features Summary

- ✅ **PWA** — Install on any device, works offline
- ✅ **Role-based login** — Admin / Supervisor / Inspector
- ✅ **Offline queue** — All changes sync when back online
- ✅ **Multi-page wizard** — 5-step inspection flow
- ✅ **Checklist templates** — 9 inspection types with auto-populated items
- ✅ **GPS tagging** — Capture coordinates per inspection
- ✅ **Camera + file upload** — Photos directly from device
- ✅ **Image compression** — Auto-compressed before upload (1280px, 75% quality)
- ✅ **Signature capture** — Inspector + client signatures
- ✅ **Filter inspections** — By project, status, location, free text
- ✅ **PDF reports** — Branded multi-page PDF with template options
- ✅ **Email PDF** — Send report directly from the app
- ✅ **Google Sheets backend** — Full CRUD via Apps Script
- ✅ **Drive media storage** — Photos saved to Google Drive folders
- ✅ **Daily backup** — Auto JSON backup to Drive

---

## 🛠️ Customisation

### Change the API endpoint
Edit `js/config.js` line:
```js
API_URL: localStorage.getItem('si_api_url') || 'YOUR_URL_HERE',
```
Or use the **Settings** modal in the app.

### Add checklist templates
Edit the `CHECKLISTS` object in `js/config.js`.

### Change image compression settings
Edit the `IMAGE` object in `js/config.js`:
```js
IMAGE: {
  MAX_WIDTH:  1280,
  MAX_HEIGHT: 1280,
  QUALITY:    0.75,
}
```

### Change company branding
Use the **Settings** modal, or edit `js/config.js`.

---

## 🔧 Troubleshooting

| Issue | Fix |
|-------|-----|
| Login fails | Check API URL in Settings; ensure Apps Script is deployed as "Anyone" |
| CORS error | Re-deploy Apps Script with `Content-Type: text/plain` headers |
| Camera not available | Requires HTTPS; use a proper host |
| GPS not working | Requires HTTPS + user permission |
| PDF blank images | Images must be valid base64 data URIs |
| Offline login fails | Must login online at least once to cache credentials |
