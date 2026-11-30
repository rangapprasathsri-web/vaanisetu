import { detectTranscriptLanguage } from '../services/voiceProvider';
import { CitizenProfile, LanguageCode, SchemeDefinition, SchemeEvaluation, SlotKey } from '../types';
import { normalizeLangCode } from './speakText';

export interface FollowUpResult {
  question: string;
  pendingLowConfSlot: SlotKey | null;
  targetSlot?: SlotKey | null;
}

const AFFIRMATIVE_RE =
  /\b(?:yes|yeah|yep|yup|correct|right|ok|okay|sure|confirm|haan|ha|haa|han|hanji|ji|sahi|theek|thik|aama|aamam|ama|amam|sari|seri|avunu|athe|howdu|ho|hyan)\b|ஆமாம்|ஆம்|சரி|हाँ|हां|जी|सही|ठीक|అవును|അതെ|ಹೌದು|होय|হ্যাঁ|હા|ਹਾਂ|جی/i;
const NEGATIVE_RE =
  /\b(?:no|not|nahi|nahin|illai|illa|kaadu|alla|illae|naa|wrong)\b|இல்லை|नहीं|కాదు|അല്ല|ಇಲ್ಲ|नाही|না|ના|نہیں/i;

export function isAffirmativeReply(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  if (NEGATIVE_RE.test(trimmed)) return false;
  return AFFIRMATIVE_RE.test(trimmed);
}

const LAKH_WORD: Partial<Record<LanguageCode, string>> = {
  en: 'lakh',
  hi: 'लाख',
  ta: 'லட்சம்',
  te: 'లక్షలు',
  ml: 'ലക്ഷം',
  kn: 'ಲಕ್ಷ',
  mr: 'लाख',
  bn: 'লক্ষ',
  gu: 'લાખ',
  pa: 'ਲੱਖ',
  ur: 'لاکھ'
};

function formatIncomeValue(income: number, lang: LanguageCode): string {
  if (income >= 100000) {
    const lakhs = Number((income / 100000).toFixed(2).replace(/\.?0+$/, ''));
    return `₹${lakhs} ${LAKH_WORD[lang] || 'lakh'}`;
  }
  return `₹${new Intl.NumberFormat('en-IN').format(income)}`;
}

const INCOME_CONFIRM_TEMPLATES: Partial<Record<LanguageCode, (val: string) => string>> = {
  en: (v) => `Did you say your annual family income is ${v}? Say Yes, or tell me the correct amount.`,
  hi: (v) => `क्या आपने अपने परिवार की सालाना आय ${v} बताई? हाँ बोलें, या सही आय बताएं।`,
  ta: (v) => `உங்கள் குடும்ப ஆண்டு வருமானம் ${v} என்று சொன்னீர்களா? ஆமாம் என்று சொல்லுங்கள், அல்லது சரியான தொகையைச் சொல்லுங்கள்.`,
  te: (v) => `మీ కుటుంబ వార్షిక ఆదాయం ${v} అని చెప్పారా? అవును అని చెప్పండి, లేదా సరైన మొత్తం చెప్పండి.`,
  ml: (v) => `നിങ്ങളുടെ കുടുംബ വാർഷിക വരുമാനം ${v} എന്നാണോ പറഞ്ഞത്? അതെ എന്ന് പറയുക, അല്ലെങ്കിൽ ശരിയായ തുക പറയുക.`,
  kn: (v) => `ನಿಮ್ಮ ಕುಟುಂಬದ ವಾರ್ಷಿಕ ಆದಾಯ ${v} ಎಂದು ಹೇಳಿದಿರಾ? ಹೌದು ಎಂದು ಹೇಳಿ, ಅಥವಾ ಸರಿಯಾದ ಮೊತ್ತವನ್ನು ಹೇಳಿ.`,
  mr: (v) => `तुम्ही तुमच्या कुटुंबाचे वार्षिक उत्पन्न ${v} सांगितले का? होय म्हणा, किंवा बरोबर रक्कम सांगा.`,
  bn: (v) => `আপনার পরিবারের বার্ষিক আয় কি ${v}? হ্যাঁ বলুন, অথবা সঠিক পরিমাণ বলুন।`,
  gu: (v) => `શું તમે તમારા પરિવારની વાર્ષિક આવક ${v} કહી? હા બોલો, અથવા સાચી રકમ કહો.`,
  pa: (v) => `ਕੀ ਤੁਸੀਂ ਆਪਣੇ ਪਰਿਵਾਰ ਦੀ ਸਾਲਾਨਾ ਆਮਦਨ ${v} ਦੱਸੀ? ਹਾਂ ਬੋਲੋ, ਜਾਂ ਸਹੀ ਰਕਮ ਦੱਸੋ।`,
  ur: (v) => `کیا آپ نے اپنے خاندان کی سالانہ آمدنی ${v} بتائی؟ جی ہاں بولیں، یا صحیح رقم بتائیں۔`
};

const GENERIC_CONFIRM_TEMPLATES: Partial<Record<LanguageCode, (label: string, val: string) => string>> = {
  en: (l, v) => `Did you say your ${l} is ${v}? Say Yes, or tell me the correct one.`,
  hi: (l, v) => `क्या आपने अपना ${l} ${v} बताया? हाँ बोलें, या सही जानकारी बताएं।`,
  ta: (l, v) => `உங்கள் ${l} ${v} என்று சொன்னீர்களா? ஆமாம் என்று சொல்லுங்கள், அல்லது சரியானதைச் சொல்லுங்கள்.`,
  te: (l, v) => `మీ ${l} ${v} అని చెప్పారా? అవును అని చెప్పండి, లేదా సరైనది చెప్పండి.`,
  ml: (l, v) => `നിങ്ങളുടെ ${l} ${v} എന്നാണോ പറഞ്ഞത്? അതെ എന്ന് പറയുക, അല്ലെങ്കിൽ ശരിയായത് പറയുക.`,
  kn: (l, v) => `ನಿಮ್ಮ ${l} ${v} ಎಂದು ಹೇಳಿದಿರಾ? ಹೌದು ಎಂದು ಹೇಳಿ, ಅಥವಾ ಸರಿಯಾದುದನ್ನು ಹೇಳಿ.`,
  mr: (l, v) => `तुम्ही तुमचे ${l} ${v} सांगितले का? होय म्हणा, किंवा बरोबर माहिती सांगा.`,
  bn: (l, v) => `আপনার ${l} কি ${v}? হ্যাঁ বলুন, অথবা সঠিক তথ্য বলুন।`,
  gu: (l, v) => `શું તમે તમારું ${l} ${v} કહ્યું? હા બોલો, અથવા સાચી માહિતી કહો.`,
  pa: (l, v) => `ਕੀ ਤੁਸੀਂ ਆਪਣਾ ${l} ${v} ਦੱਸਿਆ? ਹਾਂ ਬੋਲੋ, ਜਾਂ ਸਹੀ ਜਾਣਕਾਰੀ ਦੱਸੋ।`,
  ur: (l, v) => `کیا آپ نے اپنا ${l} ${v} بتایا؟ جی ہاں بولیں، یا صحیح معلومات بتائیں۔`
};

const SLOT_LABELS_EN: Record<string, string> = {
  state: 'state',
  course: 'course',
  marksPercent: 'marks percentage',
  category: 'social category',
  gender: 'gender',
  landholdingAcres: 'landholding',
  cropType: 'crop',
  tradeType: 'trade',
  age: 'age',
  citizenName: 'name'
};

function formatSlotConfirmationQuestion(
  slot: SlotKey,
  profile: CitizenProfile,
  lang: LanguageCode
): string | null {
  if (slot === 'familyIncome' && profile.familyIncome !== null) {
    const val = formatIncomeValue(profile.familyIncome, lang);
    const tpl = INCOME_CONFIRM_TEMPLATES[lang] || INCOME_CONFIRM_TEMPLATES.en!;
    return tpl(val);
  }

  let val = '';
  if (slot === 'state') val = profile.state;
  else if (slot === 'course') val = profile.courseLabel || profile.course;
  else if (slot === 'marksPercent' && profile.marksPercent !== null) val = `${profile.marksPercent}%`;
  else if (slot === 'category') val = profile.category;
  else if (slot === 'gender') val = profile.gender;
  else if (slot === 'landholdingAcres' && profile.landholdingAcres !== null) val = `${profile.landholdingAcres} acres`;
  else if (slot === 'cropType') val = profile.cropType;
  else if (slot === 'tradeType') val = profile.tradeType;
  else if (slot === 'age' && profile.age !== null) val = `${profile.age}`;
  else if (slot === 'citizenName') val = profile.citizenName;

  if (!val) return null;
  const label = SLOT_LABELS_EN[slot] || slot;
  const tpl = GENERIC_CONFIRM_TEMPLATES[lang] || GENERIC_CONFIRM_TEMPLATES.en!;
  return tpl(label, val);
}

const MISSING_RULE_QUESTIONS: Record<string, Partial<Record<LanguageCode, string>> & { en: string }> = {
  state: {
    en: 'Which state do you live in?',
    hi: 'आप किस राज्य में रहते हैं?',
    ta: 'நீங்கள் எந்த மாநிலத்தில் வசிக்கிறீர்கள்?',
    te: 'మీరు ఏ రాష్ట్రంలో నివసిస్తున్నారు?',
    ml: 'നിങ്ങൾ ഏത് സംസ്ഥാനത്താണ് താമസിക്കുന്നത്?',
    kn: 'ನೀವು ಯಾವ ರಾಜ್ಯದಲ್ಲಿ ವಾಸಿಸುತ್ತಿದ್ದೀರಿ?',
    mr: 'तुम्ही कोणत्या राज्यात राहता?',
    bn: 'আপনি কোন রাজ্যে থাকেন?',
    gu: 'તમે કયા રાજ્યમાં રહો છો?',
    pa: 'ਤੁਸੀਂ ਕਿਸ ਰਾਜ ਵਿੱਚ ਰਹਿੰਦੇ ਹੋ?',
    ur: 'آپ کس ریاست میں رہتے ہیں؟'
  },
  income: {
    en: 'What is your total annual family income?',
    hi: 'आपके परिवार की कुल सालाना आय कितनी है?',
    ta: 'உங்கள் குடும்பத்தின் ஆண்டு வருமானம் எவ்வளவு?',
    te: 'మీ కుటుంబ మొత్తం వార్షిక ఆదాయం ఎంత?',
    ml: 'നിങ്ങളുടെ കുടുംബത്തിന്റെ ആകെ വാർഷിക വരുമാനം എത്രയാണ്?',
    kn: 'ನಿಮ್ಮ ಕುಟುಂಬದ ಒಟ್ಟು ವಾರ್ಷಿಕ ಆದಾಯ ಎಷ್ಟು?',
    mr: 'तुमच्या कुटुंबाचे एकूण वार्षिक उत्पन्न किती आहे?',
    bn: 'আপনার পরিবারের মোট বার্ষিক আয় কত?',
    gu: 'તમારા પરિવારની કુલ વાર્ષિક આવક કેટલી છે?',
    pa: 'ਤੁਹਾਡੇ ਪਰਿਵਾਰ ਦੀ ਕੁੱਲ ਸਾਲਾਨਾ ਆਮਦਨ ਕਿੰਨੀ ਹੈ?',
    ur: 'آپ کے خاندان کی کل سالانہ آمدنی کتنی ہے؟'
  },
  marks: {
    en: 'What percentage of marks did you score in your last exam?',
    hi: 'आपकी पिछली परीक्षा में कितने प्रतिशत अंक आए थे?',
    ta: 'கடைசி தேர்வில் எத்தனை சதவீதம் மதிப்பெண் பெற்றீர்கள்?',
    te: 'మీ చివరి పరీక్షలో ఎంత శాతం మార్కులు వచ్చాయి?',
    ml: 'കഴിഞ്ഞ പരീക്ഷയിൽ നിങ്ങൾക്ക് എത്ര ശതമാനം മാർക്ക് ലഭിച്ചു?',
    kn: 'ನಿಮ್ಮ ಕೊನೆಯ ಪರೀಕ್ಷೆಯಲ್ಲಿ ಎಷ್ಟು ಶೇಕಡಾ ಅಂಕಗಳು ಬಂದಿವೆ?',
    mr: 'तुमच्या मागील परीक्षेत तुम्हाला किती टक्के गुण मिळाले?',
    bn: 'আপনার শেষ পরীক্ষায় কত শতাংশ নম্বর পেয়েছেন?',
    gu: 'તમારી છેલ્લી પરીક્ષામાં કેટલા ટકા ગુણ આવ્યા હતા?',
    pa: 'ਤੁਹਾਡੀ ਪਿਛਲੀ ਪ੍ਰੀਖਿਆ ਵਿੱਚ ਕਿੰਨੇ ਪ੍ਰਤੀਸ਼ਤ ਅੰਕ ਆਏ ਸਨ?',
    ur: 'آپ کے پچھلے امتحان میں کتنے فیصد نمبر آئے تھے؟'
  },
  category: {
    en: 'Which social category do you belong to — General, OBC, SC, or ST?',
    hi: 'आप किस वर्ग से हैं — General, OBC, SC या ST?',
    ta: 'நீங்கள் எந்த சமூகப் பிரிவைச் சேர்ந்தவர் — General, OBC, SC அல்லது ST?',
    te: 'మీరు ఏ సామాజిక వర్గానికి చెందినవారు — General, OBC, SC లేదా ST?',
    ml: 'നിങ്ങൾ ഏത് വിഭാഗത്തിൽ പെടുന്നു — General, OBC, SC അല്ലെങ്കിൽ ST?',
    kn: 'ನೀವು ಯಾವ ವರ್ಗಕ್ಕೆ ಸೇರಿದವರು — General, OBC, SC ಅಥವಾ ST?',
    mr: 'तुम्ही कोणत्या प्रवर्गातील आहात — General, OBC, SC की ST?',
    bn: 'আপনি কোন শ্রেণির অন্তর্ভুক্ত — General, OBC, SC নাকি ST?',
    gu: 'તમે કયા વર્ગમાં આવો છો — General, OBC, SC કે ST?',
    pa: 'ਤੁਸੀਂ ਕਿਸ ਸ਼੍ਰੇਣੀ ਨਾਲ ਸਬੰਧਤ ਹੋ — General, OBC, SC ਜਾਂ ST?',
    ur: 'آپ کس زمرے سے تعلق رکھتے ہیں — General، OBC، SC یا ST؟'
  },
  gender: {
    en: 'Are you applying as a female or male applicant?',
    hi: 'क्या आप महिला या पुरुष आवेदक हैं?',
    ta: 'நீங்கள் பெண் அல்லது ஆண் விண்ணப்பதாரரா?',
    te: 'మీరు మహిళా లేదా పురుష దరఖాస్తుదారులా?',
    ml: 'നിങ്ങൾ സ്ത്രീയാണോ പുരുഷനാണോ അപേക്ഷകൻ?',
    kn: 'ನೀವು ಮಹಿಳಾ ಅಥವಾ ಪುರುಷ ಅರ್ಜಿದಾರರೇ?',
    mr: 'तुम्ही महिला आहात की पुरुष अर्जदार?',
    bn: 'আপনি কি মহিলা নাকি পুরুষ আবেদনকারী?',
    gu: 'શું તમે મહિલા કે પુરુષ અરજદાર છો?',
    pa: 'ਕੀ ਤੁਸੀਂ ਔਰਤ ਜਾਂ ਮਰਦ ਬਿਨੈਕਾਰ ਹੋ?',
    ur: 'کیا آپ خاتون ہیں یا مرد درخواست گزار؟'
  },
  landholding: {
    en: 'How many acres of agricultural land do you own?',
    hi: 'आपके पास कितने एकड़ खेती की ज़मीन है?',
    ta: 'உங்களிடம் எத்தனை ஏக்கர் விவசாய நிலம் உள்ளது?',
    te: 'మీకు ఎన్ని ఎకరాల వ్యవసాయ భూమి ఉంది?',
    ml: 'നിങ്ങൾക്ക് എത്ര ഏക്കർ കൃഷിഭൂമിയുണ്ട്?',
    kn: 'ನಿಮ್ಮ ಬಳಿ ಎಷ್ಟು ಎಕರೆ ಕೃಷಿ ಭೂಮಿ ಇದೆ?',
    mr: 'तुमच्याकडे किती एकर शेतजमीन आहे?',
    bn: 'আপনার কত একর কৃষি জমি আছে?',
    gu: 'તમારી પાસે કેટલા એકર ખેતીની જમીન છે?',
    pa: 'ਤੁਹਾਡੇ ਕੋਲ ਕਿੰਨੇ ਏਕੜ ਖੇਤੀਬਾੜੀ ਵਾਲੀ ਜ਼ਮੀਨ ਹੈ?',
    ur: 'آپ کے پاس کتنے ایکڑ زرعی زمین ہے؟'
  },
  crop: {
    en: 'Which crop do you cultivate?',
    hi: 'आप कौन सी फसल उगाते हैं?',
    ta: 'நீங்கள் எந்தப் பயிர் சாகுபடி செய்கிறீர்கள்?',
    te: 'మీరు ఏ పంట పండిస్తున్నారు?',
    ml: 'നിങ്ങൾ ഏത് വിളയാണ് കൃഷി ചെയ്യുന്നത്?',
    kn: 'ನೀವು ಯಾವ ಬೆಳೆಯನ್ನು ಬೆಳೆಯುತ್ತೀರಿ?',
    mr: 'तुम्ही कोणते पीक घेता?',
    bn: 'আপনি কোন ফসল চাষ করেন?',
    gu: 'તમે કયો પાક ઉગાડો છો?',
    pa: 'ਤੁਸੀਂ ਕਿਹੜੀ ਫ਼ਸਲ ਉਗਾਉਂਦੇ ਹੋ?',
    ur: 'آپ کون سی فصل اگاتے ہیں؟'
  },
  trade: {
    en: 'What is your trade or small business?',
    hi: 'आपका व्यवसाय या कारीगरी क्या है?',
    ta: 'நீங்கள் என்ன தொழில் அல்லது கைத்தொழில் செய்கிறீர்கள்?',
    te: 'మీ వృత్తి లేదా చిన్న వ్యాపారం ఏమిటి?',
    ml: 'നിങ്ങളുടെ തൊഴിൽ അല്ലെങ്കിൽ ചെറുകിട ബിസിനസ്സ് എന്താണ്?',
    kn: 'ನಿಮ್ಮ ವೃತ್ತಿ ಅಥವಾ ಸಣ್ಣ ವ್ಯಾಪಾರ ಯಾವುದು?',
    mr: 'तुमचा व्यवसाय किंवा कारागिरी कोणती आहे?',
    bn: 'আপনার পেশা বা ছোট ব্যবসা কী?',
    gu: 'તમારો વ્યવસાય કે નાનો ધંધો શું છે?',
    pa: 'ਤੁਹਾਡਾ ਕਿੱਤਾ ਜਾਂ ਛੋਟਾ ਕਾਰੋਬਾਰ ਕੀ ਹੈ?',
    ur: 'آپ کا پیشہ یا چھوٹا کاروبار کیا ہے؟'
  },
  age: {
    en: 'What is your age?',
    hi: 'आपकी उम्र कितनी है?',
    ta: 'உங்கள் வயது என்ன?',
    te: 'మీ వయస్సు ఎంత?',
    ml: 'നിങ്ങളുടെ പ്രായം എത്രയാണ്?',
    kn: 'ನಿಮ್ಮ ವಯಸ್ಸು ಎಷ್ಟು?',
    mr: 'तुमचे वय किती आहे?',
    bn: 'আপনার বয়স কত?',
    gu: 'તમારી ઉંમર કેટલી છે?',
    pa: 'ਤੁਹਾਡੀ ਉਮਰ ਕਿੰਨੀ ਹੈ?',
    ur: 'آپ کی عمر کتنی ہے؟'
  },
  govt_school: {
    en: 'Did you study in a government or government-aided school?',
    hi: 'क्या आपने सरकारी या सरकारी सहायता प्राप्त स्कूल में पढ़ाई की है?',
    ta: 'நீங்கள் அரசு அல்லது அரசு உதவி பெறும் பள்ளியில் படித்தீர்களா?',
    te: 'మీరు ప్రభుత్వ లేదా ప్రభుత్వ ఎయిడెడ్ పాఠశాలలో చదివారా?',
    ml: 'നിങ്ങൾ സർക്കാർ അല്ലെങ്കിൽ എയ്ഡഡ് സ്കൂളിലാണോ പഠിച്ചത്?',
    kn: 'ನೀವು ಸರ್ಕಾರಿ ಅಥವಾ ಅನುದಾನಿತ ಶಾಲೆಯಲ್ಲಿ ಓದಿದ್ದೀರಾ?',
    mr: 'तुम्ही सरकारी किंवा अनुदानित शाळेत शिकलात का?',
    bn: 'আপনি কি সরকারি বা সরকারি সাহায্যপ্রাপ্ত স্কুলে পড়েছেন?',
    gu: 'શું તમે સરકારી કે ગ્રાન્ટેડ શાળામાં ભણ્યા છો?',
    pa: 'ਕੀ ਤੁਸੀਂ ਸਰਕਾਰੀ ਜਾਂ ਸਰਕਾਰੀ ਸਹਾਇਤਾ ਪ੍ਰਾਪਤ ਸਕੂਲ ਵਿੱਚ ਪੜ੍ਹੇ ਹੋ?',
    ur: 'کیا آپ نے سرکاری یا سرکاری امداد یافتہ اسکول میں تعلیم حاصل کی ہے؟'
  },
  first_gen: {
    en: 'Are you the first graduate in your family?',
    hi: 'क्या आप अपने परिवार में पहले स्नातक हैं?',
    ta: 'உங்கள் குடும்பத்தில் முதல் தலைமுறை பட்டதாரியா?',
    te: 'మీ కుటుంబంలో మొదటి పట్టభద్రుడివి మీరేనా?',
    ml: 'നിങ്ങളുടെ കുടുംബത്തിലെ ആദ്യത്തെ ബിരുദധാരിയാണോ നിങ്ങൾ?',
    kn: 'ನಿಮ್ಮ ಕುಟುಂಬದಲ್ಲಿ ನೀವೇ ಮೊದಲ ಪದವೀಧರರೇ?',
    mr: 'तुम्ही तुमच्या कुटुंबातील पहिले पदवीधर आहात का?',
    bn: 'আপনি কি আপনার পরিবারের প্রথম স্নাতক?',
    gu: 'શું તમે તમારા પરિવારમાં પ્રથમ સ્નાતક છો?',
    pa: 'ਕੀ ਤੁਸੀਂ ਆਪਣੇ ਪਰਿਵਾਰ ਵਿੱਚ ਪਹਿਲੇ ਗ੍ਰੈਜੂਏਟ ਹੋ?',
    ur: 'کیا آپ اپنے خاندان میں پہلے گریجویٹ ہیں؟'
  }
};

const RULE_PRIORITY = ['state', 'income', 'marks', 'category', 'gender'];

const RULE_ID_TO_SLOT: Record<string, SlotKey> = {
  state: 'state',
  income: 'familyIncome',
  marks: 'marksPercent',
  category: 'category',
  gender: 'gender',
  landholding: 'landholdingAcres',
  crop: 'cropType',
  govt_school: 'govtSchool',
  first_gen: 'firstGeneration',
  age: 'age',
  disability: 'hasDisability',
  orphan_martyr: 'isOrphanOrMartyrChild',
  widow: 'isWidow',
  maternity: 'isPregnantOrLactating',
  shg_member: 'isShgMember',
  rural_household: 'isRuralHousehold'
};

/**
 * Picks ONE highest-priority conversational question across 11 Indian languages:
 * Priority 1: Confirm a single low-confidence extracted slot.
 * Priority 2: Ask for the single top missing rule for matching partially-eligible schemes.
 */
export function buildNextFollowUpQuestion(params: {
  profile: CitizenProfile;
  slotConfidence: Partial<Record<SlotKey, number>>;
  confirmedLowConfSlots: SlotKey[];
  evaluations: SchemeEvaluation[];
  lang: LanguageCode;
}): FollowUpResult | null {
  const { profile, slotConfidence, confirmedLowConfSlots, evaluations, lang } = params;

  // Priority 1: Low-confidence slot confirmation
  for (const key of Object.keys(slotConfidence) as SlotKey[]) {
    const conf = slotConfidence[key];
    if (typeof conf === 'number' && conf < 80 && !confirmedLowConfSlots.includes(key)) {
      const q = formatSlotConfirmationQuestion(key, profile, lang);
      if (q) {
        return { question: q, pendingLowConfSlot: key, targetSlot: key };
      }
    }
  }

  // Priority 2: Single missing field for top partially eligible schemes
  const eligibleCount = evaluations.filter((e) => e.status === 'eligible').length;
  if (eligibleCount > 0) return null;

  const potential = evaluations.filter((e) => e.status === 'potential');
  if (potential.length === 0) return null;

  const missingIds: string[] = [];
  for (const ev of potential.slice(0, 4)) {
    for (const check of ev.ruleChecks) {
      if (check.passed === null && MISSING_RULE_QUESTIONS[check.id] && !missingIds.includes(check.id)) {
        missingIds.push(check.id);
      }
    }
  }

  if (missingIds.length === 0) return null;

  missingIds.sort((a, b) => {
    const ia = RULE_PRIORITY.indexOf(a);
    const ib = RULE_PRIORITY.indexOf(b);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });

  const topRule = missingIds[0];
  const ruleTemplates = MISSING_RULE_QUESTIONS[topRule];
  return {
    question: ruleTemplates[lang] || ruleTemplates.en,
    pendingLowConfSlot: null,
    targetSlot: RULE_ID_TO_SLOT[topRule] ?? null
  };
}

const DOC_CHECK_TEMPLATES: Partial<Record<LanguageCode, (doc: string) => string>> = {
  en: (d) => `To apply for your top 3 schemes, do you have your ${d} ready? Say Yes or No.`,
  ta: (d) => `உங்கள் சிறந்த 3 திட்டங்களுக்கு விண்ணப்பிக்க, ${d} தயாராக உள்ளதா? ஆமாம் அல்லது இல்லை என்று சொல்லுங்கள்.`,
  hi: (d) => `आपकी टॉप 3 योजनाओं के लिए आवेदन करने हेतु, क्या आपके पास ${d} तैयार है? हाँ या नहीं बोलें।`,
  te: (d) => `మీ టాప్ 3 పథకాలకు దరఖాస్తు చేయడానికి, మీ వద్ద ${d} సిద్ధంగా ఉందా? అవును లేదా కాదు అని చెప్పండి.`,
  ml: (d) => `നിങ്ങളുടെ മികച്ച 3 പദ്ധതികൾക്ക് അപേക്ഷിക്കാൻ, ${d} തയ്യാറാണോ? അതെ അല്ലെങ്കിൽ അല്ല എന്ന് പറയുക.`,
  kn: (d) => `ನಿಮ್ಮ ಪ್ರಮುಖ 3 ಯೋಜನೆಗಳಿಗೆ ಅರ್ಜಿ ಸಲ್ಲಿಸಲು, ನಿಮ್ಮ ಬಳಿ ${d} ಸಿದ್ಧವಿದೆಯೇ? ಹೌದು ಅಥವಾ ಇಲ್ಲ ಎಂದು ಹೇಳಿ.`,
  mr: (d) => `तुमच्या प्रमुख 3 योजनांसाठी अर्ज करण्यासाठी, तुमच्याकडे ${d} तयार आहे का? होय किंवा नाही म्हणा.`,
  bn: (d) => `আপনার সেরা ৩টি প্রকল্পে আবেদন করার জন্য, আপনার কাছে কি ${d} তৈরি আছে? হ্যাঁ বা না বলুন।`,
  gu: (d) => `તમારી ટોચની 3 યોજનાઓ માટે અરજી કરવા, શું તમારી પાસે ${d} તૈયાર છે? હા અથવા ના બોલો.`,
  pa: (d) => `ਤੁਹਾਡੀਆਂ ਸਿਖਰਲੀਆਂ 3 ਸਕੀਮਾਂ ਲਈ ਅਰਜ਼ੀ ਦੇਣ ਵਾਸਤੇ, ਕੀ ਤੁਹਾਡੇ ਕੋਲ ${d} ਤਿਆਰ ਹੈ? ਹਾਂ ਜਾਂ ਨਹੀਂ ਬੋਲੋ।`,
  ur: (d) => `اپنی سرفہرست 3 اسکیموں کے لیے درخواست دینے کے لیے، کیا آپ کے پاس ${d} تیار ہے؟ ہاں یا نہیں بولیں۔`
};

/** Builds a concise spoken question asking if the citizen has a specific document ready. */
export function buildDocumentQuestion(docLabel: string, lang: LanguageCode): string {
  const tpl = DOC_CHECK_TEMPLATES[lang] || DOC_CHECK_TEMPLATES.en!;
  return tpl(docLabel);
}

/**
 * Resolves the effective spoken language for the current turn and locks non-English
 * languages across short numeric/affirmative follow-up replies.
 */
export function resolveEffectiveLanguage(params: {
  apiLang?: string;
  transcriptText: string;
  lockedLang: LanguageCode;
}): LanguageCode {
  const fromScript = normalizeLangCode(detectTranscriptLanguage(params.transcriptText));
  if (fromScript && fromScript !== 'en') {
    return fromScript;
  }

  const fromApi = normalizeLangCode(params.apiLang);
  if (fromApi && fromApi !== 'en') {
    return fromApi;
  }

  // Keep locked non-English language across short replies (e.g., "1.5 lakh", "yes", "2 acres")
  if (params.lockedLang !== 'en') {
    return params.lockedLang;
  }

  return fromApi ?? 'en';
}

const ELIGIBLE_INTRO_TEMPLATES: Partial<Record<LanguageCode, (n: number) => string>> = {
  en: (n) => `Found ${n} eligible scheme${n > 1 ? 's' : ''}.`,
  ta: (n) => `உங்களுக்குப் பொருத்தமான ${n} திட்டங்கள் கண்டறியப்பட்டுள்ளன.`,
  hi: (n) => `आपके लिए ${n} उपयुक्त योजनाएं मिली हैं।`,
  te: (n) => `మీకు సరిపోయే ${n} పథకాలు కనుగొనబడ్డాయి.`,
  ml: (n) => `നിങ്ങൾക്ക് അനുയോജ്യമായ ${n} പദ്ധതികൾ കണ്ടെത്തി.`,
  kn: (n) => `ನಿಮಗೆ ಸೂಕ್ತವಾದ ${n} ಯೋಜನೆಗಳು ಕಂಡುಬಂದಿವೆ.`,
  mr: (n) => `तुमच्यासाठी ${n} पात्र योजना सापडल्या आहेत.`,
  bn: (n) => `আপনার জন্য ${n}টি উপযুক্ত প্রকল্প পাওয়া গেছে।`,
  gu: (n) => `તમારા માટે ${n} યોગ્ય યોજનાઓ મળી છે.`,
  pa: (n) => `ਤੁਹਾਡੇ ਲਈ ${n} ਯੋਗ ਸਕੀਮਾਂ ਮਿਲੀਆਂ ਹਨ।`,
  ur: (n) => `آپ کے لیے ${n} اہل اسکیمیں ملی ہیں۔`
};

export function buildEligibleIntroSpeech(eligibleCount: number, lang: LanguageCode): string {
  const tpl = ELIGIBLE_INTRO_TEMPLATES[lang] || ELIGIBLE_INTRO_TEMPLATES.en!;
  return tpl(eligibleCount);
}

export function buildSchemeReadAloudSpeech(
  scheme: SchemeDefinition,
  annualBenefitFormatted: string,
  lang: LanguageCode
): string {
  const feeLine = scheme.officialFee || '₹0';
  const stepsLine = (scheme.applySteps || []).slice(0, 3).join(' ');

  if (lang === 'ta') {
    return `${scheme.name}. ஆண்டு உதவித் தொகை ${annualBenefitFormatted}. அரசு கட்டணம்: ${feeLine}. விண்ணப்பிக்கும் முறை: ${stepsLine || scheme.benefitSummary}`;
  }
  if (lang === 'hi') {
    return `${scheme.name}. वार्षिक लाभ ${annualBenefitFormatted}. सरकारी शुल्क: ${feeLine}. आवेदन के चरण: ${stepsLine || scheme.benefitSummary}`;
  }
  return `${scheme.name}. Annual benefit ${annualBenefitFormatted}. Official fee: ${feeLine}. ${stepsLine || scheme.benefitSummary}`;
}

export function buildHowToApplySpeech(scheme: SchemeDefinition, lang: LanguageCode): string {
  const feeLine = scheme.officialFee || '₹0';
  const helpline = scheme.helpline || '';
  const stepsLine = (scheme.applySteps || []).slice(0, 3).join(' ');

  if (lang === 'ta') {
    const help = helpline ? `உதவி எண் ${helpline}.` : '';
    return `${scheme.shortName} விண்ணப்பிக்கும் முறை: அரசு கட்டணம் ${feeLine}. ${help} ${stepsLine}`;
  }
  if (lang === 'hi') {
    const help = helpline ? `हेल्पलाइन ${helpline}.` : '';
    return `${scheme.shortName} में आवेदन कैसे करें: सरकारी शुल्क ${feeLine}. ${help} ${stepsLine}`;
  }
  const help = helpline ? `Toll-free helpline ${helpline}.` : '';
  return `How to apply for ${scheme.shortName}: Official fee ${feeLine}. ${help} ${stepsLine}`;
}
