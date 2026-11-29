import { formatInr } from '../engine/eligibilityEngine';
import { LanguageCode, SchemeEvaluation } from '../types';
import { DocCheckStatus, NormalizedDoc } from './documentChecklist';

export const CSC_LOCATOR_URL =
  'https://www.google.com/maps/search/?api=1&query=CSC+e-Sevai+centre+near+me';

export interface SlipParams {
  citizenName?: string;
  topSchemes: SchemeEvaluation[];
  docs: NormalizedDoc[];
  docStatus: Record<string, DocCheckStatus>;
  lang: LanguageCode;
}

const SLIP_LABELS: Partial<
  Record<
    LanguageCode,
    {
      title: string;
      schemesHeading: string;
      readyHeading: string;
      arrangeHeading: string;
      cscNote: string;
      footer: string;
    }
  >
> = {
  en: {
    title: 'VaaniSetu — Application Readiness Summary',
    schemesHeading: 'Top Matched Schemes',
    readyHeading: 'Ready Documents',
    arrangeHeading: 'Documents to Arrange',
    cscNote: 'Arrange missing documents at your nearest CSC / e-Sevai / MeeSeva centre.',
    footer: 'Generated via deterministic eligibility rules. Verify final criteria on official portal.'
  },
  ta: {
    title: 'VaaniSetu — விண்ணப்பத் தயார்நிலை சுருக்கம்',
    schemesHeading: 'பொருந்தும் சிறந்த திட்டங்கள்',
    readyHeading: 'தயாராக உள்ள ஆவணங்கள்',
    arrangeHeading: 'ஏற்பாடு செய்ய வேண்டிய ஆவணங்கள்',
    cscNote: 'விடுபட்ட ஆவணங்களை அருகிலுள்ள e-Sevai / CSC மையத்தில் பெறவும்.',
    footer: 'நிர்ணயிக்கப்பட்ட தகுதி விதிகளின் அடிப்படையில் உருவாக்கப்பட்டது. அதிகாரப்பூர்வ தளத்தில் சரிபார்க்கவும்.'
  },
  hi: {
    title: 'VaaniSetu — आवेदन तैयारी सारांश',
    schemesHeading: 'शीर्ष उपयुक्त योजनाएं',
    readyHeading: 'तैयार दस्तावेज़',
    arrangeHeading: 'बनवाने योग्य दस्तावेज़',
    cscNote: 'अधूरे दस्तावेज़ नज़दीकी CSC / तहसील केंद्र से बनवाएं।',
    footer: 'नियमित पात्रता नियमों द्वारा तैयार। अंतिम विवरण आधिकारिक पोर्टल पर जांचें।'
  }
};

function getLabels(lang: LanguageCode) {
  return SLIP_LABELS[lang] || SLIP_LABELS.en!;
}

/**
 * Formats a clean WhatsApp handoff URL (`https://wa.me/?text=...`)
 * with Top 3 matched schemes, official links, and Ready/Missing documents.
 */
export function buildWhatsAppShareUrl(params: SlipParams): string {
  const { topSchemes, docs, docStatus, lang } = params;
  const labels = getLabels(lang);
  const readyDocs = docs.filter((d) => docStatus[d.key] === 'ready');
  const missingDocs = docs.filter((d) => docStatus[d.key] === 'missing');

  const lines: string[] = [`*${labels.title}*`, ''];

  lines.push(`*${labels.schemesHeading}:*`);
  topSchemes.slice(0, 3).forEach((ev, idx) => {
    const fee = ev.scheme.officialFee || '₹0 (Free)';
    const helpline = ev.scheme.helpline || '1800-11-0001';
    lines.push(
      `${idx + 1}. ${ev.scheme.name} (${formatInr(ev.scheme.annualBenefitInr)}/yr) | Fee: ${fee} | Helpline: ${helpline} — ${ev.scheme.officialUrl}`
    );
  });

  lines.push('');
  lines.push(`✓ *${labels.readyHeading}:*`);
  if (readyDocs.length > 0) {
    readyDocs.forEach((d) => lines.push(`• ${d.label}`));
  } else {
    lines.push('• None confirmed yet');
  }

  lines.push('');
  lines.push(`⚠ *${labels.arrangeHeading}:*`);
  if (missingDocs.length > 0) {
    missingDocs.forEach((d) => lines.push(`• ${d.label}`));
    lines.push(labels.cscNote);
  } else {
    lines.push('• All essential documents ready!');
  }

  return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Opens a clean, print-ready e-Sevai / CSC Application Readiness Slip
 * in a new window and triggers `window.print()`.
 */
export function openPrintableESevaiSlip(params: SlipParams): boolean {
  if (typeof window === 'undefined') return false;
  const win = window.open('', '_blank', 'noopener,noreferrer,width=820,height=900');
  if (!win) return false;

  const { citizenName, topSchemes, docs, docStatus, lang } = params;
  const labels = getLabels(lang);
  const enLabels = SLIP_LABELS.en!;
  const readyDocs = docs.filter((d) => docStatus[d.key] === 'ready');
  const missingDocs = docs.filter((d) => docStatus[d.key] === 'missing');
  const dateStr = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });

  const schemesHtml = topSchemes
    .slice(0, 3)
    .map(
      (ev, i) => `
      <tr>
        <td>${i + 1}</td>
        <td><strong>${escapeHtml(ev.scheme.name)}</strong><br/><span class="muted">${escapeHtml(ev.scheme.benefitSummary)}</span><br/><span class="mono small">Fee: ${escapeHtml(ev.scheme.officialFee || '₹0 (Free)')} • Helpline: ${escapeHtml(ev.scheme.helpline || '1800-11-0001')}</span></td>
        <td class="mono">${escapeHtml(formatInr(ev.scheme.annualBenefitInr))}/yr</td>
        <td class="mono small">${escapeHtml(ev.scheme.officialUrl)}</td>
      </tr>`
    )
    .join('');

  const html = `<!doctype html>
<html lang="${escapeHtml(lang)}">
<head>
  <meta charset="utf-8" />
  <title>VaaniSetu — e-Sevai / CSC Application Readiness Slip</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #141413; margin: 28px; line-height: 1.45; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #141413; padding-bottom: 12px; margin-bottom: 18px; }
    h1 { font-size: 20px; margin: 0 0 4px; }
    .sub { font-size: 13px; color: #57534E; margin: 0; }
    .meta { text-align: right; font-size: 12px; color: #57534E; }
    .mono { font-family: ui-monospace, SFMono-Regular, monospace; }
    .small { font-size: 11px; word-break: break-all; }
    .muted { font-size: 12px; color: #57534E; }
    h2 { font-size: 13px; text-transform: uppercase; letter-spacing: 0.06em; margin: 18px 0 8px; color: #141413; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { border: 1px solid #E5E0D5; padding: 8px 10px; text-align: left; vertical-align: top; }
    th { background: #FAF8F4; font-size: 11px; text-transform: uppercase; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 16px; }
    .box { border: 1px solid #E5E0D5; border-radius: 8px; padding: 12px 14px; }
    .box-ready { border-color: #157A54; background: #F4FBF8; }
    .box-missing { border-color: #C87A14; background: #FFFBF4; }
    ul { margin: 8px 0 0; padding-left: 18px; font-size: 13px; }
    li { margin-bottom: 4px; }
    .footer { margin-top: 24px; padding-top: 10px; border-top: 1px dashed #D6D0C4; font-size: 11px; color: #57534E; }
    @media print { body { margin: 12mm; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>VaaniSetu — e-Sevai / CSC Application Readiness Slip</h1>
      ${lang !== 'en' ? `<p class="sub">${escapeHtml(labels.title)}</p>` : ''}
      ${citizenName ? `<p class="sub">Applicant: <strong>${escapeHtml(citizenName)}</strong></p>` : ''}
    </div>
    <div class="meta">
      <div>Date: <strong>${escapeHtml(dateStr)}</strong></div>
      <div class="mono">Language: ${escapeHtml(lang.toUpperCase())}</div>
    </div>
  </div>

  <h2>${escapeHtml(enLabels.schemesHeading)}${lang !== 'en' ? ` · ${escapeHtml(labels.schemesHeading)}` : ''}</h2>
  <table>
    <thead>
      <tr>
        <th>#</th>
        <th>Scheme &amp; Benefit</th>
        <th>Amount</th>
        <th>Official Portal</th>
      </tr>
    </thead>
    <tbody>${schemesHtml}</tbody>
  </table>

  <div class="grid">
    <div class="box box-ready">
      <strong>✓ ${escapeHtml(enLabels.readyHeading)}${lang !== 'en' ? ` / ${escapeHtml(labels.readyHeading)}` : ''}</strong>
      <ul>
        ${
          readyDocs.length > 0
            ? readyDocs.map((d) => `<li>✓ ${escapeHtml(d.label)}</li>`).join('')
            : '<li>None confirmed yet</li>'
        }
      </ul>
    </div>
    <div class="box box-missing">
      <strong>✗ ${escapeHtml(enLabels.arrangeHeading)}${lang !== 'en' ? ` / ${escapeHtml(labels.arrangeHeading)}` : ''}</strong>
      <ul>
        ${
          missingDocs.length > 0
            ? missingDocs.map((d) => `<li>✗ ${escapeHtml(d.label)}</li>`).join('')
            : '<li>All essential documents ready!</li>'
        }
      </ul>
    </div>
  </div>

  <div class="footer">
    ${escapeHtml(enLabels.footer)}${lang !== 'en' ? `<br/>${escapeHtml(labels.footer)}` : ''}
  </div>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  win.print();
  return true;
}

/**
 * Formats a concise, structured plain-text summary for 1-tap CSC / Portal operator intake.
 */
export function formatCscOperatorText(params: SlipParams): string {
  const { citizenName, topSchemes, docs, docStatus, lang } = params;
  const readyDocs = docs.filter((d) => docStatus[d.key] === 'ready');
  const missingDocs = docs.filter((d) => docStatus[d.key] === 'missing');

  const lines: string[] = [
    'VAANISETU — CSC / PORTAL INTAKE SUMMARY',
    `Applicant: ${citizenName || 'Citizen Applicant'} | Language: ${lang.toUpperCase()}`,
    '',
    'MATCHED SCHEMES:'
  ];

  topSchemes.slice(0, 3).forEach((ev, idx) => {
    const fee = ev.scheme.officialFee || '₹0 (Free)';
    const helpline = ev.scheme.helpline || '1800-11-0001';
    lines.push(
      `${idx + 1}. ${ev.scheme.name} (${formatInr(ev.scheme.annualBenefitInr)}/yr) | Fee: ${fee} | Helpline: ${helpline} | ${ev.scheme.officialUrl}`
    );
  });

  lines.push('');
  lines.push(
    `READY DOCUMENTS (${readyDocs.length}): ${
      readyDocs.length > 0 ? readyDocs.map((d) => d.label).join(', ') : 'None confirmed'
    }`
  );
  lines.push(
    `MISSING DOCUMENTS (${missingDocs.length}): ${
      missingDocs.length > 0 ? missingDocs.map((d) => d.label).join(', ') : 'None'
    }`
  );

  return lines.join('\n');
}

