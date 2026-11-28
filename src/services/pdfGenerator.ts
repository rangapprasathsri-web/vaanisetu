import { jsPDF } from 'jspdf';
import {
  CitizenPersona,
  CitizenProfile,
  SchemeEvaluation,
  ScreenedCitizenRecord,
  ScreeningCategory
} from '../types';

function pdfSafe(value: string): string {
  return value
    .replace(/₹/g, 'Rs. ')
    .replace(/–|—/g, '-')
    .replace(/≤/g, '<=')
    .replace(/≥/g, '>=')
    .replace(/✓/g, '[OK]')
    .replace(/✗/g, '[X]')
    .replace(/[^\x20-\x7E]/g, '')
    .trim();
}

function pdfInr(amount: number | null): string {
  if (amount === null) return 'Not Provided';
  return `Rs. ${new Intl.NumberFormat('en-IN').format(amount)}`;
}

function drawHeader(doc: jsPDF, title: string, subtitle: string): number {
  doc.setFillColor(12, 20, 48);
  doc.rect(0, 0, 210, 34, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text('VaaniSetu - Universal Civic & Inclusive Education Bridge', 14, 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(167, 243, 208);
  doc.text(pdfSafe(title), 14, 22);

  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  doc.text(pdfSafe(subtitle), 14, 28);

  doc.setTextColor(15, 23, 42);
  return 44;
}

function drawFooter(doc: jsPDF, verifiedAt: string): void {
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.line(14, 282, 196, 282);
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Generated offline-first by VaaniSetu Deterministic Rules Engine | Verified: ${verifiedAt}`,
      14,
      288
    );
    doc.text(`Page ${i} of ${pageCount}`, 180, 288);
  }
}

function buildRowsForCategory(
  profile: CitizenProfile,
  category: ScreeningCategory
): Array<[string, string]> {
  if (category === 'farmer') {
    return [
      ['Farmer Name', profile.citizenName || 'Not Provided'],
      ['State / UT', profile.state || 'Not Provided'],
      ['Landholding (Acres)', profile.landholdingAcres !== null ? `${profile.landholdingAcres} acres` : 'Not Provided'],
      ['Primary Crop', profile.cropType || 'Not Provided'],
      ['Annual Household Income', pdfInr(profile.familyIncome)]
    ];
  }

  if (category === 'artisan') {
    return [
      ['Artisan / Owner Name', profile.citizenName || 'Not Provided'],
      ['Trade / Business Type', profile.tradeType || 'Not Provided'],
      ['Age', profile.age !== null ? `${profile.age} years` : 'Not Provided'],
      ['State / UT', profile.state || 'Not Provided'],
      [
        'Family Member in Govt Service',
        profile.familyInGovtService === null
          ? 'Not Specified'
          : profile.familyInGovtService
            ? 'Yes'
            : 'No'
      ],
      ['Annual Income', pdfInr(profile.familyIncome)]
    ];
  }

  if (category === 'startup') {
    return [
      ['Applicant Name', profile.citizenName || 'Not Provided'],
      ['Domain / Skill Sector', profile.sector || 'Not Provided'],
      ['Age', profile.age !== null ? `${profile.age} years` : 'Not Provided'],
      ['State / UT', profile.state || 'Not Provided'],
      ['Annual Income', pdfInr(profile.familyIncome)]
    ];
  }

  if (category === 'general') {
    return [
      ['Citizen Name', profile.citizenName || 'Not Provided'],
      ['State / UT', profile.state || 'Not Provided'],
      ['Age', profile.age !== null ? `${profile.age} years` : 'Not Provided'],
      ['Annual Household Income', pdfInr(profile.familyIncome)]
    ];
  }

  return [
    ['Student Name', profile.citizenName || 'Not Provided'],
    ['Course / Class', profile.courseLabel || profile.course || 'Not Provided'],
    ['State / Domicile', profile.state || 'Not Provided'],
    ['Annual Family Income', pdfInr(profile.familyIncome)],
    ['Social Category', profile.category || 'Not Provided'],
    ['Last Exam Marks', profile.marksPercent !== null ? `${profile.marksPercent}%` : 'Not Provided'],
    ['Gender', profile.gender || 'Not Provided'],
    ['Govt / Aided School (6-12)', profile.govtSchool === true ? 'Yes' : 'Not Specified'],
    ['First-Generation Learner', profile.firstGeneration === true ? 'Yes' : 'Not Specified']
  ];
}

export function generatePersonaPdf(options: {
  persona: CitizenPersona;
  counselorCategory: ScreeningCategory;
  profile: CitizenProfile;
  evaluations: SchemeEvaluation[];
  counselorQueue: ScreenedCitizenRecord[];
}): void {
  const { persona, counselorCategory, profile, evaluations, counselorQueue } = options;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const timestamp = new Date().toLocaleString('en-IN');

  if (persona === 'counselor') {
    const records: ScreenedCitizenRecord[] =
      counselorQueue.length > 0
        ? counselorQueue
        : [
            {
              id: 'current',
              screenedAt: Date.now(),
              category: counselorCategory,
              profile,
              eligibleCount: evaluations.filter((e) => e.status === 'eligible').length,
              almostEligibleCount: evaluations.filter((e) => e.status === 'almost_eligible').length,
              topSchemes: evaluations
                .filter((e) => e.status === 'eligible' || e.status === 'almost_eligible')
                .slice(0, 3)
                .map((e) => e.scheme.shortName),
              maxAnnualBenefitInr: evaluations
                .filter((e) => e.status === 'eligible')
                .reduce((max, e) => Math.max(max, e.scheme.annualBenefitInr), 0),
              verifiedByCounselor: true
            }
          ];

    let y = drawHeader(
      doc,
      'Teacher / CSC Volunteer Verified Citizen Screening Summary',
      `Total Citizens Screened: ${records.length} | Exported: ${timestamp}`
    );

    const totalUnlock = records.reduce((acc, r) => acc + r.maxAnnualBenefitInr, 0);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(
      pdfSafe(`Batch Overview: ${records.length} Citizen(s) | Est. Top Benefit Pool: ${pdfInr(totalUnlock)}/yr`),
      14,
      y
    );
    y += 9;

    records.forEach((rec, index) => {
      if (y > 245) {
        doc.addPage();
        y = 20;
      }
      doc.setDrawColor(148, 163, 184);
      doc.roundedRect(14, y - 4, 182, 26, 2, 2, 'S');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text(
        pdfSafe(
          `#${index + 1} ${rec.profile.citizenName || 'Unnamed Citizen'} [${rec.category.toUpperCase()}] - ${rec.profile.state || 'State N/A'}`
        ),
        17,
        y + 1
      );
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      const summaryDetail =
        rec.category === 'farmer'
          ? `Land: ${rec.profile.landholdingAcres ?? '--'} ac | Crop: ${rec.profile.cropType || 'N/A'} | Income: ${pdfInr(rec.profile.familyIncome)}`
          : rec.category === 'artisan'
            ? `Trade: ${rec.profile.tradeType || 'N/A'} | Age: ${rec.profile.age ?? '--'} | Govt Family: ${rec.profile.familyInGovtService ? 'Yes' : 'No'}`
            : `Course: ${rec.profile.courseLabel || 'N/A'} | Cat: ${rec.profile.category || 'N/A'} | Marks: ${rec.profile.marksPercent ?? '--'}%`;
      doc.text(pdfSafe(summaryDetail), 17, y + 7);
      doc.text(
        pdfSafe(
          `Eligible: ${rec.eligibleCount} | Almost Eligible: ${rec.almostEligibleCount} | Top: ${rec.topSchemes.join(', ') || 'Pending'}`
        ),
        17,
        y + 13
      );
      doc.text(pdfSafe(`Status: Verified by Teacher / CSC Volunteer`), 17, y + 19);
      y += 30;
    });

    drawFooter(doc, timestamp);
    doc.save(`VaaniSetu_Verified_Citizen_Screening_${records.length}.pdf`);
    return;
  }

  const activeCategory: ScreeningCategory = counselorCategory ?? persona;
  const headerTitles: Record<ScreeningCategory, string> = {
    farmer: 'Farmer Welfare, PM-KISAN, PMFBY & KCC Eligibility Audit Report',
    student: 'Pre-Filled Scholarship Application & Audit Summary (NSP 2026-27)',
    artisan: 'Small Business / Artisan Toolkit & Credit Eligibility Audit (PM Vishwakarma / MUDRA)',
    startup: 'Startup India, NIDHI-PRAYAS & PMKVY Skilling Eligibility Audit',
    general: 'Universal Civic & Welfare Eligibility Audit Report'
  };

  let y = drawHeader(
    doc,
    headerTitles[activeCategory],
    `Citizen: ${profile.citizenName || 'Applicant'} | Generated: ${timestamp}`
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('1. Verified Citizen Profile', 14, y);
  y += 6;

  doc.setFontSize(9.5);
  for (const [label, val] of buildRowsForCategory(profile, activeCategory)) {
    doc.setFillColor(248, 250, 252);
    doc.rect(14, y - 4, 182, 7, 'F');
    doc.setFont('helvetica', 'bold');
    doc.text(label, 17, y);
    doc.setFont('helvetica', 'normal');
    doc.text(pdfSafe(val), 88, y);
    y += 7.5;
  }

  y += 5;
  const visibleEvals = evaluations.filter((e) => e.status !== 'ineligible').slice(0, 6);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(`2. Deterministic Scheme Audit Results (${visibleEvals.length} Schemes)`, 14, y);
  y += 7;

  if (visibleEvals.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text('Complete required slots to evaluate eligible and almost-eligible schemes.', 14, y);
  } else {
    for (const ev of visibleEvals) {
      if (y > 246) {
        doc.addPage();
        y = 20;
      }
      doc.setDrawColor(203, 213, 225);
      doc.roundedRect(14, y - 4, 182, 28, 2, 2, 'S');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.text(pdfSafe(`${ev.scheme.name} [${ev.status.toUpperCase()}]`), 17, y + 1);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.8);
      doc.text(pdfSafe(`Portal: ${ev.scheme.portal} | ${ev.scheme.benefitSummary}`), 17, y + 7);
      const auditLine = ev.ruleChecks
        .map((c) => `${c.passed === true ? '[OK]' : c.passed === false ? '[X]' : '[?]'} ${c.label}`)
        .join(' | ');
      doc.text(pdfSafe(auditLine.slice(0, 108)), 17, y + 13);
      doc.text(pdfSafe(`Docs: ${ev.scheme.requiredDocuments.slice(0, 2).join(', ')}`), 17, y + 19);
      y += 32;
    }
  }

  drawFooter(doc, timestamp);
  doc.save(
    `VaaniSetu_${activeCategory}_Report_${(profile.citizenName || 'Citizen').replace(/\s+/g, '_')}.pdf`
  );
}
