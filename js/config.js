/**
 * SiteInspect Pro — Central Configuration
 * ─────────────────────────────────────────
 * Update ONLY this file to change the backend endpoint.
 * The rest of the app reads Config.API_URL automatically.
 */

const Config = {

  // ── BACKEND ENDPOINT ─────────────────────────────────────────────────────
  // Paste your Google Apps Script deployment URL here.
  // Format: https://script.google.com/macros/s/SCRIPT_ID/exec
  API_URL: localStorage.getItem('si_api_url') || 'https://script.google.com/macros/s/AKfycbw0lcpRwHiKkbl6vBheHIVyXVbaEKTSP7Y7vRRNM7134C-lAvi_1Mj28kKY_8D7wtjx/exec',

  // ── APP SETTINGS ─────────────────────────────────────────────────────────
  APP_NAME:    'SiteInspect Pro',
  APP_VERSION: '2.0.0',

  // ── CACHE KEYS ────────────────────────────────────────────────────────────
  KEYS: {
    SESSION:      'si_session',
    INSPECTIONS:  'si_inspections',
    PROJECTS:     'si_projects',
    USERS:        'si_users',
    QUEUE:        'si_queue',
    SETTINGS:     'si_settings',
    API_URL:      'si_api_url',
    COMPANY:      'si_company',
    LOGO:         'si_logo',
    EMAIL:        'si_email',
  },

  // ── IMAGE COMPRESSION ─────────────────────────────────────────────────────
  IMAGE: {
    MAX_WIDTH:   1280,
    MAX_HEIGHT:  1280,
    QUALITY:     0.75,   // JPEG quality 0-1
    FORMAT:      'image/jpeg',
  },

  // ── CHECKLIST TEMPLATES ───────────────────────────────────────────────────
  CHECKLISTS: {
    safety: [
      'PPE worn by all workers on site',
      'Hazard signs and barricades in place',
      'First aid kit accessible and stocked',
      'Fire extinguisher accessible and in date',
      'Emergency evacuation route posted',
      'Scaffolding properly erected and inspected',
      'Fall protection systems installed',
      'Electrical hazards identified and controlled',
      'Heavy machinery operated by certified personnel',
      'Waste disposed of correctly',
    ],
    quality: [
      'Materials meet specification requirements',
      'Work completed per approved drawings',
      'Tolerances within acceptable range',
      'Surface finishes meet standard',
      'Joints and connections properly sealed',
      'Structural elements correctly aligned',
      'All defects from previous inspection resolved',
      'Documentation and records up to date',
    ],
    progress: [
      'Work on schedule per programme',
      'Resource allocation adequate',
      'Deliverables for this period completed',
      'Outstanding issues documented',
      'Client sign-off obtained where required',
      'As-built drawings updated',
    ],
    environmental: [
      'Spill containment measures in place',
      'Dust suppression measures active',
      'Noise levels within permitted limits',
      'Drainage and runoff controlled',
      'Waste separation and recycling in place',
      'Environmental monitoring records current',
    ],
    structural: [
      'Foundations dimensionally correct',
      'Reinforcement placement checked',
      'Concrete pour records verified',
      'Load-bearing walls correctly positioned',
      'Roof structure properly braced',
      'Expansion joints installed correctly',
    ],
    fire: [
      'Smoke detectors installed and operational',
      'Sprinkler system tested',
      'Fire doors self-closing and unobstructed',
      'Exit signs illuminated',
      'Fire alarm panel functional',
      'Hose reels accessible',
    ],
    electrical: [
      'Cabling installed per drawings',
      'Earthing/bonding complete',
      'Circuit breakers correctly rated',
      'Switchboard labelled correctly',
      'Insulation resistance test passed',
      'RCD protection installed',
    ],
    plumbing: [
      'Pipe routing per drawings',
      'Pressure test passed',
      'Fixtures correctly installed',
      'Hot water system set to correct temperature',
      'Drainage falls correct',
      'Access panels provided',
    ],
    general: [
      'Site access and housekeeping acceptable',
      'Previous defects addressed',
      'Work matching approved scope',
      'Subcontractor coordination satisfactory',
    ],
  },

  // ── HELPER: get resolved API URL ─────────────────────────────────────────
  getApiUrl() {
    return localStorage.getItem(this.KEYS.API_URL) || this.API_URL;
  },

  setApiUrl(url) {
    this.API_URL = url;
    localStorage.setItem(this.KEYS.API_URL, url);
  },

  getSettings() {
    const raw = localStorage.getItem(this.KEYS.SETTINGS);
    return raw ? JSON.parse(raw) : {};
  },

  saveSettings(settings) {
    localStorage.setItem(this.KEYS.SETTINGS, JSON.stringify(settings));
  },
};
