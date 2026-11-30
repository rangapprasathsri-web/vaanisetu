import { describe, expect, it } from 'vitest';
import schemesData from '../../data/schemes.json';
import { EMPTY_PROFILE } from '../../services/db';
import { CitizenProfile, SchemeDefinition } from '../../types';
import { buildNextFollowUpQuestion } from '../../utils/followUpQuestions';
import { evaluateSchemes } from '../eligibilityEngine';
import { extractSlotsFromUtterance } from '../slotExtractor';

const ALL_SCHEMES = schemesData as SchemeDefinition[];

function buildCompleteEligibleProfile(scheme: SchemeDefinition): CitizenProfile {
  const { rules, persona } = scheme;
  const profile: CitizenProfile = {
    ...EMPTY_PROFILE,
    citizenName: 'Test Citizen',
    state:
      rules.eligibleStates && !rules.eligibleStates.includes('All India')
        ? rules.eligibleStates[0]
        : 'Tamil Nadu',
    familyIncome: typeof rules.maxIncomeInr === 'number' ? Math.min(100000, rules.maxIncomeInr) : 100000
  };

  if (persona === 'farmer') {
    profile.landholdingAcres = typeof rules.minLandAcres === 'number' ? rules.minLandAcres + 1 : 2;
    profile.cropType = 'Paddy / Rice';
  }
  if (persona === 'artisan') {
    profile.tradeType =
      rules.notifiedTrades && rules.notifiedTrades.length > 0 ? rules.notifiedTrades[0] : 'Tailor';
    profile.age = typeof rules.minAge === 'number' ? Math.max(rules.minAge, 25) : 25;
    if (typeof rules.maxAge === 'number') {
      profile.age = Math.min(profile.age, rules.maxAge);
    }
    if (rules.disallowGovtFamilyMember) {
      profile.familyInGovtService = false;
    }
  }
  if (persona === 'startup') {
    profile.sector = 'AI / SaaS & Software';
    profile.age = typeof rules.minAge === 'number' ? Math.max(rules.minAge, 22) : 22;
  }
  if (persona === 'student') {
    profile.course = rules.eligibleCourses?.[0] ?? 'ug_engineering';
    profile.courseLabel = profile.course;
    profile.category = rules.eligibleCategories?.[0] ?? 'OBC';
    profile.marksPercent = typeof rules.minMarksPercent === 'number' ? Math.max(rules.minMarksPercent, 90) : 90;
    profile.gender = rules.eligibleGenders?.[0] ?? 'Female';
  }
  if (persona === 'general') {
    profile.gender = rules.eligibleGenders?.[0] ?? 'Female';
    let age = typeof rules.minAge === 'number' ? rules.minAge + 1 : 30;
    if (typeof rules.maxAge === 'number') {
      age = Math.min(age, rules.maxAge);
    }
    profile.age = age;
  }

  if (rules.eligibleGenders?.length) profile.gender = rules.eligibleGenders[0];
  if (rules.requiresGovtSchool) profile.govtSchool = true;
  if (rules.requiresFirstGen) profile.firstGeneration = true;
  if (rules.requiresDisability) profile.hasDisability = true;
  if (rules.requiresOrphanOrMartyr) profile.isOrphanOrMartyrChild = true;
  if (rules.requiresWidow) profile.isWidow = true;
  if (rules.requiresPregnantOrLactating) profile.isPregnantOrLactating = true;
  if (rules.requiresShgMember) profile.isShgMember = true;
  if (rules.requiresRuralHousehold) profile.isRuralHousehold = true;

  return profile;
}

describe('Full 44-Scheme Catalog Audit (Zero False Positives)', () => {
  it('generic QA profile (Tamil Nadu, B.E., OBC, 88%, Rs. 1.5L) gets zero false-positive Eligible schemes', () => {
    const genericProfile: CitizenProfile = {
      ...EMPTY_PROFILE,
      state: 'Tamil Nadu',
      course: 'ug_engineering',
      courseLabel: 'B.E. / B.Tech (Engineering)',
      category: 'OBC',
      marksPercent: 88,
      familyIncome: 150000
    };

    const evals = evaluateSchemes(genericProfile, 'student');
    const eligible = evals.filter((e) => e.status === 'eligible');

    for (const ev of eligible) {
      const r = ev.scheme.rules;
      expect(r.requiresDisability).not.toBe(true);
      expect(r.requiresOrphanOrMartyr).not.toBe(true);
      expect(r.requiresWidow).not.toBe(true);
      expect(r.requiresPregnantOrLactating).not.toBe(true);
      expect(r.requiresShgMember).not.toBe(true);
      expect(r.requiresRuralHousehold).not.toBe(true);
      expect(r.requiresGovtSchool).not.toBe(true);
      expect(r.requiresFirstGen).not.toBe(true);
      expect(r.eligibleGenders).toBeUndefined();
    }
  });

  it('all 44 schemes move to Partially Eligible (never Eligible) when any mandatory special attribute is omitted', () => {
    expect(ALL_SCHEMES.length).toBe(44);

    const specialKeys: Array<{
      ruleKey: keyof SchemeDefinition['rules'];
      profileKey: keyof CitizenProfile;
    }> = [
      { ruleKey: 'requiresDisability', profileKey: 'hasDisability' },
      { ruleKey: 'requiresOrphanOrMartyr', profileKey: 'isOrphanOrMartyrChild' },
      { ruleKey: 'requiresWidow', profileKey: 'isWidow' },
      { ruleKey: 'requiresPregnantOrLactating', profileKey: 'isPregnantOrLactating' },
      { ruleKey: 'requiresShgMember', profileKey: 'isShgMember' },
      { ruleKey: 'requiresRuralHousehold', profileKey: 'isRuralHousehold' },
      { ruleKey: 'requiresGovtSchool', profileKey: 'govtSchool' },
      { ruleKey: 'requiresFirstGen', profileKey: 'firstGeneration' },
      { ruleKey: 'disallowGovtFamilyMember', profileKey: 'familyInGovtService' }
    ];

    for (const scheme of ALL_SCHEMES) {
      for (const { ruleKey, profileKey } of specialKeys) {
        if (!scheme.rules[ruleKey]) continue;

        const incomplete = buildCompleteEligibleProfile(scheme);
        (incomplete as unknown as Record<string, unknown>)[profileKey] = null;

        const evals = evaluateSchemes(incomplete, scheme.persona);
        const entry = evals.find((e) => e.scheme.id === scheme.id);
        expect(entry?.status, `${scheme.id} should not be eligible without ${profileKey}`).toBe(
          'potential'
        );
        expect(entry?.pendingCount).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it('all 44 schemes evaluate to Eligible when 100% of their mandatory attributes are satisfied', () => {
    for (const scheme of ALL_SCHEMES) {
      const complete = buildCompleteEligibleProfile(scheme);
      const evals = evaluateSchemes(complete, scheme.persona);
      const entry = evals.find((e) => e.scheme.id === scheme.id);
      expect(entry?.status, `${scheme.id} should be eligible with complete profile`).toBe(
        'eligible'
      );
    }
  });

  it('VS-02 & VS-03: parses spoken word-number income/acres, clears active income follow-up, and avoids defaulting unrecognized speech to student', () => {
    const initial = extractSlotsFromUtterance('I am a 2nd year B.Tech student in Tamil Nadu, OBC, 88 percent.', {
      ...EMPTY_PROFILE
    });
    const evalsBefore = evaluateSchemes(initial.updatedProfile, 'student');
    const q1 = buildNextFollowUpQuestion({
      profile: initial.updatedProfile,
      slotConfidence: {},
      confirmedLowConfSlots: [],
      evaluations: evalsBefore,
      lang: 'en'
    });
    expect(q1?.targetSlot).toBe('familyIncome');

    const followUpReply = extractSlotsFromUtterance(
      'My total annual family income is one lakh rupees',
      initial.updatedProfile,
      q1?.targetSlot
    );
    expect(followUpReply.updatedProfile.familyIncome).toBe(100000);
    expect(followUpReply.extractedSlots).toContain('familyIncome');

    const evalsAfter = evaluateSchemes(followUpReply.updatedProfile, 'student');
    const q2 = buildNextFollowUpQuestion({
      profile: followUpReply.updatedProfile,
      slotConfidence: {},
      confirmedLowConfSlots: [],
      evaluations: evalsAfter,
      lang: 'en'
    });
    expect(q2?.targetSlot).not.toBe('familyIncome');

    const farmerAcres = extractSlotsFromUtterance('two acres', { ...EMPTY_PROFILE }, 'landholdingAcres');
    expect(farmerAcres.updatedProfile.landholdingAcres).toBe(2);

    const unrecognized = extractSlotsFromUtterance('Hello, can you help me?', { ...EMPTY_PROFILE });
    expect(unrecognized.detectedCategory).toBeNull();
  });
});

