import schemesData from '../data/schemes.json';
import {
  CitizenProfile,
  RuleCheck,
  SchemeDefinition,
  SchemeEvaluation,
  ScreeningCategory
} from '../types';

const SCHEMES = schemesData as SchemeDefinition[];

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(amount);
}

export function formatCompactInr(amount: number): string {
  if (amount >= 100000) {
    const lakhs = amount / 100000;
    return `Rs. ${Number.isInteger(lakhs) ? lakhs : lakhs.toFixed(2).replace(/0$/, '')}L`;
  }
  return `Rs. ${new Intl.NumberFormat('en-IN').format(amount)}`;
}

export function hasMinimumProfileSignal(
  profile: CitizenProfile,
  category: ScreeningCategory
): boolean {
  if (category === 'farmer') {
    return Boolean(
      profile.landholdingAcres !== null ||
        profile.cropType ||
        profile.state ||
        profile.familyIncome !== null
    );
  }
  if (category === 'artisan') {
    return Boolean(
      profile.tradeType ||
        profile.age !== null ||
        profile.familyInGovtService !== null ||
        profile.state ||
        profile.familyIncome !== null
    );
  }
  if (category === 'startup') {
    return Boolean(
      profile.sector ||
        profile.age !== null ||
        profile.state ||
        profile.familyIncome !== null
    );
  }
  if (category === 'general') {
    return Boolean(
      profile.state ||
        profile.familyIncome !== null ||
        profile.age !== null ||
        profile.citizenName
    );
  }
  return Boolean(
    profile.course ||
      profile.state ||
      profile.familyIncome !== null ||
      profile.category ||
      profile.marksPercent !== null ||
      profile.gender
  );
}

export function evaluateSchemes(
  profile: CitizenProfile,
  category: ScreeningCategory
): SchemeEvaluation[] {
  if (!hasMinimumProfileSignal(profile, category)) {
    return [];
  }

  const relevantSchemes = SCHEMES.filter((s) => s.persona === category);
  const evaluations: SchemeEvaluation[] = [];

  for (const scheme of relevantSchemes) {
    const checks: RuleCheck[] = [];
    const { rules } = scheme;

    // 1. State check
    if (rules.eligibleStates && rules.eligibleStates.length > 0) {
      const isAllIndia = rules.eligibleStates.includes('All India');
      if (isAllIndia) {
        checks.push({
          id: 'state',
          label: profile.state ? `State: ${profile.state} (All-India)` : 'All-India Eligible',
          passed: true,
          detail: 'Valid across all Indian States & UTs'
        });
      } else if (profile.state) {
        const ok = rules.eligibleStates.includes(profile.state);
        checks.push({
          id: 'state',
          label: `State in ${rules.eligibleStates.join('/')}`,
          passed: ok,
          detail: ok ? `Domicile matched: ${profile.state}` : `Requires ${rules.eligibleStates.join('/')}, got ${profile.state}`
        });
      } else {
        checks.push({
          id: 'state',
          label: `Domicile: ${rules.eligibleStates.join('/')}`,
          passed: null,
          detail: 'State not yet provided'
        });
      }
    }

    // 2. Farmer: Landholding & Crop Type
    if (typeof rules.minLandAcres === 'number') {
      if (profile.landholdingAcres !== null) {
        const ok = profile.landholdingAcres >= rules.minLandAcres;
        checks.push({
          id: 'landholding',
          label: `Land >= ${rules.minLandAcres} ac`,
          passed: ok,
          detail: ok
            ? `Cultivable land ${profile.landholdingAcres} acres`
            : `Requires >= ${rules.minLandAcres} acres, got ${profile.landholdingAcres}`
        });
      } else {
        checks.push({
          id: 'landholding',
          label: `Land >= ${rules.minLandAcres} ac`,
          passed: null,
          detail: 'Landholding in acres/hectares pending'
        });
      }
    }

    if (rules.requiresCropType) {
      if (profile.cropType) {
        checks.push({
          id: 'crop',
          label: `Crop: ${profile.cropType}`,
          passed: true,
          detail: `Active crop cultivation (${profile.cropType})`
        });
      } else {
        checks.push({
          id: 'crop',
          label: 'Active Crop Declared',
          passed: null,
          detail: 'Crop type not yet provided'
        });
      }
    }

    // 3. Artisan: Notified Trade, Age >= 18, No Family Member in Govt Service
    if (rules.notifiedTrades && rules.notifiedTrades.length > 0) {
      if (profile.tradeType) {
        const ok = rules.notifiedTrades.some(
          (t) => t.toLowerCase() === profile.tradeType.toLowerCase()
        );
        checks.push({
          id: 'trade',
          label: ok ? `Notified Trade (${profile.tradeType})` : `Notified Trade (${profile.tradeType})`,
          passed: ok,
          detail: ok
            ? `${profile.tradeType} is covered under notified scheme trades`
            : `${profile.tradeType} is outside the scheme's notified trade list`
        });
      } else {
        checks.push({
          id: 'trade',
          label: 'Notified Traditional Trade',
          passed: null,
          detail: 'Trade / business type pending'
        });
      }
    } else if (rules.requiresAnyTrade) {
      if (profile.tradeType) {
        checks.push({
          id: 'trade',
          label: `Micro-Enterprise: ${profile.tradeType}`,
          passed: true,
          detail: `Non-farm micro business activity (${profile.tradeType})`
        });
      } else {
        checks.push({
          id: 'trade',
          label: 'Business / Trade Activity',
          passed: null,
          detail: 'Trade / business type pending'
        });
      }
    }

    if (typeof rules.minAge === 'number') {
      if (profile.age !== null) {
        const ok = profile.age >= rules.minAge;
        checks.push({
          id: 'age',
          label: `Age >= ${rules.minAge}`,
          passed: ok,
          detail: ok ? `Age ${profile.age} yrs >= ${rules.minAge}` : `Age ${profile.age} is below minimum ${rules.minAge}`
        });
      } else {
        checks.push({
          id: 'age',
          label: `Age >= ${rules.minAge}`,
          passed: null,
          detail: 'Applicant age pending'
        });
      }
    }

    if (typeof rules.maxAge === 'number') {
      if (profile.age !== null) {
        const ok = profile.age <= rules.maxAge;
        checks.push({
          id: 'max_age',
          label: `Age <= ${rules.maxAge}`,
          passed: ok,
          detail: ok ? `Age ${profile.age} yrs <= ${rules.maxAge}` : `Age ${profile.age} exceeds maximum ${rules.maxAge}`
        });
      } else {
        checks.push({
          id: 'max_age',
          label: `Age <= ${rules.maxAge}`,
          passed: null,
          detail: 'Applicant age pending'
        });
      }
    }

    if (rules.disallowGovtFamilyMember) {
      if (profile.familyInGovtService !== null) {
        const ok = profile.familyInGovtService === false;
        checks.push({
          id: 'govt_family',
          label: 'No Govt Employee in Family',
          passed: ok,
          detail: ok
            ? 'Confirmed: no family member in government service (1 member/family eligible)'
            : 'Ineligible: PM Vishwakarma excludes families with a government employee'
        });
      } else {
        checks.push({
          id: 'govt_family',
          label: 'No Govt Employee in Family',
          passed: null,
          detail: 'Confirm whether any family member is in government service'
        });
      }
    }

    if (rules.requiresSector) {
      if (profile.sector) {
        checks.push({
          id: 'sector',
          label: `Sector: ${profile.sector}`,
          passed: true,
          detail: `Tech / innovation domain declared (${profile.sector})`
        });
      } else {
        checks.push({
          id: 'sector',
          label: 'Tech / Innovation Sector',
          passed: null,
          detail: 'Domain or sector pending'
        });
      }
    }

    // 4. Student: Course, Category, Marks, Gender, Govt School, First-Gen
    if (rules.eligibleCourses && rules.eligibleCourses.length > 0) {
      if (profile.course) {
        const ok = rules.eligibleCourses.includes(profile.course);
        checks.push({
          id: 'course',
          label: `Course: ${profile.courseLabel || profile.course}`,
          passed: ok,
          detail: ok ? 'Course level qualifies' : `Course ${profile.courseLabel || profile.course} not covered`
        });
      } else {
        checks.push({
          id: 'course',
          label: 'Eligible Course / Class',
          passed: null,
          detail: 'Course or class pending'
        });
      }
    }

    if (rules.eligibleCategories && rules.eligibleCategories.length > 0) {
      if (profile.category) {
        const ok = rules.eligibleCategories.includes(profile.category);
        checks.push({
          id: 'category',
          label: `Category: ${profile.category}`,
          passed: ok,
          detail: ok
            ? `${profile.category} category eligible`
            : `Restricted to ${rules.eligibleCategories.join('/')}, got ${profile.category}`
        });
      } else if (rules.eligibleCategories.length < 6) {
        checks.push({
          id: 'category',
          label: `Category: ${rules.eligibleCategories.join('/')}`,
          passed: null,
          detail: 'Social category pending'
        });
      }
    }

    if (typeof rules.minMarksPercent === 'number') {
      if (profile.marksPercent !== null) {
        const ok = profile.marksPercent >= rules.minMarksPercent;
        checks.push({
          id: 'marks',
          label: `Marks >= ${rules.minMarksPercent}%`,
          passed: ok,
          detail: ok
            ? `Scored ${profile.marksPercent}% >= ${rules.minMarksPercent}%`
            : `Scored ${profile.marksPercent}%, needs >= ${rules.minMarksPercent}%`
        });
      } else {
        checks.push({
          id: 'marks',
          label: `Marks >= ${rules.minMarksPercent}%`,
          passed: null,
          detail: 'Exam percentage pending'
        });
      }
    }

    if (rules.eligibleGenders && rules.eligibleGenders.length > 0) {
      if (profile.gender) {
        const ok = rules.eligibleGenders.includes(profile.gender);
        checks.push({
          id: 'gender',
          label: `Gender: ${rules.eligibleGenders.join('/')}`,
          passed: ok,
          detail: ok ? `Matches ${profile.gender} grant` : `Reserved for ${rules.eligibleGenders.join('/')}`
        });
      } else {
        checks.push({
          id: 'gender',
          label: `Gender: ${rules.eligibleGenders.join('/')}`,
          passed: null,
          detail: 'Gender pending'
        });
      }
    }

    if (rules.requiresGovtSchool) {
      if (profile.govtSchool !== null) {
        const ok = profile.govtSchool === true;
        checks.push({
          id: 'govt_school',
          label: 'Govt / Aided School (6–12)',
          passed: ok,
          detail: ok ? 'Govt/Aided school background verified' : 'Requires Class 6–12 in Govt/Aided school'
        });
      } else {
        checks.push({
          id: 'govt_school',
          label: 'Govt / Aided School (6–12)',
          passed: null,
          detail: 'Confirm Govt/Aided school status'
        });
      }
    }

    if (rules.requiresFirstGen) {
      if (profile.firstGeneration !== null) {
        const ok = profile.firstGeneration === true;
        checks.push({
          id: 'first_gen',
          label: 'First-Gen Graduate',
          passed: ok,
          detail: ok ? 'First-generation graduate verified' : 'Requires first-graduate family status'
        });
      } else {
        checks.push({
          id: 'first_gen',
          label: 'First-Gen Graduate',
          passed: null,
          detail: 'Confirm first-generation status'
        });
      }
    }

    // 4b. Special Mandatory Eligibility Conditions (strictly never assumed true when omitted)
    if (rules.requiresOrphanOrMartyr) {
      if (typeof profile.isOrphanOrMartyrChild === 'boolean') {
        const ok = profile.isOrphanOrMartyrChild === true;
        checks.push({
          id: 'orphan_martyr',
          label: 'Orphan / Armed Forces / Covid-Affected',
          passed: ok,
          detail: ok
            ? 'Orphan / Armed Forces Martyr / Covid-Affected status verified'
            : 'Restricted to orphan, armed forces martyr ward, or Covid-affected students'
        });
      } else {
        checks.push({
          id: 'orphan_martyr',
          label: 'Orphan / Armed Forces / Covid-Affected',
          passed: null,
          detail: 'Requires confirmation: Orphan / Armed Forces / Covid-Affected status'
        });
      }
    }

    if (rules.requiresDisability) {
      if (typeof profile.hasDisability === 'boolean') {
        const ok = profile.hasDisability === true;
        checks.push({
          id: 'disability',
          label: 'Disability ≥ 40% (UDID)',
          passed: ok,
          detail: ok
            ? 'Specially-abled (≥40% UDID) status verified'
            : 'Restricted to specially-abled students with ≥40% disability'
        });
      } else {
        checks.push({
          id: 'disability',
          label: 'Disability ≥ 40% (UDID)',
          passed: null,
          detail: 'Requires confirmation: ≥40% Disability'
        });
      }
    }

    if (rules.requiresWidow) {
      if (typeof profile.isWidow === 'boolean') {
        const ok = profile.isWidow === true;
        checks.push({
          id: 'widow',
          label: 'Widow Status',
          passed: ok,
          detail: ok ? 'Widow status verified' : 'Restricted to widows'
        });
      } else {
        checks.push({
          id: 'widow',
          label: 'Widow Status',
          passed: null,
          detail: 'Requires confirmation: Widow status'
        });
      }
    }

    if (rules.requiresPregnantOrLactating) {
      if (typeof profile.isPregnantOrLactating === 'boolean') {
        const ok = profile.isPregnantOrLactating === true;
        checks.push({
          id: 'maternity',
          label: 'Pregnant / Lactating Mother',
          passed: ok,
          detail: ok
            ? 'Expectant / lactating mother status verified'
            : 'Restricted to pregnant or lactating mothers'
        });
      } else {
        checks.push({
          id: 'maternity',
          label: 'Pregnant / Lactating Mother',
          passed: null,
          detail: 'Requires confirmation: Pregnant or lactating mother status'
        });
      }
    }

    if (rules.requiresShgMember) {
      if (typeof profile.isShgMember === 'boolean') {
        const ok = profile.isShgMember === true;
        checks.push({
          id: 'shg_member',
          label: 'Women SHG Member',
          passed: ok,
          detail: ok
            ? 'Self-Help Group (SHG) membership verified'
            : 'Requires active Women Self-Help Group (SHG) membership'
        });
      } else {
        checks.push({
          id: 'shg_member',
          label: 'Women SHG Member',
          passed: null,
          detail: 'Requires confirmation: Women Self-Help Group (SHG) membership'
        });
      }
    }

    if (rules.requiresRuralHousehold) {
      if (typeof profile.isRuralHousehold === 'boolean') {
        const ok = profile.isRuralHousehold === true;
        checks.push({
          id: 'rural_household',
          label: 'Rural Household (Gram Panchayat)',
          passed: ok,
          detail: ok
            ? 'Rural household status verified'
            : 'Restricted to rural households under Gram Panchayat'
        });
      } else {
        checks.push({
          id: 'rural_household',
          label: 'Rural Household (Gram Panchayat)',
          passed: null,
          detail: 'Requires confirmation: Rural household residence'
        });
      }
    }

    // 5. Shared Income Ceiling Check
    if (typeof rules.maxIncomeInr === 'number') {
      if (profile.familyIncome !== null) {
        const ok = profile.familyIncome <= rules.maxIncomeInr;
        checks.push({
          id: 'income',
          label: `Income <= ${formatCompactInr(rules.maxIncomeInr)}`,
          passed: ok,
          detail: ok
            ? `${formatCompactInr(profile.familyIncome)} <= ${formatCompactInr(rules.maxIncomeInr)}`
            : `${formatCompactInr(profile.familyIncome)} exceeds ${formatCompactInr(rules.maxIncomeInr)} ceiling`
        });
      } else {
        checks.push({
          id: 'income',
          label: `Income <= ${formatCompactInr(rules.maxIncomeInr)}`,
          passed: null,
          detail: 'Annual income pending'
        });
      }
    }

    const passedCount = checks.filter((c) => c.passed === true).length;
    const failedChecks = checks.filter((c) => c.passed === false);
    const failedCount = failedChecks.length;
    const pendingCount = checks.filter((c) => c.passed === null).length;

    // Course/education level, gender, domicile (state), social category, and special mandatory statuses are hard disqualifiers.
    // Never mark a scheme almost_eligible if a hard disqualifier fails.
    const HARD_DISQUALIFIER_IDS = new Set([
      'course',
      'gender',
      'state',
      'category',
      'orphan_martyr',
      'disability',
      'widow',
      'maternity',
      'shg_member',
      'rural_household'
    ]);
    const hasHardDisqualifier = failedChecks.some((c) => HARD_DISQUALIFIER_IDS.has(c.id));

    let status: SchemeEvaluation['status'];
    let almostEligibleReason: string | null = null;

    if (failedCount === 0 && pendingCount === 0) {
      status = 'eligible';
    } else if (hasHardDisqualifier) {
      status = 'ineligible';
    } else if (failedCount === 1) {
      status = 'almost_eligible';
      almostEligibleReason = `Almost eligible for ${scheme.shortName} — missed only 1 rule: ${failedChecks[0].detail}`;
    } else if (failedCount === 0 && pendingCount > 0) {
      status = 'potential';
    } else {
      status = 'ineligible';
    }

    const statusWeight =
      status === 'eligible'
        ? 100
        : status === 'potential'
          ? 75
          : status === 'almost_eligible'
            ? 50
            : 10;

    const score = Math.max(0, statusWeight + passedCount * 4 - failedCount * 15 - pendingCount * 3);

    evaluations.push({
      scheme,
      status,
      score,
      ruleChecks: checks,
      passedCount,
      failedCount,
      pendingCount,
      almostEligibleReason
    });
  }

  return evaluations.sort((a, b) => {
    const rank = { eligible: 0, potential: 1, almost_eligible: 2, ineligible: 3 };
    if (rank[a.status] !== rank[b.status]) {
      return rank[a.status] - rank[b.status];
    }
    if (b.score !== a.score) return b.score - a.score;
    return b.scheme.annualBenefitInr - a.scheme.annualBenefitInr;
  });
}

export interface EvaluationFilterSummary {
  totalEvaluated: number;
  eligibleCount: number;
  potentialCount: number;
  almostEligibleCount: number;
  ineligibleFilteredCount: number;
}

export function summarizeEvaluations(evaluations: SchemeEvaluation[]): EvaluationFilterSummary {
  const eligibleCount = evaluations.filter((e) => e.status === 'eligible').length;
  const potentialCount = evaluations.filter((e) => e.status === 'potential').length;
  const almostEligibleCount = evaluations.filter((e) => e.status === 'almost_eligible').length;
  const ineligibleFilteredCount = evaluations.filter((e) => e.status === 'ineligible').length;
  return {
    totalEvaluated: evaluations.length,
    eligibleCount,
    potentialCount,
    almostEligibleCount,
    ineligibleFilteredCount
  };
}

