export type CitizenPersona = 'farmer' | 'student' | 'artisan' | 'counselor';

export type ScreeningCategory = 'farmer' | 'student' | 'artisan' | 'startup' | 'general';

export type LanguageCode =
  | 'en'
  | 'hi'
  | 'ta'
  | 'te'
  | 'ml'
  | 'kn'
  | 'mr'
  | 'bn'
  | 'gu'
  | 'pa'
  | 'ur';

export type CourseLevel =
  | 'school_9_10'
  | 'class_11_12'
  | 'diploma'
  | 'ug_general'
  | 'ug_engineering'
  | 'ug_medical'
  | 'pg';

export type SocialCategory = 'SC' | 'ST' | 'OBC' | 'EWS' | 'General' | 'Minority';

export type Gender = 'Female' | 'Male' | 'Other';

export type VoiceState = 'idle' | 'listening' | 'processing' | 'speaking';

export type SlotKey =
  | 'citizenName'
  | 'state'
  | 'familyIncome'
  | 'landholdingAcres'
  | 'cropType'
  | 'course'
  | 'category'
  | 'marksPercent'
  | 'gender'
  | 'govtSchool'
  | 'firstGeneration'
  | 'tradeType'
  | 'age'
  | 'familyInGovtService'
  | 'sector'
  | 'hasDisability'
  | 'isOrphanOrMartyrChild'
  | 'isWidow'
  | 'isPregnantOrLactating'
  | 'isShgMember'
  | 'isRuralHousehold';

export interface CitizenProfile {
  citizenName: string;
  state: string;
  familyIncome: number | null;
  // Farmer
  landholdingAcres: number | null;
  cropType: string;
  // Student
  course: CourseLevel | '';
  courseLabel: string;
  category: SocialCategory | '';
  marksPercent: number | null;
  gender: Gender | '';
  govtSchool: boolean | null;
  firstGeneration: boolean | null;
  // Small Business / Artisan
  tradeType: string;
  age: number | null;
  familyInGovtService: boolean | null;
  // Startup / Skilling / Professional
  sector: string;
  // Special Mandatory Eligibility Attributes (must be explicitly verified, never assumed true)
  hasDisability?: boolean | null;
  isOrphanOrMartyrChild?: boolean | null;
  isWidow?: boolean | null;
  isPregnantOrLactating?: boolean | null;
  isShgMember?: boolean | null;
  isRuralHousehold?: boolean | null;
}

export interface SchemeDefinition {
  id: string;
  persona: ScreeningCategory;
  name: string;
  shortName: string;
  provider: string;
  portal: string;
  annualBenefitInr: number;
  benefitSummary: string;
  deadline: string;
  requiredDocuments: string[];
  officialUrl: string;
  officialFee?: string;
  helpline?: string;
  applySteps?: string[];
  rules: {
    // Shared
    eligibleStates?: string[];
    maxIncomeInr?: number | null;
    // Farmer
    minLandAcres?: number;
    requiresCropType?: boolean;
    // Student
    eligibleCategories?: SocialCategory[];
    eligibleCourses?: CourseLevel[];
    eligibleGenders?: Gender[];
    minMarksPercent?: number | null;
    requiresGovtSchool?: boolean;
    requiresFirstGen?: boolean;
    // Artisan / Business
    notifiedTrades?: string[];
    requiresAnyTrade?: boolean;
    minAge?: number;
    maxAge?: number;
    disallowGovtFamilyMember?: boolean;
    // Startup / Skilling
    requiresSector?: boolean;
    // Special Mandatory Conditions (must be explicitly confirmed)
    requiresDisability?: boolean;
    requiresOrphanOrMartyr?: boolean;
    requiresWidow?: boolean;
    requiresPregnantOrLactating?: boolean;
    requiresShgMember?: boolean;
    requiresRuralHousehold?: boolean;
  };
}

export interface RuleCheck {
  id: string;
  label: string;
  passed: boolean | null;
  detail: string;
}

export type EligibilityStatus = 'eligible' | 'almost_eligible' | 'potential' | 'ineligible';

export interface SchemeEvaluation {
  scheme: SchemeDefinition;
  status: EligibilityStatus;
  score: number;
  ruleChecks: RuleCheck[];
  passedCount: number;
  failedCount: number;
  pendingCount: number;
  almostEligibleReason: string | null;
}

export interface TranscriptEntry {
  id: string;
  speaker: 'user' | 'assistant';
  text: string;
  timestamp: number;
  langTag: string;
  extractedSlots?: SlotKey[];
  confidence?: number;
}

export interface ScreenedCitizenRecord {
  id: string;
  screenedAt: number;
  category: ScreeningCategory;
  profile: CitizenProfile;
  eligibleCount: number;
  almostEligibleCount: number;
  topSchemes: string[];
  maxAnnualBenefitInr: number;
  verifiedByCounselor: boolean;
}

export interface SampleScript {
  id: string;
  persona: CitizenPersona;
  screeningCategory?: ScreeningCategory;
  label: string;
  tag: 'Tamil' | 'Hindi' | 'Tanglish' | 'Hinglish' | 'English';
  speechLang: 'ta-IN' | 'hi-IN' | 'en-IN';
  text: string;
  description: string;
}

export interface VaaniSessionState {
  persona: CitizenPersona;
  counselorCategory: ScreeningCategory;
  language: LanguageCode;
  profile: CitizenProfile;
  slotConfidence: Partial<Record<SlotKey, number>>;
  confirmedLowConfSlots: SlotKey[];
  transcript: TranscriptEntry[];
  isConfirmed: boolean;
  counselorQueue: ScreenedCitizenRecord[];
  ttsEnabled: boolean;
  simulatedOffline: boolean;
  updatedAt: number;
}
