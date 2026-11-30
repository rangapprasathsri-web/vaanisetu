import { describe, expect, it } from 'vitest';
import { evaluateSchemes } from '../eligibilityEngine';
import { extractSlotsFromUtterance } from '../slotExtractor';
import { EMPTY_PROFILE } from '../../services/db';
import { CitizenProfile } from '../../types';

describe('VaaniSetu Deterministic Eligibility Engine', () => {
  it('evaluates Farmer eligible, almost-eligible (1 failed rule), and ineligible cases', () => {
    // 1. Eligible Farmer across PM-KISAN, PMFBY, KCC, Soil Health Card
    const eligibleFarmer: CitizenProfile = {
      ...EMPTY_PROFILE,
      citizenName: 'Murugan',
      state: 'Tamil Nadu',
      landholdingAcres: 2.5,
      cropType: 'Paddy / Rice',
      familyIncome: 180000
    };
    const eligibleRes = evaluateSchemes(eligibleFarmer, 'farmer');
    expect(eligibleRes.every((r) => r.status === 'eligible')).toBe(true);
    expect(eligibleRes.find((r) => r.scheme.id === 'pm-kisan-2026')?.status).toBe('eligible');

    // 2. Almost-Eligible Farmer: PM-KISAN fails ONLY income ceiling (exceeds Rs. 6L), others pass
    const almostFarmer: CitizenProfile = {
      ...EMPTY_PROFILE,
      citizenName: 'Ramesh',
      state: 'Uttar Pradesh',
      landholdingAcres: 3,
      cropType: 'Wheat',
      familyIncome: 750000
    };
    const almostRes = evaluateSchemes(almostFarmer, 'farmer');
    const pmKisan = almostRes.find((r) => r.scheme.id === 'pm-kisan-2026');
    expect(pmKisan?.status).toBe('almost_eligible');
    expect(pmKisan?.failedCount).toBe(1);
    expect(pmKisan?.almostEligibleReason).toContain('PM-KISAN');

    // 3. Ineligible Farmer: 0 acres + income 8L fails both landholding & income for PM-KISAN
    const ineligibleFarmer: CitizenProfile = {
      ...EMPTY_PROFILE,
      state: 'Bihar',
      landholdingAcres: 0,
      cropType: 'Wheat',
      familyIncome: 800000
    };
    const ineligRes = evaluateSchemes(ineligibleFarmer, 'farmer');
    expect(ineligRes.find((r) => r.scheme.id === 'pm-kisan-2026')?.status).toBe('ineligible');
  });

  it('evaluates Student eligible, almost-eligible (1 failed rule), and ineligible cases', () => {
    // 1. Eligible TN govt-school B.E. OBC girl -> Pudhumai Penn + Pragati + PM-USP CSSS
    const eligibleStudent: CitizenProfile = {
      ...EMPTY_PROFILE,
      citizenName: 'Kanimozhi',
      course: 'ug_engineering',
      courseLabel: 'B.E. / B.Tech (Engineering)',
      state: 'Tamil Nadu',
      familyIncome: 150000,
      category: 'OBC',
      marksPercent: 88,
      gender: 'Female',
      govtSchool: true
    };
    const studentRes = evaluateSchemes(eligibleStudent, 'student');
    expect(studentRes.find((r) => r.scheme.id === 'tn-pudhumai-penn-2026')?.status).toBe('eligible');
    expect(studentRes.find((r) => r.scheme.id === 'aicte-pragati-2026')?.status).toBe('eligible');
    expect(studentRes.find((r) => r.scheme.id === 'pm-usp-csss-2026')?.status).toBe('eligible');

    // 2. Almost-Eligible: PM-USP CSSS fails ONLY marks >= 80% (has 76%)
    const almostStudent: CitizenProfile = {
      ...EMPTY_PROFILE,
      course: 'ug_engineering',
      courseLabel: 'B.E. / B.Tech (Engineering)',
      state: 'Maharashtra',
      familyIncome: 200000,
      category: 'SC',
      marksPercent: 76,
      gender: 'Female'
    };
    const almostRes = evaluateSchemes(almostStudent, 'student');
    const csss = almostRes.find((r) => r.scheme.id === 'pm-usp-csss-2026');
    expect(csss?.status).toBe('almost_eligible');
    expect(csss?.failedCount).toBe(1);
    expect(csss?.ruleChecks.some((c) => c.id === 'marks' && c.passed === false)).toBe(true);

    // 3. Ineligible: PM YASASVI (OBC + Class 9-12) for General UG student with high income
    const ineligStudent: CitizenProfile = {
      ...EMPTY_PROFILE,
      course: 'ug_general',
      state: 'Kerala',
      familyIncome: 900000,
      category: 'General',
      marksPercent: 50,
      gender: 'Male'
    };
    const ineligRes = evaluateSchemes(ineligStudent, 'student');
    expect(ineligRes.find((r) => r.scheme.id === 'pm-yasasvi-2026')?.status).toBe('ineligible');
  });

  it('evaluates Artisan PM Vishwakarma eligible, almost-eligible (1 failed rule), and ineligible cases', () => {
    // 1. Eligible Carpenter, age 32, no family member in govt service
    const eligibleArtisan: CitizenProfile = {
      ...EMPTY_PROFILE,
      citizenName: 'Selvam',
      tradeType: 'Carpenter',
      age: 32,
      state: 'Tamil Nadu',
      familyInGovtService: false,
      familyIncome: 180000
    };
    const artRes = evaluateSchemes(eligibleArtisan, 'artisan');
    expect(artRes.find((r) => r.scheme.id === 'pm-vishwakarma-2026')?.status).toBe('eligible');
    expect(artRes.find((r) => r.scheme.id === 'pm-mudra-2026')?.status).toBe('eligible');

    // 2. Almost-Eligible: Carpenter age 26, ONLY fails because family member is in govt service
    const almostArtisan: CitizenProfile = {
      ...EMPTY_PROFILE,
      tradeType: 'Carpenter',
      age: 26,
      state: 'Uttar Pradesh',
      familyInGovtService: true,
      familyIncome: 200000
    };
    const almostRes = evaluateSchemes(almostArtisan, 'artisan');
    const vishwakarma = almostRes.find((r) => r.scheme.id === 'pm-vishwakarma-2026');
    expect(vishwakarma?.status).toBe('almost_eligible');
    expect(vishwakarma?.failedCount).toBe(1);

    // 3. Ineligible: Underage (16) AND family member in govt service
    const ineligArtisan: CitizenProfile = {
      ...EMPTY_PROFILE,
      tradeType: 'Carpenter',
      age: 16,
      state: 'Gujarat',
      familyInGovtService: true,
      familyIncome: 950000
    };
    const ineligRes = evaluateSchemes(ineligArtisan, 'artisan');
    expect(ineligRes.find((r) => r.scheme.id === 'pm-vishwakarma-2026')?.status).toBe('ineligible');
  });
});

describe('VaaniSetu Multilingual & Code-Mixed Slot Extraction', () => {
  it('extracts Tamil Farmer slots accurately', () => {
    const res = extractSlotsFromUtterance(
      'என் பெயர் முருகன், தமிழ்நாடு, 3 ஏக்கர் நிலம் உள்ளது, நெல் பயிர், ஆண்டு வருமானம் 1.2 லட்சம்.',
      { ...EMPTY_PROFILE }
    );
    expect(res.updatedProfile.citizenName).toBe('முருகன்');
    expect(res.updatedProfile.state).toBe('Tamil Nadu');
    expect(res.updatedProfile.landholdingAcres).toBe(3);
    expect(res.updatedProfile.cropType).toBe('Paddy / Rice');
    expect(res.updatedProfile.familyIncome).toBe(120000);
  });

  it('extracts Hindi Farmer slots with hectare-to-acre conversion', () => {
    const res = extractSlotsFromUtterance(
      'मेरा नाम रमेश यादव है, उत्तर प्रदेश, 2 हेक्टेयर जमीन है, गेहूं की फसल, वार्षिक आय 1.5 लाख रुपये।',
      { ...EMPTY_PROFILE }
    );
    expect(res.updatedProfile.citizenName).toBe('रमेश यादव');
    expect(res.updatedProfile.state).toBe('Uttar Pradesh');
    expect(res.updatedProfile.landholdingAcres).toBeCloseTo(4.94, 2);
    expect(res.updatedProfile.cropType).toBe('Wheat');
    expect(res.updatedProfile.familyIncome).toBe(150000);
  });

  it('extracts Tanglish Student slots without misclassifying B.Sc as SC category', () => {
    const res = extractSlotsFromUtterance(
      'My name is Karthik, Tamil Nadu govt school la 12th mudichan, ippo B.Sc first graduate, annual income 1.2 latcham, SC category, 82 percent marks.',
      { ...EMPTY_PROFILE }
    );
    expect(res.updatedProfile.citizenName).toBe('Karthik');
    expect(res.updatedProfile.course).toBe('ug_general');
    expect(res.updatedProfile.category).toBe('SC');
    expect(res.updatedProfile.familyIncome).toBe(120000);
    expect(res.updatedProfile.marksPercent).toBe(82);
    expect(res.updatedProfile.govtSchool).toBe(true);
    expect(res.updatedProfile.firstGeneration).toBe(true);

    const enRes = extractSlotsFromUtterance(
      'I am Ananya Nair from Kerala studying B.Sc, my family income is 3.2 lakh, General category, and I scored 91 percent marks.',
      { ...EMPTY_PROFILE }
    );
    expect(enRes.updatedProfile.category).toBe('General');
  });

  it('extracts Hinglish Artisan slots including govt service flag', () => {
    const res = extractSlotsFromUtterance(
      'Mera naam Irfan hai, carpenter ka kaam karta hoon, age 26, Uttar Pradesh, family member in govt service yes, income 2 lakh.',
      { ...EMPTY_PROFILE }
    );
    expect(res.updatedProfile.citizenName).toBe('Irfan');
    expect(res.updatedProfile.tradeType).toBe('Carpenter');
    expect(res.updatedProfile.age).toBe(26);
    expect(res.updatedProfile.state).toBe('Uttar Pradesh');
    expect(res.updatedProfile.familyInGovtService).toBe(true);
    expect(res.updatedProfile.familyIncome).toBe(200000);
  });

  it('extracts English Artisan street vendor slots cleanly', () => {
    const res = extractSlotsFromUtterance(
      'I am Suresh Patel from Gujarat, street vendor, age 34, no family member in government service, annual income 1.4 lakh.',
      { ...EMPTY_PROFILE }
    );
    expect(res.updatedProfile.citizenName).toBe('Suresh Patel');
    expect(res.updatedProfile.state).toBe('Gujarat');
    expect(res.updatedProfile.tradeType).toBe('Street Vendor');
    expect(res.updatedProfile.age).toBe(34);
    expect(res.updatedProfile.familyInGovtService).toBe(false);
    expect(res.updatedProfile.familyIncome).toBe(140000);
  });

  it('auto-routes Startup/Engineer & General Civic utterances to matching schemes', () => {
    const startupRes = extractSlotsFromUtterance(
      'My name is Arjun from Karnataka, age 24, building an AI SaaS startup prototype, annual income 4 lakh.',
      { ...EMPTY_PROFILE }
    );
    expect(startupRes.detectedCategory).toBe('startup');
    expect(startupRes.updatedProfile.sector).toBe('AI / SaaS & Software');
    expect(startupRes.updatedProfile.age).toBe(24);
    expect(startupRes.updatedProfile.state).toBe('Karnataka');

    const startupEvals = evaluateSchemes(startupRes.updatedProfile, 'startup');
    expect(startupEvals.find((e) => e.scheme.id === 'startup-india-seed-fund-2026')?.status).toBe('eligible');
    expect(startupEvals.find((e) => e.scheme.id === 'nidhi-prayas-2026')?.status).toBe('eligible');

    const generalRes = extractSlotsFromUtterance(
      'My name is Anita from Delhi, age 32, annual income 1.8 lakh.',
      { ...EMPTY_PROFILE }
    );
    expect(generalRes.detectedCategory).toBe('general');
    const generalEvals = evaluateSchemes(generalRes.updatedProfile, 'general');
    expect(generalEvals.find((e) => e.scheme.id === 'pmjay-universal-2026')?.status).toBe('eligible');

    const btechStudentRes = extractSlotsFromUtterance(
      'I am a B.Tech engineering student in Tamil Nadu with 85 percent marks and family income 1.8 lakh.',
      { ...EMPTY_PROFILE }
    );
    expect(btechStudentRes.detectedCategory).toBe('student');

    const teluguFarmerRes = extractSlotsFromUtterance(
      'తెలంగాణ 3 ఎకరాలు వరి పంట 1.5 లక్షలు',
      { ...EMPTY_PROFILE }
    );
    expect(teluguFarmerRes.detectedCategory).toBe('farmer');
    expect(teluguFarmerRes.updatedProfile.state).toBe('Telangana');
    expect(teluguFarmerRes.updatedProfile.landholdingAcres).toBe(3);
    expect(teluguFarmerRes.updatedProfile.cropType).toBe('Paddy / Rice');
    expect(teluguFarmerRes.updatedProfile.familyIncome).toBe(150000);

    const tailoringRes = extractSlotsFromUtterance(
      'I run a tailoring shop, PM Vishwakarma loan venum, age 28',
      { ...EMPTY_PROFILE }
    );
    expect(tailoringRes.detectedCategory).toBe('artisan');
    expect(tailoringRes.updatedProfile.tradeType).toBe('Tailor');
    expect(tailoringRes.updatedProfile.age).toBe(28);
  });

  it('marks school and B.Sc-only schemes as ineligible for a 2nd year B.Tech student and ranks B.Tech schemes first', () => {
    const slotRes = extractSlotsFromUtterance('2nd year B.Tech student', { ...EMPTY_PROFILE });
    expect(slotRes.detectedCategory).toBe('student');
    expect(slotRes.updatedProfile.course).toBe('ug_engineering');

    const evals = evaluateSchemes(slotRes.updatedProfile, 'student');
    const visible = evals.filter((e) => e.status !== 'ineligible');

    // Hard-disqualified schemes must be ineligible and excluded from visible & almost_eligible
    for (const badId of ['nmms-2026', 'pm-yasasvi-2026', 'dst-inspire-she-2026']) {
      const entry = evals.find((e) => e.scheme.id === badId);
      expect(entry?.status).toBe('ineligible');
      expect(visible.some((e) => e.scheme.id === badId)).toBe(false);
    }
    expect(evals.some((e) => e.status === 'almost_eligible')).toBe(false);

    // Matching B.E./B.Tech schemes must appear at the top as 'potential' (partially eligible / pending details)
    expect(visible.length).toBeGreaterThan(0);
    expect(visible[0].status).toBe('potential');
    expect(visible.some((e) => e.scheme.id === 'pm-usp-csss-2026' && e.status === 'potential')).toBe(true);
    expect(visible.some((e) => e.scheme.id === 'aicte-pragati-2026' && e.status === 'potential')).toBe(true);
  });

  it('P1 regression: never marks AICTE Swanath or Saksham as eligible without explicit mandatory status', () => {
    const qaProfile: CitizenProfile = {
      ...EMPTY_PROFILE,
      state: 'Tamil Nadu',
      course: 'ug_engineering',
      courseLabel: 'B.E. / B.Tech (Engineering)',
      category: 'OBC',
      marksPercent: 88,
      familyIncome: 150000
    };

    const evals = evaluateSchemes(qaProfile, 'student');
    const eligibleIds = evals.filter((e) => e.status === 'eligible').map((e) => e.scheme.id);

    expect(eligibleIds).not.toContain('aicte-swanath-2026');
    expect(eligibleIds).not.toContain('aicte-saksham-2026');

    const swanath = evals.find((e) => e.scheme.id === 'aicte-swanath-2026');
    expect(swanath?.status).toBe('potential');
    expect(
      swanath?.ruleChecks.some(
        (c) =>
          c.id === 'orphan_martyr' &&
          c.passed === null &&
          c.detail.includes('Requires confirmation')
      )
    ).toBe(true);

    const saksham = evals.find((e) => e.scheme.id === 'aicte-saksham-2026');
    expect(saksham?.status).toBe('potential');
    expect(
      saksham?.ruleChecks.some(
        (c) =>
          c.id === 'disability' &&
          c.passed === null &&
          c.detail.includes('Requires confirmation')
      )
    ).toBe(true);

    // Explicitly confirming mandatory attributes unlocks Eligible status
    const withOrphan = evaluateSchemes({ ...qaProfile, isOrphanOrMartyrChild: true }, 'student');
    expect(withOrphan.find((e) => e.scheme.id === 'aicte-swanath-2026')?.status).toBe('eligible');

    const withDisability = evaluateSchemes({ ...qaProfile, hasDisability: true }, 'student');
    expect(withDisability.find((e) => e.scheme.id === 'aicte-saksham-2026')?.status).toBe('eligible');
  });
});

