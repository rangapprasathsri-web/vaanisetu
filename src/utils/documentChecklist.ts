import { LanguageCode, SchemeDefinition, SchemeEvaluation, ScreeningCategory } from '../types';

export interface NormalizedDoc {
  key: string;
  label: string;
  schemeIds: string[];
}

export type DocCheckStatus = 'ready' | 'missing';

interface CanonicalRule {
  key: string;
  label: string;
  patterns: RegExp[];
}

const CANONICAL_RULES: CanonicalRule[] = [
  {
    key: 'aadhaar',
    label: 'Aadhaar Card',
    patterns: [/\baadhaar\b/i, /\baadhar\b/i, /\buid\b/i]
  },
  {
    key: 'bank_passbook',
    label: 'Bank Passbook (NPCI Linked)',
    patterns: [/\bbank\b/i, /\bpassbook\b/i, /\bnpci\b/i, /\bifsc\b/i]
  },
  {
    key: 'income_cert',
    label: 'Income Certificate',
    patterns: [/\bincome\b/i]
  },
  {
    key: 'community_cert',
    label: 'Caste / Community Certificate',
    patterns: [/\bcaste\b/i, /\bcommunity\b/i, /\bobc\b/i, /\bsc\/st\b/i, /\bminority\b/i]
  },
  {
    key: 'marksheet',
    label: 'Latest Marksheet',
    patterns: [/\bmarksheet\b/i, /\bmarks\b/i, /\b10th\b/i, /\b12th\b/i, /\bexam\b/i]
  },
  {
    key: 'bonafide',
    label: 'College / School Bonafide ID',
    patterns: [/\bbonafide\b/i, /\badmission\b/i, /\bcollege\b/i, /\bschool\b/i, /\bid card\b/i]
  },
  {
    key: 'land_record',
    label: 'Land Ownership Proof (Patta / Chitta / Khasra)',
    patterns: [/\bland\b/i, /\bpatta\b/i, /\bkhatauni\b/i, /\bror\b/i, /\bchitta\b/i]
  },
  {
    key: 'ration_card',
    label: 'Ration Card',
    patterns: [/\bration\b/i]
  },
  {
    key: 'domicile',
    label: 'Domicile / Residence Certificate',
    patterns: [/\bdomicile\b/i, /\bresidence\b/i, /\bnativity\b/i]
  },
  {
    key: 'first_gen',
    label: 'First Graduate Certificate',
    patterns: [/\bfirst.?grad/i]
  },
  {
    key: 'trade_proof',
    label: 'Trade / Business Proof',
    patterns: [/\btrade\b/i, /\budyam\b/i, /\bvending\b/i, /\bartisan\b/i]
  }
];

const DEFAULT_DOCS_BY_PERSONA: Record<ScreeningCategory, string[]> = {
  student: [
    'Aadhaar Card',
    'Bank Passbook',
    'Income Certificate',
    'Caste / Community Certificate',
    'Latest Marksheet'
  ],
  farmer: ['Aadhaar Card', 'Land Record (Patta / Khatauni)', 'Bank Passbook'],
  artisan: ['Aadhaar Card', 'Bank Passbook', 'Trade / Business Proof', 'Ration Card'],
  startup: ['Aadhaar Card', 'Bank Passbook', 'Trade / Business Proof'],
  general: ['Aadhaar Card', 'Bank Passbook', 'Income Certificate', 'Ration Card']
};

export function canonicalizeDocument(raw: string): { key: string; label: string } {
  const trimmed = raw.trim();
  for (const rule of CANONICAL_RULES) {
    if (rule.patterns.some((re) => re.test(trimmed))) {
      return { key: rule.key, label: rule.label };
    }
  }
  const fallbackKey = trimmed
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  return { key: fallbackKey || 'other_doc', label: trimmed };
}

/**
 * Selects the top 3 matched schemes (eligible first, then partially eligible)
 * and extracts a deduplicated, capped (max 5) list of essential documents.
 */
export function getTopMatchedSchemes(evaluations: SchemeEvaluation[], limit = 3): SchemeEvaluation[] {
  const eligible = evaluations.filter((e) => e.status === 'eligible');
  const potential = evaluations.filter((e) => e.status === 'potential');
  const combined = [...eligible, ...potential];
  if (combined.length > 0) {
    return combined.slice(0, limit);
  }
  return evaluations.filter((e) => e.status !== 'ineligible').slice(0, limit);
}

export function extractTopDocuments(
  evaluations: SchemeEvaluation[],
  maxDocs = 5
): NormalizedDoc[] {
  const topSchemes = getTopMatchedSchemes(evaluations, 3);
  if (topSchemes.length === 0) return [];

  const docMap = new Map<string, NormalizedDoc>();

  for (const ev of topSchemes) {
    const rawDocs =
      ev.scheme.requiredDocuments && ev.scheme.requiredDocuments.length > 0
        ? ev.scheme.requiredDocuments
        : DEFAULT_DOCS_BY_PERSONA[ev.scheme.persona] || DEFAULT_DOCS_BY_PERSONA.general;

    for (const raw of rawDocs) {
      const { key, label } = canonicalizeDocument(raw);
      const existing = docMap.get(key);
      if (existing) {
        if (!existing.schemeIds.includes(ev.scheme.id)) {
          existing.schemeIds.push(ev.scheme.id);
        }
      } else {
        docMap.set(key, {
          key,
          label,
          schemeIds: [ev.scheme.id]
        });
      }
    }
  }

  return Array.from(docMap.values())
    .sort((a, b) => b.schemeIds.length - a.schemeIds.length)
    .slice(0, maxDocs);
}

const DOC_NO_RE =
  /\b(?:no|nope|nah|not\s+yet|not\s+ready|don'?t\s+have|dont\s+have|do\s+not\s+have|missing|nahi|nahin|na|illa|illai|illae|ledu|kaadu|alla|naa|nathi|illa)\b|இல்லை|नहीं|ना|లేదు|కాదు|അല്ല|ಇಲ್ಲ|नाही|না|ના|نہیں/i;

const DOC_YES_RE =
  /\b(?:yes|yeah|yep|yup|have\s+it|got\s+it|ready|available|haan|ha|haa|han|hanji|ji|aama|aamam|ama|amam|irukku|iruku|sari|seri|avunu|athe|howdu|ho|hyan|chhe|hai)\b|ஆமாம்|ஆம்|இருக்கு|சரி|हाँ|हां|जी|అవును|ఉంది|അതെ|ഉണ്ട്|ಹೌದು|ಇದೆ|होय|আছে|হ্যাঁ|હા|છે|ਹਾਂ|جی/i;

/**
 * Parses a spoken Yes/No reply across 11 Indian languages for Document Readiness Check.
 */
export function parseDocYesNoReply(text: string): 'yes' | 'no' | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  if (DOC_NO_RE.test(trimmed)) return 'no';
  if (DOC_YES_RE.test(trimmed)) return 'yes';
  return null;
}

export function computeSchemeDocReadiness(
  scheme: SchemeDefinition,
  docStatus: Record<string, DocCheckStatus>
): { readyCount: number; missingCount: number; totalChecked: number; isReady: boolean } | null {
  const checkedKeys = Object.keys(docStatus);
  if (checkedKeys.length === 0) return null;

  const rawDocs =
    scheme.requiredDocuments && scheme.requiredDocuments.length > 0
      ? scheme.requiredDocuments
      : DEFAULT_DOCS_BY_PERSONA[scheme.persona] || DEFAULT_DOCS_BY_PERSONA.general;

  const schemeKeys = Array.from(new Set(rawDocs.map((d) => canonicalizeDocument(d).key)));
  const relevantChecked = schemeKeys.filter((k) => k in docStatus);
  if (relevantChecked.length === 0) return null;

  const missingCount = relevantChecked.filter((k) => docStatus[k] === 'missing').length;
  const readyCount = relevantChecked.length - missingCount;

  return {
    readyCount,
    missingCount,
    totalChecked: relevantChecked.length,
    isReady: missingCount === 0
  };
}

export function buildDocReadinessSummary(
  topSchemes: SchemeEvaluation[],
  docs: NormalizedDoc[],
  docStatus: Record<string, DocCheckStatus>,
  lang: LanguageCode
): string {
  const readySchemes = topSchemes.filter((ev) => {
    const r = computeSchemeDocReadiness(ev.scheme, docStatus);
    return r !== null && r.isReady;
  }).length;

  const firstMissing = docs.find((d) => docStatus[d.key] === 'missing');

  if (!firstMissing) {
    if (lang === 'ta') {
      return `சிறப்பு! உங்கள் சிறந்த ${topSchemes.length} திட்டங்களுக்கும் தேவையான அனைத்து ஆவணங்களும் தயாராக உள்ளன.`;
    }
    if (lang === 'hi') {
      return `बहुत बढ़िया! आपकी टॉप ${topSchemes.length} योजनाओं के लिए सभी ज़रूरी दस्तावेज़ तैयार हैं।`;
    }
    return `Great news! All required documents are ready to apply for your top ${topSchemes.length} scheme${topSchemes.length > 1 ? 's' : ''}.`;
  }

  if (lang === 'ta') {
    return `${readySchemes} திட்டங்களுக்கு இப்போது விண்ணப்பிக்கலாம். முதலில் ${firstMissing.label} ஆவணத்தை அருகிலுள்ள e-Sevai அல்லது CSC மையத்தில் ஏற்பாடு செய்யுங்கள்.`;
  }
  if (lang === 'hi') {
    return `आप ${readySchemes} योजनाओं के लिए तुरंत आवेदन कर सकते हैं। सबसे पहले नज़दीकी CSC या तहसील केंद्र से ${firstMissing.label} बनवा लें।`;
  }
  return `You can apply for ${readySchemes} scheme${readySchemes === 1 ? '' : 's'} right now. First, arrange your ${firstMissing.label} at your nearest CSC or e-Sevai centre.`;
}

