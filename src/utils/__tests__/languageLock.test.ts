import { describe, expect, it } from 'vitest';
import { evaluateSchemes } from '../../engine/eligibilityEngine';
import { extractSlotsFromUtterance } from '../../engine/slotExtractor';
import { EMPTY_PROFILE } from '../../services/db';
import {
  buildDocumentQuestion,
  buildNextFollowUpQuestion,
  resolveEffectiveLanguage
} from '../followUpQuestions';
import { normalizeLangCode } from '../speakText';

describe('Tamil & Indic Language Propagation and Session Lock', () => {
  it('normalizes BCP-47 and full language names cleanly without falling back to en', () => {
    expect(normalizeLangCode('ta-IN')).toBe('ta');
    expect(normalizeLangCode('ta')).toBe('ta');
    expect(normalizeLangCode('Tamil')).toBe('ta');
    expect(normalizeLangCode('hi-IN')).toBe('hi');
    expect(normalizeLangCode('te-IN')).toBe('te');
    expect(normalizeLangCode('ml-IN')).toBe('ml');
    expect(normalizeLangCode('kn-IN')).toBe('kn');
    expect(normalizeLangCode('mr-IN')).toBe('mr');
    expect(normalizeLangCode('bn-IN')).toBe('bn');
    expect(normalizeLangCode('gu-IN')).toBe('gu');
    expect(normalizeLangCode('pa-IN')).toBe('pa');
    expect(normalizeLangCode('ur-IN')).toBe('ur');
  });

  it('produces Tamil follow-up and Tamil document readiness questions on the very first Tamil turn', () => {
    const utterance = 'நான் தமிழ்நாட்டில் 2வது வருடம் B.Tech படிக்கிறேன்';
    const effectiveLang = resolveEffectiveLanguage({
      apiLang: 'ta-IN',
      transcriptText: utterance,
      lockedLang: 'en'
    });
    expect(effectiveLang).toBe('ta');

    const slotRes = extractSlotsFromUtterance(utterance, { ...EMPTY_PROFILE });
    const evals = evaluateSchemes(slotRes.updatedProfile, 'student');
    const followUp = buildNextFollowUpQuestion({
      profile: slotRes.updatedProfile,
      slotConfidence: {},
      confirmedLowConfSlots: [],
      evaluations: evals,
      lang: effectiveLang
    });

    expect(followUp?.question).toMatch(/[\u0B80-\u0BFF]/);

    const docQ = buildDocumentQuestion('Aadhaar Card', effectiveLang);
    expect(docQ).toMatch(/[\u0B80-\u0BFF]/);
    expect(docQ).toContain('Aadhaar Card');
  });

  it('preserves locked Tamil language on a short numeric follow-up like "1.5 lakh"', () => {
    const turn1Lang = resolveEffectiveLanguage({
      apiLang: 'ta-IN',
      transcriptText: 'Enakku thittam venum',
      lockedLang: 'en'
    });
    expect(turn1Lang).toBe('ta');

    // Follow-up reply is numeric/English — must NOT reset language back to 'en'
    const turn2Lang = resolveEffectiveLanguage({
      apiLang: 'en-IN',
      transcriptText: '1.5 lakh',
      lockedLang: turn1Lang
    });
    expect(turn2Lang).toBe('ta');
  });
});

