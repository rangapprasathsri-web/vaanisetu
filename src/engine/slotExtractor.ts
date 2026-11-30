import { LOCALE_PACKS } from '../locales';
import { getRequiredOrderForCategory } from '../schemas/personas';
import {
  CitizenProfile,
  CourseLevel,
  Gender,
  ScreeningCategory,
  SlotKey,
  SocialCategory
} from '../types';

export interface ExtractionResult {
  updatedProfile: CitizenProfile;
  extractedSlots: SlotKey[];
  detectedCategory: ScreeningCategory | null;
  isConfirmCommand: boolean;
  isResetCommand: boolean;
  isNextCitizenCommand: boolean;
}

const STATE_ALIASES: Array<{ canonical: string; patterns: RegExp[] }> = [
  {
    canonical: 'Tamil Nadu',
    patterns: [/\btamil\s*nadu\b/i, /\btamilnadu\b/i, /\bchennai\b/i, /\bmadurai\b/i, /\bcoimbatore\b/i, /தமிழ்\s*நாடு/u, /தமிழ்நாடு/u, /तमिलनाडु/u]
  },
  {
    canonical: 'Uttar Pradesh',
    patterns: [/\buttar\s*pradesh\b/i, /\blucknow\b/i, /\bvaranasi\b/i, /\bkanpur\b/i, /उत्तर\s*प्रदेश/u, /உத்தரப்?\s*பிரதேசம்/u]
  },
  {
    canonical: 'Maharashtra',
    patterns: [/\bmaharashtra\b/i, /\bmumbai\b/i, /\bpune\b/i, /\bnagpur\b/i, /महाराष्ट्र/u, /மகாராஷ்டிரா/u]
  },
  {
    canonical: 'Kerala',
    patterns: [/\bkerala\b/i, /\bkochi\b/i, /\btrivandrum\b/i, /केरल/u, /கேரளா/u, /കേരളം/u]
  },
  {
    canonical: 'Karnataka',
    patterns: [/\bkarnataka\b/i, /\bbengaluru\b/i, /\bbangalore\b/i, /कर्नाटक/u, /கர்நாடகா/u, /ಕರ್ನಾಟಕ/u]
  },
  {
    canonical: 'Bihar',
    patterns: [/\bbihar\b/i, /\bpatna\b/i, /बिहार/u, /பீகார்/u]
  },
  {
    canonical: 'Delhi',
    patterns: [/\bdelhi\b/i, /\bnew\s*delhi\b/i, /दिल्ली/u, /டெல்லி/u]
  },
  {
    canonical: 'Rajasthan',
    patterns: [/\brajasthan\b/i, /\bjaipur\b/i, /राजस्थान/u, /ராஜஸ்தான்/u]
  },
  {
    canonical: 'West Bengal',
    patterns: [/\bwest\s*bengal\b/i, /\bkolkata\b/i, /पश्चिम\s*बंगाल/u, /পশ্চিমবঙ্গ/u, /কলকাতা/u]
  },
  {
    canonical: 'Andhra Pradesh',
    patterns: [/\bandhra\s*pradesh\b/i, /\bvijayawada\b/i, /\bvisakhapatnam\b/i, /आंध्र\s*प्रदेश/u, /ఆంధ్ర\s*ప్రదేశ్/u]
  },
  {
    canonical: 'Telangana',
    patterns: [/\btelangana\b/i, /\bhyderabad\b/i, /तेलंगाना/u, /తెలంగాణ/u]
  },
  {
    canonical: 'Gujarat',
    patterns: [/\bgujarat\b/i, /\bahmedabad\b/i, /\bsurat\b/i, /गुजरात/u]
  },
  {
    canonical: 'Madhya Pradesh',
    patterns: [/\bmadhya\s*pradesh\b/i, /\bbhopal\b/i, /\bindore\b/i, /मध्य\s*प्रदेश/u]
  },
  {
    canonical: 'Odisha',
    patterns: [/\bodisha\b/i, /\borissa\b/i, /\bbhubaneswar\b/i, /ओडिशा/u]
  },
  {
    canonical: 'Punjab',
    patterns: [/\bpunjab\b/i, /\bludhiana\b/i, /पंजाब/u]
  },
  {
    canonical: 'Haryana',
    patterns: [/\bharyana\b/i, /\bgurugram\b/i, /हरियाणा/u]
  },
  {
    canonical: 'Assam',
    patterns: [/\bassam\b/i, /\bguwahati\b/i, /असम/u]
  },
  {
    canonical: 'Jharkhand',
    patterns: [/\bjharkhand\b/i, /\branchi\b/i, /झारखंड/u]
  }
];

const COURSE_RULES: Array<{ level: CourseLevel; label: string; patterns: RegExp[] }> = [
  {
    level: 'ug_engineering',
    label: 'B.E. / B.Tech (Engineering)',
    patterns: [/\bb\.?\s*tech\b/i, /\bb\.?\s*e\.?\b/i, /\bengineering\b/i, /\bb\.?\s*arch\b/i, /பி\.?\s*இ\.?/u, /பி\.?\s*டெக்/u, /இன்ஜினியரிங்/u, /बी\.?\s*टेक/u, /इंजीनियरिंग/u]
  },
  {
    level: 'ug_medical',
    label: 'MBBS / Medical / Nursing',
    patterns: [/\bmbbs\b/i, /\bbds\b/i, /\bmedical\b/i, /\bnursing\b/i, /மருத்துவம்/u, /मेडिकल/u]
  },
  {
    level: 'pg',
    label: 'Postgraduate (M.Sc / M.Tech / MA / MBA)',
    patterns: [/\bm\.?\s*tech\b/i, /\bm\.?\s*sc\b/i, /\bmba\b/i, /\bmca\b/i, /\bpost\s*graduate\b/i, /\bmasters?\b/i, /முதுகலை/u, /एम\.?\s*एससी/u]
  },
  {
    level: 'diploma',
    label: 'Diploma / Polytechnic / ITI',
    patterns: [/\bdiploma\b/i, /\bpolytechnic\b/i, /\biti\b/i, /டிப்ளமோ/u, /डिप्लोमा/u]
  },
  {
    level: 'ug_general',
    label: 'Undergraduate (B.Sc / B.A / B.Com / BCA)',
    patterns: [/\bb\.?\s*sc\b/i, /\bb\.?\s*com\b/i, /\bb\.?\s*a\.?\b/i, /\bbca\b/i, /\bbba\b/i, /\bundergraduate\b/i, /\bdegree\b/i, /பி\.?\s*எஸ்சி/u, /बी\.?\s*एससी/u, /स्नातक/u]
  },
  {
    level: 'class_11_12',
    label: 'Class 11 / Class 12 (+1 / +2)',
    patterns: [/\b11\s*th\b/i, /\b12\s*th\b/i, /\bclass\s*1[12]\b/i, /\bplus\s*(?:one|two)\b/i, /\+1|\+2/, /1[12]-?ஆம்/u, /1[12]वीं/u]
  },
  {
    level: 'school_9_10',
    label: 'Class 9 / Class 10 (High School)',
    patterns: [/\b9\s*th\b/i, /\b10\s*th\b/i, /\bclass\s*(?:9|10)\b/i, /\bsslc\b/i, /(?:9|10)-?ஆம்/u, /(?:9|10)वीं/u]
  }
];

const CATEGORY_RULES: Array<{ category: SocialCategory; patterns: RegExp[] }> = [
  {
    category: 'SC',
    patterns: [/(?<![bBmM]\.)\bsc\b/i, /\bscheduled\s*caste\b/i, /\badi\s*dravidar\b/i, /பட்டியல்\s*இனம்/u, /अनुसूचित\s*जाति/u]
  },
  {
    category: 'ST',
    patterns: [/(?<![bBmM]\.)\bst\b(?!\.)/i, /\bscheduled\s*tribe\b/i, /பழங்குடியினர்/u, /अनुसूचित\s*जनजाति/u]
  },
  {
    category: 'OBC',
    patterns: [/\bobc\b/i, /\bmbc\b/i, /\bebc\b/i, /\bbc\b/i, /\bdnt\b/i, /\bother\s*backward\b/i, /பிற்படுத்தப்பட்ட/u, /अन्य\s*पिछड़ा/u]
  },
  {
    category: 'EWS',
    patterns: [/\bews\b/i, /\beconomically\s*weaker\b/i]
  },
  {
    category: 'Minority',
    patterns: [/\bminority\b/i, /\bmuslim\b/i, /\bchristian\b/i, /\bsikh\b/i, /\bjain\b/i, /\bbuddhist\b/i, /சிறுபான்மை/u, /अल्पसंख्यक/u]
  },
  {
    category: 'General',
    patterns: [/\bgeneral\b/i, /\boc\b/i, /\bopen\s*category\b/i, /பொது/u, /सामान्य/u]
  }
];

const CROP_RULES: Array<{ canonical: string; patterns: RegExp[] }> = [
  { canonical: 'Paddy / Rice', patterns: [/\bpaddy\b/i, /\brice\b/i, /நெல்/u, /धान/u, /चावल/u, /వరి/u, /ಭತ್ತ/u, /നെല്ല്/u, /ধান/u] },
  { canonical: 'Wheat', patterns: [/\bwheat\b/i, /கோதுமை/u, /गेहूँ|गेहूं/u, /ಗೋಧಿ/u, /গম/u] },
  { canonical: 'Sugarcane', patterns: [/\bsugarcane\b/i, /கரும்பு/u, /गन्ना/u, /చెరకు/u, /ಕಬ್ಬು/u] },
  { canonical: 'Cotton', patterns: [/\bcotton\b/i, /பருத்தி/u, /कपास/u, /పత్తి/u, /ಹತ್ತಿ/u] },
  { canonical: 'Millets', patterns: [/\bmillets?\b/i, /\bragi\b/i, /\bbajra\b/i, /\bjowar\b/i, /சிறுதானியம்/u, /बाजरा/u, /రాగులు/u, /ರಾಗಿ/u] },
  { canonical: 'Pulses', patterns: [/\bpulses?\b/i, /\bdal\b/i, /பருப்பு/u, /दाल/u] },
  { canonical: 'Vegetables', patterns: [/\bvegetables?\b/i, /\btomato\b/i, /\bonion\b/i, /காய்கறி/u, /सब्जी/u] },
  { canonical: 'Oilseeds / Groundnut', patterns: [/\bgroundnut\b/i, /\bmustard\b/i, /\bsoybean\b/i, /நிலக்கடலை/u, /सरसों/u] }
];

const TRADE_RULES: Array<{ canonical: string; patterns: RegExp[] }> = [
  { canonical: 'Carpenter', patterns: [/\bcarpenter\b/i, /\bwoodwork\b/i, /தச்சர்/u, /बढ़ई/u] },
  { canonical: 'Tailor', patterns: [/\btailor(?:ing|s)?\b/i, /\bstitch(?:ing)?\b/i, /\bdarzi\b/i, /\bthaiyal\b/i, /தையல்(?:காரர்)?/u, /दर्जी/u] },
  { canonical: 'Potter', patterns: [/\bpotter\b/i, /\bpottery\b/i, /குயவர்/u, /कुम्हार/u] },
  { canonical: 'Barber', patterns: [/\bbarber\b/i, /\bhaircut\b/i, /நாவிதர்|முடி\s*திருத்துபவர்/u, /नाई/u] },
  { canonical: 'Blacksmith', patterns: [/\bblacksmith\b/i, /கொல்லர்/u, /लोहार/u] },
  { canonical: 'Goldsmith', patterns: [/\bgoldsmith\b/i, /பொற்கொல்லர்/u, /सुनार/u] },
  { canonical: 'Cobbler', patterns: [/\bcobbler\b/i, /\bshoemaker\b/i, /செருப்பு/u, /मोची/u] },
  { canonical: 'Mason', patterns: [/\bmason\b/i, /\bbricklayer\b/i, /கொத்தனார்/u, /राजमिस्त्री/u] },
  { canonical: 'Basket / Mat / Broom Maker', patterns: [/\bbasket\b/i, /\bmat\s*maker\b/i, /\bbroom\b/i, /\bweaver\b/i, /நெசவாளர்/u, /बुनकर/u] },
  { canonical: 'Washerman', patterns: [/\bwasherman\b/i, /\bdhobi\b/i, /சலவை/u, /धोबी/u] },
  { canonical: 'Garland Maker', patterns: [/\bgarland\b/i, /பூக்காரர்/u, /माली/u] },
  { canonical: 'Sculptor', patterns: [/\bsculptor\b/i, /சிற்பி/u, /मूर्तिकार/u] },
  { canonical: 'Boat Maker', patterns: [/\bboat\s*maker\b/i, /படகு/u] },
  { canonical: 'Fishing Net Maker', patterns: [/\bfishing\s*net\b/i, /மீன்\s*வலை/u] },
  { canonical: 'Doll & Toy Maker', patterns: [/\btoy\s*maker\b/i, /\bdoll\s*maker\b/i, /பொம்மை/u] },
  { canonical: 'Locksmith', patterns: [/\blocksmith\b/i, /பூட்டு/u] },
  { canonical: 'Hammer & Tool Kit Maker', patterns: [/\bhammer\b/i, /\btool\s*kit\b/i] },
  { canonical: 'Armourer', patterns: [/\barmourer\b/i, /\barmorer\b/i] },
  { canonical: 'Street Vendor', patterns: [/\bstreet\s*vendor\b/i, /\bvendor\b/i, /\bhawker\b/i, /தெரு\s*வியாபாரி/u, /रेहड़ी|ठेला/u] },
  { canonical: 'Kirana / Small Shop', patterns: [/\bkirana\b/i, /\bgrocery\b/i, /\bsmall\s*shop\b/i, /\btea\s*shop\b/i, /மளிகை/u, /दुकान/u] }
];

const SECTOR_RULES: Array<{ canonical: string; patterns: RegExp[] }> = [
  { canonical: 'AI / SaaS & Software', patterns: [/\bai\b/i, /\bsaas\b/i, /\bsoftware\b/i, /\bapp\b/i, /\bdeveloper\b/i, /\bcoding\b/i, /(?<![bBmM]\.)\btech\b/i, /\bstartup\b/i] },
  { canonical: 'Hardware / IoT & Robotics', patterns: [/\bhardware\b/i, /\biot\b/i, /\brobotics\b/i, /\bprototype\b/i, /\bdrone\b/i, /\bev\b/i] },
  { canonical: 'Digital Skilling & IT', patterns: [/\bskill\b/i, /\bskilling\b/i, /\btraining\b/i, /\bpmkvy\b/i, /\bupskill\b/i, /\bcertification\b/i] },
  { canonical: 'MSME / Service Venture', patterns: [/\bmsme\b/i, /\bpmegp\b/i, /\bventure\b/i, /\bfreelance\b/i] }
];

function includesKeyword(normalizedText: string, word: string): boolean {
  const lowerWord = word.toLowerCase();
  if (/^[a-z0-9\s]+$/i.test(lowerWord)) {
    const escaped = lowerWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?:^|\\b)${escaped}(?:\\b|$)`, 'i').test(normalizedText);
  }
  return normalizedText.includes(lowerWord);
}

function extractName(text: string): string | null {
  const stopTail =
    '(?:,|\\.|\\bfrom\\b|\\bwith\\b|\\bstudying\\b|\\bin\\b|\\bse\\b|\\bhai\\b|\\bclass\\b|\\bannual\\b|\\bincome\\b|\\bfamily\\b|\\bgovt\\b|\\bgovernment\\b|\\btamil\\s*nadu\\b|\\buttar\\s*pradesh\\b|\\bmaharashtra\\b|\\bkerala\\b|\\bkarnataka\\b|\\bgujarat\\b|\\bpunjab\\b|\\bandhra\\b|தமிழ்|அரசு|இப்போது|குடும்ப|வகுப்பு|தச்சர்|से|हूँ|है|परिवार|$)';

  const patterns = [
    new RegExp(
      `(?:my\\s+name\\s+is|student\\s+name\\s*(?:is|:)?|farmer\\s+name\\s*(?:is|:)?|citizen\\s+name\\s*(?:is|:)?|name\\s+is|i\\s+am|i'm|this\\s+is)\\s+([A-Za-z][A-Za-z\\s]{1,32}?)(?=${stopTail})`,
      'i'
    ),
    new RegExp(
      `(?:en\\s+per|en\\s+peyar|mera\\s+naam|en\\s+paiyan|en\\s+ponnu|meri\\s+beti|mera\\s+beta)\\s+([A-Za-z][A-Za-z\\s]{1,28}?)(?=${stopTail})`,
      'i'
    ),
    /என்\s*பெயர்\s+([^\s,।.]+(?:\s+[^\s,।.]+)?)/u,
    /मेरा\s*नाम\s+([^\s,।.]+(?:\s+[^\s,।.]+)?)(?=\s+है|\s*,|\s*मैं|$)/u
  ];

  for (const regex of patterns) {
    const match = text.match(regex);
    if (match && match[1]) {
      const candidate = match[1].replace(/\b(is|hai|ka|ki|from|se)\b$/i, '').trim();
      if (candidate.length >= 2 && !/^\d+$/.test(candidate)) {
        return candidate
          .split(/\s+/)
          .map((w) => (/[A-Za-z]/.test(w[0]) ? w[0].toUpperCase() + w.slice(1) : w))
          .join(' ');
      }
    }
  }
  return null;
}

function normalizeIndicNumberWords(text: string): string {
  return text
    .replace(/डेढ़/gu, '1.5')
    .replace(/एक/gu, '1')
    .replace(/दो/gu, '2')
    .replace(/तीन/gu, '3')
    .replace(/ஒரு|ஒன்று/gu, '1')
    .replace(/இரண்டு/gu, '2');
}

function extractIncome(text: string): number | null {
  const normalized = normalizeIndicNumberWords(text)
    .toLowerCase()
    .replace(/,/g, '')
    .replace(/\bone\s+and\s+a\s+half\b/g, '1.5')
    .replace(/\btwo\s+and\s+a\s+half\b/g, '2.5')
    .replace(/\ba\s+lakh\b/g, '1 lakh')
    .replace(/\ba\s+crore\b/g, '1 crore');

  const wordNumMap: Record<string, number> = {
    half: 0.5,
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
    eleven: 11,
    twelve: 12,
    fifteen: 15,
    twenty: 20,
    'twenty-five': 25,
    'twenty five': 25,
    thirty: 30,
    forty: 40,
    fifty: 50,
    sixty: 60,
    seventy: 70,
    eighty: 80,
    ninety: 90,
    dedh: 1.5,
    'डेढ़': 1.5,
    dhai: 2.5,
    'ढाई': 2.5,
    ek: 1,
    एक: 1,
    oru: 1,
    ஒரு: 1,
    do: 2,
    दो: 2,
    rendu: 2,
    teen: 3,
    तीन: 3
  };

  const multipliers: Record<string, number> = {
    లక్ష: 100000,
    లక్షలు: 100000,
    ಲಕ್ಷ: 100000,
    ലക്ഷം: 100000,
    লাখ: 100000,
    লক্ষ: 100000,
    লাখো: 100000
  };
  Object.values(LOCALE_PACKS).forEach((pack) => {
    Object.entries(pack.keywords.incomeMultipliers).forEach(([k, v]) => {
      multipliers[k.toLowerCase()] = Number(v);
    });
  });

  const multiplierKeys = Object.keys(multipliers)
    .sort((a, b) => b.length - a.length)
    .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|');

  const numericMultRegex = new RegExp(`(\\d+(?:\\.\\d+)?)\\s*(${multiplierKeys})`, 'i');
  const numMatch = normalized.match(numericMultRegex);
  if (numMatch) {
    const val = parseFloat(numMatch[1]);
    const mult = multipliers[numMatch[2].toLowerCase()];
    if (!Number.isNaN(val) && mult) return Math.round(val * mult);
  }

  const wordKeys = Object.keys(wordNumMap).join('|');
  const wordMultRegex = new RegExp(`(?:^|\\s)(${wordKeys})\\s*(${multiplierKeys})`, 'iu');
  const wordMatch = normalized.match(wordMultRegex);
  if (wordMatch) {
    const val = wordNumMap[wordMatch[1].toLowerCase()];
    const mult = multipliers[wordMatch[2].toLowerCase()];
    if (val && mult) return Math.round(val * mult);
  }

  const rawIncomeRegex = /(?:income|வருமானம்|आय|rs\.?|₹)\s*(?:is|of|around|:)?\s*(\d{4,7})\b/i;
  const rawMatch = normalized.match(rawIncomeRegex);
  if (rawMatch) {
    const val = parseInt(rawMatch[1], 10);
    if (!Number.isNaN(val) && val >= 5000) return val;
  }

  return null;
}

function extractLandholdingAcres(text: string): number | null {
  const normalized = normalizeIndicNumberWords(text);
  const acreMatch = normalized.match(
    /(\d+(?:\.\d+)?)\s*(?:acres?|acre|ஏக்கர்|एकड़|एकर|ఎకరాలు|ఎకరం|ಎಕರೆ|ഏക്കർ|একর)/iu
  );
  if (acreMatch && acreMatch[1]) {
    const val = parseFloat(acreMatch[1]);
    if (!Number.isNaN(val) && val >= 0) return Math.round(val * 100) / 100;
  }

  const wordAcres: Record<string, number> = {
    half: 0.5,
    one: 1,
    oru: 1,
    ek: 1,
    two: 2,
    rendu: 2,
    do: 2,
    three: 3,
    moonu: 3,
    teen: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10
  };
  const wordAcreMatch = text
    .toLowerCase()
    .match(
      /\b(half|one|oru|ek|two|rendu|do|three|moonu|teen|four|five|six|seven|eight|nine|ten)\s*(?:acres?|acre|ஏக்கர்|एकड़|एकर|ఎకరాలు|ఎకరం|ಎಕರೆ|ഏക്കർ|একর)/iu
    );
  if (wordAcreMatch && wordAcreMatch[1]) {
    const val = wordAcres[wordAcreMatch[1].toLowerCase()];
    if (typeof val === 'number') return val;
  }

  const hectareMatch = text.match(
    /(\d+(?:\.\d+)?)\s*(?:hectares?|hectare|ha|ஹெக்டேர்|हेक्टेयर|హెక్టార్లు|ಹೆಕ್ಟೇರ್|ഹെക്ടർ|হেক্টর)/iu
  );
  if (hectareMatch && hectareMatch[1]) {
    const val = parseFloat(hectareMatch[1]);
    if (!Number.isNaN(val) && val >= 0) return Math.round(val * 2.47105 * 100) / 100;
  }

  return null;
}

function extractAge(text: string): number | null {
  const patterns = [
    /(?:age|வயது|उम्र)\s*(?:is|of|:)?\s*(\d{2})\b/iu,
    /\b(\d{2})\s*(?:years?\s*old|yrs?|साल|வயது)/iu
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m && m[1]) {
      const n = parseInt(m[1], 10);
      if (n >= 10 && n <= 95) return n;
    }
  }
  return null;
}

function extractFamilyInGovtService(text: string): boolean | null {
  const lower = text.toLowerCase();

  const negativePatterns = [
    /\bno\s+(?:family\s+member\s+in\s+)?(?:govt|government)\s*(?:service|job|employee)\b/i,
    /\bno\s+govt\s+(?:job|service)\b/i,
    /\bfamily\s+la\s+govt\s+job\s+(?:yaarum\s+)?illa\b/i,
    /அரசு\s*வேலையில்\s*இல்லை/u,
    /யாரும்\s*அரசு\s*வேலையில்\s*இல்லை/u,
    /सरकारी\s*नौकरी\s*में\s*नहीं/u,
    /सरकारी\s*नौकरी\s*नहीं/u
  ];
  if (negativePatterns.some((re) => re.test(lower))) {
    return false;
  }

  const positivePatterns = [
    /\bfamily\s+member\s+in\s+(?:govt|government)\s*(?:service|job)?\s*(?:is|:)?\s*yes\b/i,
    /\bgovt\s+(?:job|service|employee)\s+(?:in\s+family|yes)\b/i,
    /குடும்பத்தில்\s*அரசு\s*வேலை\s*(?:உள்ளது|இருக்கிறது)/u,
    /सरकारी\s*नौकरी\s*में\s*(?:है|हैं)/u
  ];
  if (positivePatterns.some((re) => re.test(lower))) {
    return true;
  }

  return null;
}

function extractMarks(text: string): number | null {
  const patterns = [
    /(\d{1,3}(?:\.\d+)?)\s*(?:%|percent|percentage|pct|சதவீதம்|சதவிகிதம்|प्रतिशत|टक्के|శాతం|ಶೇಕಡಾ|ശതമാനം|শতাংশ)/iu,
    /(?:marks|scored|score|percentage|மதிப்பெண்|अंक|गुण|మార్కులు|ಅಂಕ|മാർക്ക്|নম্বর)\s*(?:is|of|:)?\s*(\d{1,3}(?:\.\d+)?)/iu
  ];
  for (const regex of patterns) {
    const match = text.match(regex);
    if (match && match[1]) {
      const num = parseFloat(match[1]);
      if (!Number.isNaN(num) && num >= 1 && num <= 100) return Math.round(num * 10) / 10;
    }
  }
  return null;
}

function extractGender(text: string): Gender | null {
  const lower = text.toLowerCase();
  const femalePatterns = [
    /\bfemale\b/i, /\bgirl\b/i, /\bdaughter\b/i, /\bwoman\b/i, /\bhomemaker\b/i, /\bhousewife\b/i, /\bwidow\b/i, /\bmahila\b/i, /\bponnu\b/i, /\bmagal\b/i, /\bbeti\b/i,
    /மாணவி/u, /மகள்/u, /பெண்/u, /छात्रा/u, /लड़की/u, /बेटी/u, /महिला/u, /\b(?:she|her)\b/i
  ];
  if (femalePatterns.some((re) => re.test(lower))) return 'Female';

  const malePatterns = [
    /\bmale\b/i, /\bboy\b/i, /\bson\b/i, /\bpaiyan\b/i, /\bmagan\b/i, /\bbeta\b/i, /\bmudichan\b/i,
    /மாணவன்/u, /மகன்/u, /ஆண்/u, /छात्र(?![ा])/u, /लड़का/u, /बेटा/u, /\b(?:he|his)\b/i
  ];
  if (malePatterns.some((re) => re.test(lower))) return 'Male';
  return null;
}

export function extractSlotsFromUtterance(
  text: string,
  currentProfile: CitizenProfile,
  expectedSlot?: SlotKey | null
): ExtractionResult {
  const trimmed = text.trim();
  const normalized = trimmed.toLowerCase();
  const updated: CitizenProfile = { ...currentProfile };
  const extractedSlots: SlotKey[] = [];

  const allConfirmWords = Object.values(LOCALE_PACKS).flatMap((p) => p.keywords.confirmWords);
  const allResetWords = Object.values(LOCALE_PACKS).flatMap((p) => p.keywords.resetWords);
  const allNextWords = Object.values(LOCALE_PACKS).flatMap((p) => p.keywords.nextCitizenWords);
  const allGovtWords = Object.values(LOCALE_PACKS).flatMap((p) => p.keywords.govtSchoolWords);
  const allFirstGenWords = Object.values(LOCALE_PACKS).flatMap((p) => p.keywords.firstGenWords);

  const isResetCommand = allResetWords.some((w) => includesKeyword(normalized, w));
  const isNextCitizenCommand = allNextWords.some((w) => includesKeyword(normalized, w));
  const hasConfirmCue = allConfirmWords.some((w) => includesKeyword(normalized, w));

  const name = extractName(trimmed);
  if (name) {
    updated.citizenName = name;
    extractedSlots.push('citizenName');
  }

  for (const stateAlias of STATE_ALIASES) {
    if (stateAlias.patterns.some((re) => re.test(trimmed))) {
      updated.state = stateAlias.canonical;
      extractedSlots.push('state');
      break;
    }
  }

  const income = extractIncome(trimmed);
  if (income !== null) {
    updated.familyIncome = income;
    extractedSlots.push('familyIncome');
  } else if (expectedSlot === 'familyIncome') {
    const bareNum = trimmed.replace(/,/g, '').match(/\b(\d{4,7})\b/);
    if (bareNum) {
      const val = parseInt(bareNum[1], 10);
      if (!Number.isNaN(val) && val >= 1000) {
        updated.familyIncome = val;
        extractedSlots.push('familyIncome');
      }
    }
  }

  // Farmer slots
  const acres = extractLandholdingAcres(trimmed);
  if (acres !== null) {
    updated.landholdingAcres = acres;
    extractedSlots.push('landholdingAcres');
  } else if (expectedSlot === 'landholdingAcres') {
    const bareAcre = trimmed.match(/\b(\d+(?:\.\d+)?)\b/);
    if (bareAcre) {
      const val = parseFloat(bareAcre[1]);
      if (!Number.isNaN(val) && val >= 0 && val <= 500) {
        updated.landholdingAcres = Math.round(val * 100) / 100;
        extractedSlots.push('landholdingAcres');
      }
    }
  }

  for (const cropRule of CROP_RULES) {
    if (cropRule.patterns.some((re) => re.test(trimmed))) {
      updated.cropType = cropRule.canonical;
      extractedSlots.push('cropType');
      break;
    }
  }

  // Student slots
  for (const rule of COURSE_RULES) {
    if (rule.patterns.some((re) => re.test(trimmed))) {
      updated.course = rule.level;
      updated.courseLabel = rule.label;
      extractedSlots.push('course');
      break;
    }
  }

  for (const catRule of CATEGORY_RULES) {
    if (catRule.patterns.some((re) => re.test(trimmed))) {
      updated.category = catRule.category;
      extractedSlots.push('category');
      break;
    }
  }

  const marks = extractMarks(trimmed);
  if (marks !== null) {
    updated.marksPercent = marks;
    extractedSlots.push('marksPercent');
  }

  const gender = extractGender(trimmed);
  if (gender) {
    updated.gender = gender;
    extractedSlots.push('gender');
  }

  if (allGovtWords.some((w) => includesKeyword(normalized, w))) {
    updated.govtSchool = true;
    extractedSlots.push('govtSchool');
  }

  if (allFirstGenWords.some((w) => includesKeyword(normalized, w))) {
    updated.firstGeneration = true;
    extractedSlots.push('firstGeneration');
  }

  if (
    /\b(?:disabled|disability|specially[- ]?abled|handicapped|pwd|udid|divyang)\b|மாற்றுத்திறனாளி|दिव्यांग/i.test(
      trimmed
    )
  ) {
    updated.hasDisability = true;
    extractedSlots.push('hasDisability');
  }

  if (
    /\b(?:orphan|lost\s+(?:both\s+)?parents|armed\s+forces\s+martyr|martyr(?:'s)?\s+child|covid[- ]?(?:orphan|affected))\b|அனாதை|अनाथ|शहीद/i.test(
      trimmed
    )
  ) {
    updated.isOrphanOrMartyrChild = true;
    extractedSlots.push('isOrphanOrMartyrChild');
  }

  if (/\bwidow(?:ed)?\b|விதவை|विधवा/i.test(trimmed)) {
    updated.isWidow = true;
    extractedSlots.push('isWidow');
  }

  if (/\b(?:pregnant|pregnancy|lactating|expecting\s+mother|maternity)\b|கர்ப்பிணி|गर्भवती/i.test(trimmed)) {
    updated.isPregnantOrLactating = true;
    extractedSlots.push('isPregnantOrLactating');
  }

  if (/\b(?:shg|self[- ]?help\s+group)\b|சுயஉதவி|स्वयं\s*सहायता/i.test(trimmed)) {
    updated.isShgMember = true;
    extractedSlots.push('isShgMember');
  }

  if (/\b(?:rural|village|gram\s*panchayat|gramin)\b|கிராம|ग्रामीण|गांव/i.test(trimmed)) {
    updated.isRuralHousehold = true;
    extractedSlots.push('isRuralHousehold');
  }

  // Artisan / Small Business slots
  for (const tradeRule of TRADE_RULES) {
    if (tradeRule.patterns.some((re) => re.test(trimmed))) {
      updated.tradeType = tradeRule.canonical;
      extractedSlots.push('tradeType');
      break;
    }
  }

  const age = extractAge(trimmed);
  if (age !== null) {
    updated.age = age;
    extractedSlots.push('age');
  }

  const govtFam = extractFamilyInGovtService(trimmed);
  if (govtFam !== null) {
    updated.familyInGovtService = govtFam;
    extractedSlots.push('familyInGovtService');
  }

  // Startup / Skilling / Professional slots
  for (const sectorRule of SECTOR_RULES) {
    if (sectorRule.patterns.some((re) => re.test(trimmed))) {
      updated.sector = sectorRule.canonical;
      extractedSlots.push('sector');
      break;
    }
  }

  // Auto-detect citizen category if utterance strongly signals one
  const hasStudentSignal =
    extractedSlots.includes('course') ||
    extractedSlots.includes('marksPercent') ||
    extractedSlots.includes('category') ||
    extractedSlots.includes('govtSchool') ||
    extractedSlots.includes('firstGeneration') ||
    /\b(?:student|b\.?\s*tech|b\.?\s*e\.?|12th|11th|class|college|scholarship|marks|percent)\b|மாணவ|பள்ளி|மதிப்பெண்|छात्र|कक्षा|अंक/iu.test(
      trimmed
    );
  const hasExplicitStartupSignal =
    /\b(?:startup|seed\s*fund|prototype|founder|nidhi|pmkvy|pmegp|saas|venture|grant|business)\b/i.test(
      trimmed
    );

  const hasExplicitArtisanSignal =
    extractedSlots.includes('tradeType') ||
    extractedSlots.includes('familyInGovtService') ||
    /\b(?:pm\s*vishwakarma|vishwakarma|mudra|svanidhi|artisan)\b/i.test(trimmed);

  let detectedCategory: ScreeningCategory | null = null;
  if (
    extractedSlots.includes('landholdingAcres') ||
    extractedSlots.includes('cropType') ||
    /\b(?:farmer|kisan|farming|vivasaayi)\b|விவசாயி|किसान|ખેડુત|ખેડૂત|કિસાન|शेतकरी|কৃষক|రైతు|കർഷകൻ|ರೈತ|ਕਿਸਾਨ/iu.test(
      trimmed
    )
  ) {
    detectedCategory = 'farmer';
  } else if (hasStudentSignal && !hasExplicitStartupSignal) {
    detectedCategory = 'student';
  } else if (hasExplicitArtisanSignal) {
    detectedCategory = 'artisan';
  } else if (extractedSlots.includes('sector') || hasExplicitStartupSignal) {
    detectedCategory = 'startup';
  } else if (extractedSlots.includes('state') || extractedSlots.includes('familyIncome') || extractedSlots.includes('age')) {
    detectedCategory = 'general';
  }

  const isConfirmCommand = hasConfirmCue && extractedSlots.length <= 1 && !isNextCitizenCommand;

  return {
    updatedProfile: updated,
    extractedSlots,
    detectedCategory,
    isConfirmCommand,
    isResetCommand,
    isNextCitizenCommand
  };
}

export function getNextMissingSlot(
  profile: CitizenProfile,
  category: ScreeningCategory
): SlotKey | null {
  const order = getRequiredOrderForCategory(category);
  for (const key of order) {
    const val = profile[key];
    if (val === '' || val === null || val === undefined) {
      return key;
    }
  }
  return null;
}
