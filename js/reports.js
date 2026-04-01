/**
 * SiteInspect Pro — PDF Report Generator
 * Uses jsPDF to generate inspection reports from template.
 */

const Reports = (() => {

  const COLORS = {
    navy:    [15, 32, 39],
    orange:  [244, 129, 31],
    green:   [25, 135, 84],
    red:     [220, 53, 69],
    grey:    [108, 122, 138],
    light:   [240, 244, 248],
    white:   [255, 255, 255],
    black:   [26, 37, 53],
  };

  async function generatePDF(inspectionId, template) {
    const id     = inspectionId || document.getElementById('report-inspection').value;
    const tmpl   = template     || document.getElementById('report-template').value;
    if (!id) { App.toast('Please select an inspection.', 'warning'); return null; }

    const insp     = Inspections.getById(id) || await DB.get('inspections', id);
    if (!insp) { App.toast('Inspection not found.', 'danger'); return null; }

    const projects = JSON.parse(localStorage.getItem(Config.KEYS.PROJECTS) || '[]');
    const project  = projects.find(p => p.id === insp.projectId) || {};
    const settings = Config.getSettings();
    const company  = settings.company || localStorage.getItem(Config.KEYS.COMPANY) || 'SiteInspect Pro';

    const { jsPDF } = window.jspdf;
    const doc  = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
    const pw   = doc.internal.pageSize.getWidth();   // 210
    const ph   = doc.internal.pageSize.getHeight();  // 297
    let y = 0;

    // ── COVER / HEADER ────────────────────────────────────────────────────
    // Navy header band
    doc.setFillColor(...COLORS.navy);
    doc.rect(0, 0, pw, 42, 'F');

    // Orange accent strip
    doc.setFillColor(...COLORS.orange);
    doc.rect(0, 42, pw, 4, 'F');

    // Company name
    doc.setTextColor(...COLORS.white);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.text(company, 14, 16);

    // Report title
    doc.setFontSize(11);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...COLORS.orange);
    doc.text('SITE INSPECTION REPORT', 14, 27);

    // Report ID + date (top right)
    doc.setTextColor(180, 200, 220);
    doc.setFontSize(8);
    doc.text(`Report ID: ${insp.id.slice(-8).toUpperCase()}`, pw - 14, 16, { align: 'right' });
    doc.text(`Generated: ${new Date().toLocaleString()}`, pw - 14, 22, { align: 'right' });

    y = 54;

    // ── SUMMARY BOX ───────────────────────────────────────────────────────
    doc.setFillColor(...COLORS.light);
    doc.roundedRect(10, y, pw - 20, 48, 3, 3, 'F');

    const col1x = 14, col2x = pw / 2 + 5;
    const infoRows = [
      ['Project',   project.name || '—',                  'Inspector', insp.inspector || '—'],
      ['Type',      capitalize(insp.type || '—'),          'Date',      insp.datetime ? new Date(insp.datetime).toLocaleDateString() : '—'],
      ['Location',  insp.location || '—',                 'Status',    capitalize(insp.status || '—')],
      ['Client',    project.client || '—',                'GPS',       insp.lat ? `${insp.lat}, ${insp.lng}` : '—'],
    ];

    let iy = y + 8;
    infoRows.forEach(([l1, v1, l2, v2]) => {
      doc.setFontSize(7.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...COLORS.grey);
      doc.text(l1.toUpperCase(), col1x, iy);
      doc.text(l2.toUpperCase(), col2x, iy);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...COLORS.black);
      doc.text(v1, col1x + 28, iy);
      doc.text(v2, col2x + 20, iy);
      iy += 10;
    });

    y += 54;

    // ── NOTES ─────────────────────────────────────────────────────────────
    if (insp.notes) {
      y += 6;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(...COLORS.navy);
      doc.text('Description / Notes', 14, y);
      y += 5;
      doc.setFillColor(...COLORS.light);
      const noteLines = doc.splitTextToSize(insp.notes, pw - 28);
      const noteH = noteLines.length * 5 + 6;
      doc.rect(10, y, pw - 20, noteH, 'F');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(...COLORS.black);
      doc.text(noteLines, 14, y + 5);
      y += noteH + 4;
    }

    // ── CHECKLIST ─────────────────────────────────────────────────────────
    if (insp.checklist?.length) {
      y = sectionHeader(doc, 'Inspection Checklist', y, pw, ph);

      // Summary bar
      const summary = {
        pass: insp.checklist.filter(c => c.result === 'pass').length,
        fail: insp.checklist.filter(c => c.result === 'fail').length,
        na:   insp.checklist.filter(c => c.result === 'na').length,
      };
      const total = insp.checklist.length;

      doc.setFontSize(8.5);
      [
        ['Pass', summary.pass, COLORS.green],
        ['Fail', summary.fail, COLORS.red],
        ['N/A',  summary.na,   COLORS.grey],
      ].forEach(([label, count, color], i) => {
        const bx = 14 + i * 44;
        doc.setFillColor(...color);
        doc.roundedRect(bx, y, 38, 10, 2, 2, 'F');
        doc.setTextColor(...COLORS.white);
        doc.setFont('helvetica', 'bold');
        doc.text(`${label}: ${count}/${total}`, bx + 19, y + 6.5, { align: 'center' });
      });
      y += 16;

      // Items
      insp.checklist.forEach((item, idx) => {
        if (y > ph - 30) { doc.addPage(); y = 20; }

        const bg = idx % 2 === 0 ? [248, 250, 252] : COLORS.white;
        doc.setFillColor(...bg);
        doc.rect(10, y, pw - 20, 12, 'F');

        // Result icon
        const rColor = item.result === 'pass' ? COLORS.green : item.result === 'fail' ? COLORS.red : COLORS.grey;
        doc.setFillColor(...rColor);
        doc.roundedRect(12, y + 2, 14, 8, 2, 2, 'F');
        doc.setTextColor(...COLORS.white);
        doc.setFontSize(7);
        doc.setFont('helvetica', 'bold');
        doc.text((item.result || 'N/A').toUpperCase(), 19, y + 7.2, { align: 'center' });

        // Item text
        doc.setTextColor(...COLORS.black);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        const textLines = doc.splitTextToSize(item.text || '', pw - 50);
        doc.text(textLines, 30, y + 5.5);

        if (item.note) {
          y += 10;
          doc.setFontSize(7.5);
          doc.setTextColor(...COLORS.grey);
          doc.setFont('helvetica', 'italic');
          doc.text(`Note: ${item.note}`, 30, y + 3);
          y += 5;
        } else {
          y += 14;
        }
      });
    }

    // ── PHOTOS ────────────────────────────────────────────────────────────
    const photos = (insp.media || []).filter(m => m.thumbnail && m.type?.startsWith('image/'));
    if (photos.length && tmpl !== 'summary') {
      if (y > ph - 60) { doc.addPage(); y = 20; }
      y = sectionHeader(doc, 'Photos & Attachments', y, pw, ph);

      const imgW = (pw - 28) / 3;
      const imgH = imgW * 0.75;
      let col = 0;
      let rowY = y;

      photos.forEach((photo) => {
        if (col === 3) { col = 0; rowY += imgH + 4; }
        if (rowY + imgH > ph - 20) { doc.addPage(); rowY = 20; col = 0; }

        const ix = 14 + col * (imgW + 3);
        try {
          const format = photo.type === 'image/png' ? 'PNG' : 'JPEG';
          doc.addImage(photo.thumbnail, format, ix, rowY, imgW, imgH);
          doc.setFontSize(6);
          doc.setTextColor(...COLORS.grey);
          doc.text(photo.name?.slice(0, 20) || '', ix, rowY + imgH + 2.5);
        } catch (e) {}
        col++;
      });
      y = rowY + imgH + 8;
    }

    // ── SIGNATURES ────────────────────────────────────────────────────────
    if (insp.sigInspector || insp.sigClient) {
      if (y > ph - 60) { doc.addPage(); y = 20; }
      y = sectionHeader(doc, 'Signatures', y, pw, ph);

      const sigW = (pw - 28) / 2;
      const sigH = 28;

      [['inspector', insp.sigInspector, insp.sigInspectorName],
       ['client',    insp.sigClient,    insp.sigClientName]].forEach(([label, data, name], i) => {
        const sx = 14 + i * (sigW + 4);
        if (data) {
          doc.setDrawColor(...COLORS.navy);
          doc.rect(sx, y, sigW, sigH);
          try { doc.addImage(data, 'PNG', sx + 2, y + 2, sigW - 4, sigH - 4); } catch (e) {}
        } else {
          doc.setFillColor(...COLORS.light);
          doc.rect(sx, y, sigW, sigH, 'F');
        }
        doc.setFontSize(7.5);
        doc.setTextColor(...COLORS.grey);
        doc.setFont('helvetica', 'bold');
        doc.text(label === 'inspector' ? 'INSPECTOR SIGNATURE' : 'CLIENT SIGNATURE', sx + sigW / 2, y + sigH + 4, { align: 'center' });
        if (name) {
          doc.setFont('helvetica', 'normal');
          doc.text(name, sx + sigW / 2, y + sigH + 8.5, { align: 'center' });
        }
      });
      y += sigH + 14;
    }

    // ── FOOTER on each page ───────────────────────────────────────────────
    const totalPages = doc.internal.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
      doc.setPage(p);
      doc.setFillColor(...COLORS.navy);
      doc.rect(0, ph - 10, pw, 10, 'F');
      doc.setTextColor(160, 190, 210);
      doc.setFontSize(7);
      doc.setFont('helvetica', 'normal');
      doc.text(`${company} · Site Inspection Report`, 14, ph - 4);
      doc.text(`Page ${p} of ${totalPages}`, pw - 14, ph - 4, { align: 'right' });
    }

    return doc;
  }

  function sectionHeader(doc, title, y, pw, ph) {
    if (y > ph - 40) { doc.addPage(); y = 20; }
    y += 6;
    doc.setFillColor(...COLORS.navy);
    doc.rect(10, y, pw - 20, 10, 'F');
    doc.setFillColor(...COLORS.orange);
    doc.rect(10, y, 3, 10, 'F');
    doc.setTextColor(...COLORS.white);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text(title.toUpperCase(), 17, y + 6.8);
    return y + 16;
  }

  function capitalize(s) {
    return (s || '').replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  }

  async function quickGenerate(id) {
    App.toast('Generating PDF...', 'info');
    try {
      const doc = await generatePDF(id, 'standard');
      if (!doc) return;
      const insp = Inspections.getById(id);
      doc.save(`inspection_${id.slice(-8)}_${Date.now()}.pdf`);
      App.toast('PDF downloaded!', 'success');
    } catch (e) {
      App.toast('PDF error: ' + e.message, 'danger');
    }
  }

  async function generatePDFPage() {
    App.toast('Generating PDF...', 'info');
    try {
      const doc = await generatePDF();
      if (!doc) return;
      doc.save(`inspection_report_${Date.now()}.pdf`);
      App.toast('PDF downloaded!', 'success');
    } catch (e) {
      App.toast('PDF error: ' + e.message, 'danger');
    }
  }

  async function emailPDF() {
    const id = document.getElementById('report-inspection').value;
    if (!id) { App.toast('Select an inspection first.', 'warning'); return; }

    const insp     = Inspections.getById(id);
    const projects = JSON.parse(localStorage.getItem(Config.KEYS.PROJECTS) || '[]');
    const project  = projects.find(p => p.id === insp?.projectId) || {};
    const settings = Config.getSettings();

    const emailModal = new bootstrap.Modal(document.getElementById('email-modal'));
    document.getElementById('email-to').value      = settings.email || '';
    document.getElementById('email-subject').value = `Site Inspection Report — ${project.name || '—'} — ${new Date().toLocaleDateString()}`;
    document.getElementById('email-body').value    =
      `Please find attached the site inspection report for ${project.name || 'the project'}.\n\nInspector: ${insp?.inspector || '—'}\nDate: ${insp?.datetime ? new Date(insp.datetime).toLocaleDateString() : '—'}\n\nRegards,\n${Auth.currentUser()?.name || Auth.currentUser()?.username || ''}`;
    emailModal.show();

    // Store current inspection id for sendEmail
    document.getElementById('email-modal').dataset.inspId = id;
  }

  async function sendEmail() {
    const id      = document.getElementById('email-modal').dataset.inspId;
    const to      = document.getElementById('email-to').value.trim();
    const subject = document.getElementById('email-subject').value.trim();
    const body    = document.getElementById('email-body').value.trim();

    if (!to) { App.toast('Enter recipient email.', 'warning'); return; }

    App.toast('Generating PDF for email...', 'info');

    try {
      const doc = await generatePDF(id, 'standard');
      if (!doc) return;

      const pdfBase64 = doc.output('datauristring').split(',')[1];
      const filename  = `inspection_${id.slice(-8)}.pdf`;

      if (!navigator.onLine) {
        Queue.add('sendEmail', { to, subject, body, pdfBase64, filename });
        App.toast('Email queued — will send when online.', 'warning');
      } else {
        await API.sendEmail(to, subject, body, pdfBase64, filename);
        App.toast('Report emailed successfully!', 'success');
      }

      bootstrap.Modal.getInstance(document.getElementById('email-modal'))?.hide();
    } catch (e) {
      App.toast('Email failed: ' + e.message, 'danger');
    }
  }

  return { generatePDF, generatePDFPage, quickGenerate, emailPDF, sendEmail };
})();
