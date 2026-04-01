/**
 * SiteInspect Pro — Google Apps Script Backend
 * ═══════════════════════════════════════════════
 * Deploy as: Web App → Execute as: Me → Who has access: Anyone
 *
 * SETUP:
 * 1. Create a new Google Sheet
 * 2. Copy this script into Apps Script editor (Extensions > Apps Script)
 * 3. Run initializeSheets() ONCE to create all required sheets/tabs
 * 4. Deploy as Web App and copy the URL into the PWA Settings
 *
 * SHEET TABS CREATED:
 *   Users | Projects | Inspections | ChecklistItems | Media | Queue | Config
 */

// ═══════════════════════════════════════════════════════════════════════════
// CONFIGURATION
// ═══════════════════════════════════════════════════════════════════════════

const SPREADSHEET_ID = ''; // Leave empty to use the bound spreadsheet
const DRIVE_FOLDER_NAME = 'SiteInspect Media';

// ═══════════════════════════════════════════════════════════════════════════
// ENTRY POINT — handles all POST requests from PWA
// ═══════════════════════════════════════════════════════════════════════════

function doPost(e) {
  try {
    const body    = JSON.parse(e.postData.contents);
    const action  = body.action;

    // Route to handler
    switch (action) {
      case 'login':             return respond(handleLogin(body));
      case 'getInspections':    return respond(handleGetInspections(body));
      case 'saveInspection':    return respond(handleSaveInspection(body));
      case 'deleteInspection':  return respond(handleDeleteInspection(body));
      case 'getProjects':       return respond(handleGetProjects());
      case 'saveProject':       return respond(handleSaveProject(body));
      case 'deleteProject':     return respond(handleDeleteProject(body));
      case 'getUsers':          return respond(handleGetUsers(body));
      case 'saveUser':          return respond(handleSaveUser(body));
      case 'deleteUser':        return respond(handleDeleteUser(body));
      case 'uploadMedia':       return respond(handleUploadMedia(body));
      case 'sendEmail':         return respond(handleSendEmail(body));
      case 'sync':              return respond(handleSync(body));
      default:
        return respondError('Unknown action: ' + action);
    }
  } catch (err) {
    return respondError('Server error: ' + err.message);
  }
}

// Allow GET for health check
function doGet(e) {
  return ContentService.createTextOutput(JSON.stringify({
    success: true,
    message: 'SiteInspect Pro API is running',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
  })).setMimeType(ContentService.MimeType.JSON);
}

// ═══════════════════════════════════════════════════════════════════════════
// RESPONSE HELPERS
// ═══════════════════════════════════════════════════════════════════════════

function respond(data) {
  const output = { success: true, data };
  return ContentService
    .createTextOutput(JSON.stringify(output))
    .setMimeType(ContentService.MimeType.JSON);
}

function respondError(msg) {
  const output = { success: false, error: msg };
  return ContentService
    .createTextOutput(JSON.stringify(output))
    .setMimeType(ContentService.MimeType.JSON);
}

// ═══════════════════════════════════════════════════════════════════════════
// SPREADSHEET HELPERS
// ═══════════════════════════════════════════════════════════════════════════

function getSpreadsheet() {
  if (SPREADSHEET_ID) {
    return SpreadsheetApp.openById(SPREADSHEET_ID);
  }
  return SpreadsheetApp.getActiveSpreadsheet();
}

function getSheet(name) {
  const ss    = getSpreadsheet();
  let sheet   = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  return sheet;
}

function getSheetData(sheetName) {
  const sheet = getSheet(sheetName);
  const data  = sheet.getDataRange().getValues();
  if (data.length < 2) return [];

  const headers = data[0];
  return data.slice(1).map(row => {
    const obj = {};
    headers.forEach((h, i) => { obj[h] = row[i]; });
    return obj;
  });
}

function findRowById(sheetName, id) {
  const sheet  = getSheet(sheetName);
  const data   = sheet.getDataRange().getValues();
  const idCol  = data[0].indexOf('id');
  if (idCol === -1) return -1;
  for (let i = 1; i < data.length; i++) {
    if (data[i][idCol] === id) return i + 1; // 1-indexed row number
  }
  return -1;
}

function getHeaders(sheetName) {
  const sheet = getSheet(sheetName);
  const first = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  return first.filter(h => h !== '');
}

// ═══════════════════════════════════════════════════════════════════════════
// AUTHENTICATION
// ═══════════════════════════════════════════════════════════════════════════

function handleLogin(body) {
  const { username, password } = body;
  if (!username || !password) throw new Error('Username and password required.');

  const users = getSheetData('Users');
  const user  = users.find(u => u.username === username);

  if (!user) throw new Error('Invalid credentials.');

  // Simple password check — in production use hashed passwords
  const passwordMatch = user.password === password ||
                        user.password === hashPassword(password);

  if (!passwordMatch) throw new Error('Invalid credentials.');
  if (user.active === false || user.active === 'FALSE') throw new Error('Account disabled.');

  // Return safe user object (no password)
  return {
    id:       user.id,
    name:     user.name,
    username: user.username,
    email:    user.email,
    role:     user.role,
  };
}

// Simple hash — replace with bcrypt or SHA256 in production
function hashPassword(pw) {
  let hash = 0;
  for (let i = 0; i < pw.length; i++) {
    hash = ((hash << 5) - hash) + pw.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash).toString(16);
}

// ═══════════════════════════════════════════════════════════════════════════
// INSPECTIONS
// ═══════════════════════════════════════════════════════════════════════════

function handleGetInspections(body) {
  const rows = getSheetData('Inspections');
  // Parse JSON fields stored as strings
  return rows.map(r => deserializeInspection(r));
}

function handleSaveInspection(body) {
  const insp  = body.inspection;
  if (!insp?.id) throw new Error('Inspection ID required.');

  const sheet   = getSheet('Inspections');
  const headers = getHeaders('Inspections');
  const rowNum  = findRowById('Inspections', insp.id);

  // Serialize complex fields to JSON strings for sheet storage
  const serialized = serializeInspection(insp);

  if (rowNum === -1) {
    // Insert new row
    const row = headers.map(h => serialized[h] !== undefined ? serialized[h] : '');
    sheet.appendRow(row);
  } else {
    // Update existing row
    const row = headers.map(h => serialized[h] !== undefined ? serialized[h] : '');
    sheet.getRange(rowNum, 1, 1, headers.length).setValues([row]);
  }

  // Save media to Drive
  if (insp.media?.length) {
    saveMediaToDrive(insp.id, insp.media);
  }

  return { id: insp.id, saved: true };
}

function handleDeleteInspection(body) {
  const { id } = body;
  if (!id) throw new Error('ID required.');

  const rowNum = findRowById('Inspections', id);
  if (rowNum !== -1) {
    getSheet('Inspections').deleteRow(rowNum);
  }
  return { id, deleted: true };
}

function serializeInspection(insp) {
  return {
    ...insp,
    checklist:  JSON.stringify(insp.checklist  || []),
    media:      JSON.stringify((insp.media     || []).map(m => ({ id: m.id, name: m.name, type: m.type, driveUrl: m.driveUrl || '' }))),
    sigInspector: insp.sigInspector || '',
    sigClient:    insp.sigClient    || '',
    updatedAt:    new Date().toISOString(),
  };
}

function deserializeInspection(row) {
  const result = { ...row };
  try { result.checklist = JSON.parse(row.checklist || '[]'); } catch (e) { result.checklist = []; }
  try { result.media     = JSON.parse(row.media     || '[]'); } catch (e) { result.media     = []; }
  return result;
}

// ═══════════════════════════════════════════════════════════════════════════
// PROJECTS
// ═══════════════════════════════════════════════════════════════════════════

function handleGetProjects() {
  return getSheetData('Projects');
}

function handleSaveProject(body) {
  const project = body.project;
  if (!project?.id) throw new Error('Project ID required.');

  const sheet   = getSheet('Projects');
  const headers = getHeaders('Projects');
  const rowNum  = findRowById('Projects', project.id);

  const row = headers.map(h => project[h] !== undefined ? project[h] : '');

  if (rowNum === -1) {
    sheet.appendRow(row);
  } else {
    sheet.getRange(rowNum, 1, 1, headers.length).setValues([row]);
  }
  return { id: project.id, saved: true };
}

function handleDeleteProject(body) {
  const { id } = body;
  const rowNum = findRowById('Projects', id);
  if (rowNum !== -1) getSheet('Projects').deleteRow(rowNum);
  return { id, deleted: true };
}

// ═══════════════════════════════════════════════════════════════════════════
// USERS
// ═══════════════════════════════════════════════════════════════════════════

function handleGetUsers(body) {
  // Require admin role check via session — simplified here
  const users = getSheetData('Users');
  // Never return passwords
  return users.map(u => {
    const safe = { ...u };
    delete safe.password;
    return safe;
  });
}

function handleSaveUser(body) {
  const user = body.user;
  if (!user?.id) throw new Error('User ID required.');

  const sheet   = getSheet('Users');
  const headers = getHeaders('Users');
  const rowNum  = findRowById('Users', user.id);

  // Hash password if provided
  if (user.password) {
    user.password = hashPassword(user.password);
  } else if (rowNum !== -1) {
    // Keep existing password
    const existing = getSheetData('Users').find(u => u.id === user.id);
    user.password = existing?.password || '';
  }

  const row = headers.map(h => user[h] !== undefined ? user[h] : '');

  if (rowNum === -1) {
    sheet.appendRow(row);
  } else {
    sheet.getRange(rowNum, 1, 1, headers.length).setValues([row]);
  }
  return { id: user.id, saved: true };
}

function handleDeleteUser(body) {
  const { id } = body;
  const rowNum = findRowById('Users', id);
  if (rowNum !== -1) getSheet('Users').deleteRow(rowNum);
  return { id, deleted: true };
}

// ═══════════════════════════════════════════════════════════════════════════
// MEDIA / FILE UPLOAD → Google Drive
// ═══════════════════════════════════════════════════════════════════════════

function handleUploadMedia(body) {
  const { inspectionId, base64Data, filename, mimeType } = body;
  if (!base64Data) throw new Error('No file data.');

  const folder = getOrCreateDriveFolder(DRIVE_FOLDER_NAME + '/' + inspectionId);

  // Decode base64 (strip data URI prefix if present)
  const raw    = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
  const bytes  = Utilities.base64Decode(raw);
  const blob   = Utilities.newBlob(bytes, mimeType, filename);

  const file   = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  return {
    fileId:   file.getId(),
    filename: file.getName(),
    url:      file.getUrl(),
    viewUrl:  `https://drive.google.com/uc?id=${file.getId()}`,
  };
}

function saveMediaToDrive(inspectionId, mediaItems) {
  try {
    const folder = getOrCreateDriveFolder(DRIVE_FOLDER_NAME + '/' + inspectionId);
    mediaItems.forEach(item => {
      if (!item.base64 || item.driveUrl) return; // already saved
      try {
        const raw   = item.base64.includes(',') ? item.base64.split(',')[1] : item.base64;
        const bytes = Utilities.base64Decode(raw);
        const blob  = Utilities.newBlob(bytes, item.type || 'image/jpeg', item.name || 'photo.jpg');
        const file  = folder.createFile(blob);
        file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      } catch (e) {
        Logger.log('Media upload error for ' + item.name + ': ' + e.message);
      }
    });
  } catch (e) {
    Logger.log('Drive folder error: ' + e.message);
  }
}

function getOrCreateDriveFolder(path) {
  const parts  = path.split('/');
  let   folder = DriveApp.getRootFolder();
  parts.forEach(part => {
    const results = folder.getFoldersByName(part);
    if (results.hasNext()) {
      folder = results.next();
    } else {
      folder = folder.createFolder(part);
    }
  });
  return folder;
}

// ═══════════════════════════════════════════════════════════════════════════
// EMAIL — sends PDF as attachment
// ═══════════════════════════════════════════════════════════════════════════

function handleSendEmail(body) {
  const { to, subject, body: emailBody, pdfBase64, filename } = body;
  if (!to) throw new Error('Recipient email required.');

  const recipients = to.split(',').map(e => e.trim()).filter(Boolean);

  let options = { name: 'SiteInspect Pro' };

  if (pdfBase64) {
    const raw  = pdfBase64.includes(',') ? pdfBase64.split(',')[1] : pdfBase64;
    const blob = Utilities.newBlob(Utilities.base64Decode(raw), 'application/pdf', filename || 'inspection_report.pdf');
    options.attachments = [blob];
  }

  recipients.forEach(email => {
    MailApp.sendEmail(email, subject || 'Site Inspection Report', emailBody || '', options);
  });

  return { sent: true, recipients };
}

// ═══════════════════════════════════════════════════════════════════════════
// BATCH SYNC
// ═══════════════════════════════════════════════════════════════════════════

function handleSync(body) {
  const { items } = body;
  if (!items?.length) return { processed: 0 };

  const results = [];
  items.forEach(item => {
    try {
      let result;
      switch (item.type) {
        case 'saveInspection':   result = handleSaveInspection(item.payload); break;
        case 'deleteInspection': result = handleDeleteInspection(item.payload); break;
        case 'saveProject':      result = handleSaveProject(item.payload); break;
        case 'deleteProject':    result = handleDeleteProject(item.payload); break;
        case 'saveUser':         result = handleSaveUser(item.payload); break;
        case 'deleteUser':       result = handleDeleteUser(item.payload); break;
        case 'sendEmail':        result = handleSendEmail(item.payload); break;
        default: result = { error: 'Unknown type: ' + item.type };
      }
      results.push({ id: item.id, success: true, result });
    } catch (e) {
      results.push({ id: item.id, success: false, error: e.message });
    }
  });

  return { processed: results.length, results };
}

// ═══════════════════════════════════════════════════════════════════════════
// SHEET INITIALIZATION — Run this ONCE after creating the script
// ═══════════════════════════════════════════════════════════════════════════

function initializeSheets() {
  const ss = getSpreadsheet();

  // ── Users sheet ──────────────────────────────────────────────────────────
  setupSheet(ss, 'Users', [
    'id', 'name', 'username', 'password', 'email', 'role', 'active', 'createdAt'
  ]);

  // ── Projects sheet ───────────────────────────────────────────────────────
  setupSheet(ss, 'Projects', [
    'id', 'name', 'client', 'location', 'status', 'desc', 'createdAt', 'createdBy'
  ]);

  // ── Inspections sheet ────────────────────────────────────────────────────
  setupSheet(ss, 'Inspections', [
    'id', 'projectId', 'type', 'location', 'inspector', 'datetime', 'status',
    'notes', 'lat', 'lng', 'checklist', 'media',
    'sigInspector', 'sigClient', 'sigInspectorName', 'sigClientName',
    'createdBy', 'createdAt', 'updatedAt', 'syncStatus'
  ]);

  // ── Config sheet ─────────────────────────────────────────────────────────
  setupSheet(ss, 'Config', ['key', 'value']);

  // Insert default admin user
  const usersSheet = ss.getSheetByName('Users');
  if (usersSheet.getLastRow() < 2) {
    usersSheet.appendRow([
      generateId(), 'Administrator', 'admin',
      hashPassword('admin123'), 'admin@company.com',
      'admin', true, new Date().toISOString()
    ]);
    usersSheet.appendRow([
      generateId(), 'Site Supervisor', 'supervisor',
      hashPassword('super123'), 'supervisor@company.com',
      'supervisor', true, new Date().toISOString()
    ]);
    usersSheet.appendRow([
      generateId(), 'Inspector One', 'inspector',
      hashPassword('inspect123'), 'inspector@company.com',
      'inspector', true, new Date().toISOString()
    ]);
  }

  // Default project
  const projectsSheet = ss.getSheetByName('Projects');
  if (projectsSheet.getLastRow() < 2) {
    projectsSheet.appendRow([
      generateId(), 'Demo Project', 'Demo Client',
      '123 Main Street', 'active', 'Sample project for demonstration',
      new Date().toISOString(), 'admin'
    ]);
  }

  SpreadsheetApp.getUi().alert(
    '✅ SiteInspect Pro sheets initialized!\n\n' +
    'Default users created:\n' +
    '  admin / admin123 (Admin)\n' +
    '  supervisor / super123 (Supervisor)\n' +
    '  inspector / inspect123 (Inspector)\n\n' +
    'Please change all passwords after first login!'
  );
}

function setupSheet(ss, name, headers) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }

  // Only write headers if sheet is empty
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);

    // Style header row
    const headerRange = sheet.getRange(1, 1, 1, headers.length);
    headerRange.setBackground('#0f2027')
               .setFontColor('#ffffff')
               .setFontWeight('bold')
               .setFontSize(10);

    // Freeze header
    sheet.setFrozenRows(1);

    // Auto-resize
    headers.forEach((_, i) => sheet.autoResizeColumn(i + 1));
  }
  return sheet;
}

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// ═══════════════════════════════════════════════════════════════════════════
// UTILITY: trigger to backup data to Drive JSON daily
// ═══════════════════════════════════════════════════════════════════════════

function dailyBackup() {
  try {
    const data = {
      inspections: getSheetData('Inspections'),
      projects:    getSheetData('Projects'),
      timestamp:   new Date().toISOString(),
    };

    const blob   = Utilities.newBlob(JSON.stringify(data, null, 2), 'application/json',
      `backup_${new Date().toISOString().slice(0, 10)}.json`);
    const folder = getOrCreateDriveFolder(DRIVE_FOLDER_NAME + '/Backups');
    folder.createFile(blob);

    // Remove backups older than 30 days
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 30);
    const files = folder.getFiles();
    while (files.hasNext()) {
      const f = files.next();
      if (f.getDateCreated() < cutoff) f.setTrashed(true);
    }
  } catch (e) {
    Logger.log('Backup error: ' + e.message);
  }
}

// ── Set up daily backup trigger (run this once manually) ──────────────────
function createDailyBackupTrigger() {
  ScriptApp.newTrigger('dailyBackup')
    .timeBased()
    .everyDays(1)
    .atHour(2)
    .create();
  Logger.log('Daily backup trigger created.');
}
