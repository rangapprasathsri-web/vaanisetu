import en from './en.json';
import ta from './ta.json';
import hi from './hi.json';
import { CitizenPersona, LanguageCode, SampleScript } from '../types';

export interface LocalePack {
  meta: typeof en.meta;
  ui: typeof en.ui;
  prompts: typeof en.prompts;
  keywords: {
    confirmWords: string[];
    resetWords: string[];
    nextCitizenWords: string[];
    incomeMultipliers: Record<string, number>;
    govtSchoolWords: string[];
    firstGenWords: string[];
  };
}

export const LOCALE_PACKS: Record<'en' | 'ta' | 'hi', LocalePack> = {
  en,
  ta,
  hi
};

/** Returns the locale pack for the detected language, falling back cleanly to English. */
export function getLocalePack(lang: LanguageCode): LocalePack {
  return (LOCALE_PACKS as Partial<Record<LanguageCode, LocalePack>>)[lang] ?? en;
}

export const SUPPORTED_LANGUAGES: Array<{
  code: LanguageCode;
  speechLang: string;
  label: string;
  nativeLabel: string;
  badge: string;
}> = Object.values(LOCALE_PACKS).map((pack) => ({
  code: pack.meta.code as LanguageCode,
  speechLang: pack.meta.speechLang,
  label: pack.meta.label,
  nativeLabel: pack.meta.nativeLabel,
  badge: pack.meta.badge
}));

export const SAMPLE_VOICE_SCRIPTS: SampleScript[] = [
  // FARMER SCRIPTS (Tamil, Hindi, Tanglish, Hinglish, English)
  {
    id: 'farmer-ta',
    persona: 'farmer',
    screeningCategory: 'farmer',
    label: 'தமிழ் (Tamil)',
    tag: 'Tamil',
    speechLang: 'ta-IN',
    text: 'என் பெயர் முருகன், தமிழ்நாடு, 3 ஏக்கர் நிலம் உள்ளது, நெல் பயிர், ஆண்டு வருமானம் 1.2 லட்சம்.',
    description: 'Tamil Nadu paddy farmer (3 acres) -> Eligible for PM-KISAN, PMFBY, KCC, Soil Health Card'
  },
  {
    id: 'farmer-hi',
    persona: 'farmer',
    screeningCategory: 'farmer',
    label: 'हिन्दी (Hindi)',
    tag: 'Hindi',
    speechLang: 'hi-IN',
    text: 'मेरा नाम रमेश यादव है, उत्तर प्रदेश, 2 हेक्टेयर जमीन है, गेहूं की फसल, वार्षिक आय 1.5 लाख रुपये।',
    description: 'UP wheat farmer (2 hectares = 4.94 acres) -> All 4 Farmer schemes eligible'
  },
  {
    id: 'farmer-tanglish',
    persona: 'farmer',
    screeningCategory: 'farmer',
    label: 'Tanglish (Code-Mixed)',
    tag: 'Tanglish',
    speechLang: 'en-IN',
    text: 'En per Senthil, Tamil Nadu la 2.5 acre nilam irukku, sugarcane crop, annual income 1.8 latcham.',
    description: 'Tanglish sugarcane grower -> Instant PM-KISAN, PMFBY & KCC audit'
  },
  {
    id: 'farmer-hinglish',
    persona: 'farmer',
    screeningCategory: 'farmer',
    label: 'Hinglish (Code-Mixed)',
    tag: 'Hinglish',
    speechLang: 'en-IN',
    text: 'Farmer name Harpreet Singh, Punjab se hai, 4 acre landholding, cotton crop, family income 2.4 lakh.',
    description: 'Punjab cotton farmer in Hinglish -> Full Farmer audit trail'
  },
  {
    id: 'farmer-en',
    persona: 'farmer',
    screeningCategory: 'farmer',
    label: 'English (IN)',
    tag: 'English',
    speechLang: 'en-IN',
    text: 'I am Lakshmi Devi from Andhra Pradesh with 1.5 acres farming millets and annual income 95 thousand.',
    description: 'Millet smallholder farmer in English -> All 4 schemes matched'
  },

  // STUDENT SCRIPTS (Tamil, Hindi, Tanglish, Hinglish, English)
  {
    id: 'student-ta',
    persona: 'student',
    screeningCategory: 'student',
    label: 'தமிழ் (Tamil)',
    tag: 'Tamil',
    speechLang: 'ta-IN',
    text: 'என் பெயர் கனிமொழி, தமிழ்நாடு, அரசு பள்ளி மாணவி, இப்போது பி.இ. படிக்கிறேன், குடும்ப வருமானம் 1.5 லட்சம், OBC பிரிவு, 88 சதவீதம் மதிப்பெண்.',
    description: 'Female govt-school B.E. student in TN -> Pudhumai Penn + Pragati + PM-USP CSSS + Post-Matric OBC'
  },
  {
    id: 'student-hi',
    persona: 'student',
    screeningCategory: 'student',
    label: 'हिन्दी (Hindi)',
    tag: 'Hindi',
    speechLang: 'hi-IN',
    text: 'मेरा नाम आरव शर्मा है, मैं उत्तर प्रदेश से हूँ, 11वीं कक्षा का छात्र हूँ, परिवार की आय 1.8 लाख रुपये है, OBC वर्ग और 78 प्रतिशत अंक हैं।',
    description: 'Class 11 OBC student in UP -> PM YASASVI + Post-Matric OBC (NMMS Almost Eligible)'
  },
  {
    id: 'student-tanglish',
    persona: 'student',
    screeningCategory: 'student',
    label: 'Tanglish (Code-Mixed)',
    tag: 'Tanglish',
    speechLang: 'en-IN',
    text: 'My name is Karthik, Tamil Nadu govt school la 12th mudichan, ippo B.Sc first graduate, annual income 1.2 latcham, SC category, 82 percent marks.',
    description: 'First-gen Govt-school SC boy -> Tamil Pudhalvan + TN First Graduate + Post-Matric SC'
  },
  {
    id: 'student-hinglish',
    persona: 'student',
    screeningCategory: 'student',
    label: 'Hinglish (Code-Mixed)',
    tag: 'Hinglish',
    speechLang: 'en-IN',
    text: 'Student name Priya Verma, Maharashtra se hai, B.Tech engineering girl student, family income 2 lakh, SC category, 76 percent marks, first generation learner.',
    description: 'Hinglish B.Tech girl -> Eligible for Top Class SC & Pragati; Almost Eligible (1 rule) for PM-USP CSSS!'
  },
  {
    id: 'student-en',
    persona: 'student',
    screeningCategory: 'student',
    label: 'English (IN)',
    tag: 'English',
    speechLang: 'en-IN',
    text: 'I am Ananya Nair from Kerala studying B.Sc, my family income is 3.2 lakh, General category, and I scored 91 percent marks.',
    description: 'High-merit Science UG -> DST INSPIRE SHE + PM-USP CSSS'
  },

  // ARTISAN / SMALL BUSINESS SCRIPTS (Tamil, Hindi, Tanglish, Hinglish, English)
  {
    id: 'artisan-ta',
    persona: 'artisan',
    screeningCategory: 'artisan',
    label: 'தமிழ் (Tamil)',
    tag: 'Tamil',
    speechLang: 'ta-IN',
    text: 'என் பெயர் செல்வம், தச்சர் தொழில், வயது 32, தமிழ்நாடு, குடும்பத்தில் யாரும் அரசு வேலையில் இல்லை, வருமானம் 1.8 லட்சம்.',
    description: 'Tamil carpenter (32, no govt employee in family) -> PM Vishwakarma + PM MUDRA'
  },
  {
    id: 'artisan-hi',
    persona: 'artisan',
    screeningCategory: 'artisan',
    label: 'हिन्दी (Hindi)',
    tag: 'Hindi',
    speechLang: 'hi-IN',
    text: 'मेरा नाम मोहन कुमार है, मैं कुम्हार हूँ, उम्र 29 साल, राजस्थान से हूँ, परिवार में कोई सरकारी नौकरी में नहीं है, आय 1.5 लाख।',
    description: 'Hindi potter (29, Rajasthan, no govt service in family) -> PM Vishwakarma + PM MUDRA'
  },
  {
    id: 'artisan-tanglish',
    persona: 'artisan',
    screeningCategory: 'artisan',
    label: 'Tanglish (Code-Mixed)',
    tag: 'Tanglish',
    speechLang: 'en-IN',
    text: 'En per Mala, tailor business pannuren, age 27, Tamil Nadu, family la govt job yaarum illa, income 1.6 latcham.',
    description: 'Tanglish tailor -> PM Vishwakarma + PM SVANidhi + PM MUDRA'
  },
  {
    id: 'artisan-hinglish',
    persona: 'artisan',
    screeningCategory: 'artisan',
    label: 'Hinglish (Code-Mixed)',
    tag: 'Hinglish',
    speechLang: 'en-IN',
    text: 'Mera naam Irfan hai, carpenter ka kaam karta hoon, age 26, Uttar Pradesh, family member in govt service yes, income 2 lakh.',
    description: 'Hinglish carpenter WITH govt employee in family -> Almost Eligible (1 failed rule) for PM Vishwakarma!'
  },
  {
    id: 'artisan-en',
    persona: 'artisan',
    screeningCategory: 'artisan',
    label: 'English (IN)',
    tag: 'English',
    speechLang: 'en-IN',
    text: 'I am Suresh Patel from Gujarat, street vendor, age 34, no family member in government service, annual income 1.4 lakh.',
    description: 'English street vendor -> PM SVANidhi + PM MUDRA Yojana'
  },

  // COUNSELOR / TEACHER CSC VOLUNTEER SCRIPTS (Cross-persona rapid-fire)
  {
    id: 'counselor-ta',
    persona: 'counselor',
    screeningCategory: 'farmer',
    label: 'தமிழ் • Farmer',
    tag: 'Tamil',
    speechLang: 'ta-IN',
    text: 'என் பெயர் பழனி, தமிழ்நாடு, 2 ஏக்கர் நிலம், நெல் பயிர், வருமானம் 1.1 லட்சம்.',
    description: 'Rapid-fire Farmer intake in Tamil'
  },
  {
    id: 'counselor-hi',
    persona: 'counselor',
    screeningCategory: 'artisan',
    label: 'हिन्दी • Artisan',
    tag: 'Hindi',
    speechLang: 'hi-IN',
    text: 'मेरा नाम रेखा देवी है, दर्जी का काम, उम्र 30 साल, बिहार, परिवार में कोई सरकारी नौकरी में नहीं है, आय 1.4 लाख।',
    description: 'Rapid-fire Tailor artisan intake in Hindi'
  },
  {
    id: 'counselor-tanglish',
    persona: 'counselor',
    screeningCategory: 'student',
    label: 'Tanglish • Student',
    tag: 'Tanglish',
    speechLang: 'en-IN',
    text: 'My name is Divya, Tamil Nadu govt school student, studying B.E, annual income 1.5 latcham, OBC category, 86 percent marks, girl.',
    description: 'Rapid-fire Student intake in Tanglish'
  },
  {
    id: 'counselor-hinglish',
    persona: 'counselor',
    screeningCategory: 'artisan',
    label: 'Hinglish • Artisan',
    tag: 'Hinglish',
    speechLang: 'en-IN',
    text: 'Citizen name Ravi, barber trade, age 24, Madhya Pradesh, no family member in govt job, income 1.2 lakh.',
    description: 'Rapid-fire Barber intake in Hinglish'
  },
  {
    id: 'counselor-en',
    persona: 'counselor',
    screeningCategory: 'student',
    label: 'English • Next Citizen',
    tag: 'English',
    speechLang: 'en-IN',
    text: 'Save citizen and screen next citizen.',
    description: 'Voice command to snapshot current citizen to CSC queue and reset for next'
  }
];

export const NOISY_INPUT_SAMPLES: Record<CitizenPersona, { text: string; confidence: number }> = {
  farmer: {
    text: 'um maybe 2 acre paddy crop Tamil Nadu income around 1.4 lakh',
    confidence: 0.61
  },
  student: {
    text: 'uh B.Tech student Maharashtra income maybe 2.2 lakh OBC 79 percent',
    confidence: 0.58
  },
  artisan: {
    text: 'noise... carpenter work age 25 Gujarat no govt job income 1.5 lakh',
    confidence: 0.62
  },
  counselor: {
    text: 'um tailor age 28 Bihar no govt job income around 1.4 lakh',
    confidence: 0.6
  }
};

export function getSampleScriptsForPersona(persona: CitizenPersona): SampleScript[] {
  return SAMPLE_VOICE_SCRIPTS.filter((s) => s.persona === persona);
}

export interface UniversalSampleChip {
  id: string;
  chipLabel: string;
  tag: 'Tamil' | 'Hindi' | 'Tanglish' | 'English';
  text: string;
}

export const UNIVERSAL_QUICK_SAMPLES: UniversalSampleChip[] = [
  {
    id: 'uni-ta-student',
    chipLabel: 'Tamil Student',
    tag: 'Tamil',
    text: 'என் பெயர் கனிமொழி, தமிழ்நாடு, அரசு பள்ளி மாணவி, இப்போது பி.இ. படிக்கிறேன், குடும்ப வருமானம் 1.5 லட்சம், OBC பிரிவு, 88 சதவீதம் மதிப்பெண்.'
  },
  {
    id: 'uni-hi-farmer',
    chipLabel: 'Hindi Farmer',
    tag: 'Hindi',
    text: 'मेरा नाम रमेश यादव है, उत्तर प्रदेश, 2 हेक्टेयर जमीन है, गेहूं की फसल, वार्षिक आय 1.5 लाख रुपये।'
  },
  {
    id: 'uni-tanglish-artisan',
    chipLabel: 'Tanglish Artisan',
    tag: 'Tanglish',
    text: 'En per Selvam, Tamil Nadu, carpenter work, age 32, family la govt job yaarum illa, income 1.8 latcham.'
  },
  {
    id: 'uni-en-startup',
    chipLabel: 'English Engineer / Startup',
    tag: 'English',
    text: 'My name is Arjun from Karnataka, age 24, building an AI SaaS startup prototype, annual income 4 lakh.'
  }
];
