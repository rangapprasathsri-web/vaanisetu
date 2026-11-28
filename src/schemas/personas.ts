import { CitizenPersona, ScreeningCategory, SlotKey } from '../types';

export type FieldInputType = 'text' | 'number' | 'select' | 'boolean';

export interface PersonaFieldSchema {
  key: SlotKey;
  label: string;
  inputType: FieldInputType;
  placeholder?: string;
  options?: Array<{ value: string; label: string }>;
  step?: number;
  min?: number;
  max?: number;
  booleanTrueLabel?: string;
  booleanFalseLabel?: string;
  booleanInvertMeaning?: boolean;
}

export interface PersonaSchema {
  id: CitizenPersona;
  title: string;
  shortTitle: string;
  subtitle: string;
  accentGradient: string;
  pdfTitle: string;
  slots: PersonaFieldSchema[];
  requiredSlotOrder: SlotKey[];
}

export const FARMER_SLOTS: PersonaFieldSchema[] = [
  {
    key: 'citizenName',
    label: 'Farmer Name',
    inputType: 'text',
    placeholder: 'e.g., Murugan / Ramesh'
  },
  {
    key: 'landholdingAcres',
    label: 'Landholding (Acres)',
    inputType: 'number',
    placeholder: 'e.g., 2.5',
    min: 0,
    step: 0.25
  },
  {
    key: 'cropType',
    label: 'Primary Crop Type',
    inputType: 'text',
    placeholder: 'e.g., Paddy / Wheat / Cotton'
  },
  {
    key: 'state',
    label: 'State / UT',
    inputType: 'text',
    placeholder: 'e.g., Tamil Nadu, Punjab'
  },
  {
    key: 'familyIncome',
    label: 'Annual Income (₹)',
    inputType: 'number',
    placeholder: 'e.g., 120000',
    min: 0,
    step: 5000
  }
];

export const STUDENT_SLOTS: PersonaFieldSchema[] = [
  {
    key: 'citizenName',
    label: 'Student Name',
    inputType: 'text',
    placeholder: 'e.g., Kanimozhi / Aarav'
  },
  {
    key: 'course',
    label: 'Course / Class',
    inputType: 'select',
    options: [
      { value: 'school_9_10', label: 'Class 9 / Class 10 (High School)' },
      { value: 'class_11_12', label: 'Class 11 / Class 12 (+1 / +2)' },
      { value: 'diploma', label: 'Diploma / Polytechnic / ITI' },
      { value: 'ug_general', label: 'Undergraduate (B.Sc / B.A / B.Com / BCA)' },
      { value: 'ug_engineering', label: 'B.E. / B.Tech (Engineering)' },
      { value: 'ug_medical', label: 'MBBS / Medical / Nursing' },
      { value: 'pg', label: 'Postgraduate (M.Sc / M.Tech / MA / MBA)' }
    ]
  },
  {
    key: 'state',
    label: 'State / UT',
    inputType: 'text',
    placeholder: 'e.g., Tamil Nadu, Uttar Pradesh'
  },
  {
    key: 'familyIncome',
    label: 'Annual Family Income (₹)',
    inputType: 'number',
    placeholder: 'e.g., 150000',
    min: 0,
    step: 5000
  },
  {
    key: 'category',
    label: 'Social Category',
    inputType: 'select',
    options: [
      { value: 'SC', label: 'SC' },
      { value: 'ST', label: 'ST' },
      { value: 'OBC', label: 'OBC' },
      { value: 'EWS', label: 'EWS' },
      { value: 'Minority', label: 'Minority' },
      { value: 'General', label: 'General' }
    ]
  },
  {
    key: 'marksPercent',
    label: 'Last Exam Marks (%)',
    inputType: 'number',
    placeholder: 'e.g., 88',
    min: 0,
    max: 100,
    step: 0.5
  },
  {
    key: 'gender',
    label: 'Gender',
    inputType: 'select',
    options: [
      { value: 'Female', label: 'Female' },
      { value: 'Male', label: 'Male' },
      { value: 'Other', label: 'Other' }
    ]
  },
  {
    key: 'govtSchool',
    label: 'Govt / Aided School (6–12)',
    inputType: 'boolean',
    booleanTrueLabel: 'Yes (Govt School)',
    booleanFalseLabel: 'No / Unset'
  },
  {
    key: 'firstGeneration',
    label: 'First-Gen Learner',
    inputType: 'boolean',
    booleanTrueLabel: 'Yes (First-Gen)',
    booleanFalseLabel: 'No / Unset'
  }
];

export const ARTISAN_SLOTS: PersonaFieldSchema[] = [
  {
    key: 'citizenName',
    label: 'Artisan / Owner Name',
    inputType: 'text',
    placeholder: 'e.g., Selvam / Rajesh'
  },
  {
    key: 'tradeType',
    label: 'Trade / Business Type',
    inputType: 'text',
    placeholder: 'e.g., Carpenter, Tailor, Potter, Street Vendor'
  },
  {
    key: 'age',
    label: 'Age (Years)',
    inputType: 'number',
    placeholder: 'e.g., 28',
    min: 14,
    max: 90,
    step: 1
  },
  {
    key: 'state',
    label: 'State / UT',
    inputType: 'text',
    placeholder: 'e.g., Tamil Nadu, Rajasthan'
  },
  {
    key: 'familyInGovtService',
    label: 'Family Member in Govt Service?',
    inputType: 'boolean',
    booleanTrueLabel: 'Yes (In Govt Service)',
    booleanFalseLabel: 'No Govt Employee in Family'
  },
  {
    key: 'familyIncome',
    label: 'Annual Income (₹)',
    inputType: 'number',
    placeholder: 'e.g., 180000',
    min: 0,
    step: 5000
  }
];

export const STARTUP_SLOTS: PersonaFieldSchema[] = [
  {
    key: 'citizenName',
    label: 'Applicant Name',
    inputType: 'text',
    placeholder: 'e.g., Arjun / Priya'
  },
  {
    key: 'sector',
    label: 'Domain / Skill Sector',
    inputType: 'text',
    placeholder: 'e.g., AI / SaaS, Hardware / IoT, Skilling'
  },
  {
    key: 'age',
    label: 'Age (Years)',
    inputType: 'number',
    placeholder: 'e.g., 24',
    min: 15,
    max: 75,
    step: 1
  },
  {
    key: 'state',
    label: 'State / UT',
    inputType: 'text',
    placeholder: 'e.g., Karnataka, Tamil Nadu'
  },
  {
    key: 'familyIncome',
    label: 'Annual Income (₹)',
    inputType: 'number',
    placeholder: 'e.g., 400000',
    min: 0,
    step: 10000
  }
];

export const GENERAL_SLOTS: PersonaFieldSchema[] = [
  {
    key: 'citizenName',
    label: 'Citizen Name',
    inputType: 'text',
    placeholder: 'e.g., Anita / Ravi'
  },
  {
    key: 'state',
    label: 'State / UT',
    inputType: 'text',
    placeholder: 'e.g., Maharashtra, Delhi'
  },
  {
    key: 'age',
    label: 'Age (Years)',
    inputType: 'number',
    placeholder: 'e.g., 30',
    min: 1,
    max: 100,
    step: 1
  },
  {
    key: 'familyIncome',
    label: 'Annual Household Income (₹)',
    inputType: 'number',
    placeholder: 'e.g., 200000',
    min: 0,
    step: 5000
  }
];

export const CATEGORY_LABELS: Record<ScreeningCategory, string> = {
  farmer: 'Agriculture / Farmer',
  student: 'Education / Student',
  artisan: 'Small Business / Artisan',
  startup: 'Startup / Skilling & Tech',
  general: 'Civic & Welfare Services'
};

export const PERSONA_SCHEMAS: Record<CitizenPersona, PersonaSchema> = {
  farmer: {
    id: 'farmer',
    title: 'Farmer',
    shortTitle: 'Farmer',
    subtitle: 'PM-KISAN, PMFBY crop insurance, Kisan Credit Card & Soil Health Card',
    accentGradient: 'from-emerald-400/25 to-lime-500/20',
    pdfTitle: 'Download Farmer Welfare & KCC Application PDF',
    slots: FARMER_SLOTS,
    requiredSlotOrder: ['citizenName', 'landholdingAcres', 'cropType', 'state', 'familyIncome']
  },
  student: {
    id: 'student',
    title: 'Student',
    shortTitle: 'Student',
    subtitle: 'NSP 2026–27 & State scholarships with pre-filled application PDF',
    accentGradient: 'from-sky-400/25 to-indigo-500/20',
    pdfTitle: 'Download Pre-Filled Scholarship Application PDF',
    slots: STUDENT_SLOTS,
    requiredSlotOrder: [
      'citizenName',
      'course',
      'state',
      'familyIncome',
      'category',
      'marksPercent',
      'gender'
    ]
  },
  artisan: {
    id: 'artisan',
    title: 'Small Business / Artisan',
    shortTitle: 'Business / Artisan',
    subtitle: 'PM Vishwakarma (18 trades), PM SVANidhi & PM MUDRA collateral-free loans',
    accentGradient: 'from-amber-400/25 to-orange-500/20',
    pdfTitle: 'Download Artisan Toolkit & Credit Eligibility PDF',
    slots: ARTISAN_SLOTS,
    requiredSlotOrder: ['citizenName', 'tradeType', 'age', 'state', 'familyInGovtService']
  },
  counselor: {
    id: 'counselor',
    title: 'Teacher / CSC Volunteer',
    shortTitle: 'Teacher / CSC',
    subtitle: 'Rapid-fire multi-citizen screening across Farmers, Students & Artisans',
    accentGradient: 'from-indigo-400/25 to-violet-500/20',
    pdfTitle: 'Download Verified Citizen Screening Summary PDF',
    slots: STUDENT_SLOTS,
    requiredSlotOrder: ['citizenName', 'state']
  }
};

export function getSlotsForCategory(category: ScreeningCategory): PersonaFieldSchema[] {
  if (category === 'startup') return STARTUP_SLOTS;
  if (category === 'general') return GENERAL_SLOTS;
  return PERSONA_SCHEMAS[category].slots;
}

export function getRequiredOrderForCategory(category: ScreeningCategory): SlotKey[] {
  if (category === 'startup') {
    return ['citizenName', 'sector', 'age', 'state'];
  }
  if (category === 'general') {
    return ['citizenName', 'state', 'familyIncome', 'age'];
  }
  return PERSONA_SCHEMAS[category].requiredSlotOrder;
}

export const PM_VISHWAKARMA_TRADES = [
  'Carpenter',
  'Boat Maker',
  'Armourer',
  'Blacksmith',
  'Hammer & Tool Kit Maker',
  'Locksmith',
  'Goldsmith',
  'Potter',
  'Sculptor',
  'Cobbler',
  'Mason',
  'Basket / Mat / Broom Maker',
  'Doll & Toy Maker',
  'Barber',
  'Garland Maker',
  'Washerman',
  'Tailor',
  'Fishing Net Maker'
] as const;

