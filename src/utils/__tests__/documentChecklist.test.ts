import { describe, expect, it } from 'vitest';
import { evaluateSchemes } from '../../engine/eligibilityEngine';
import { EMPTY_PROFILE } from '../../services/db';
import { CitizenProfile } from '../../types';
import {
  computeSchemeDocReadiness,
  extractTopDocuments,
  parseDocYesNoReply
} from '../documentChecklist';

describe('Document Readiness Checklist & Multilingual Yes/No Parsing', () => {
  it('deduplicates and caps required documents from top 3 matched schemes to 5', () => {
    const student: CitizenProfile = {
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
    const evals = evaluateSchemes(student, 'student');
    const docs = extractTopDocuments(evals, 5);

    expect(docs.length).toBeGreaterThan(0);
    expect(docs.length).toBeLessThanOrEqual(5);

    // Ensure canonical keys are unique (no duplicate Aadhaar or Income Certificate)
    const keys = docs.map((d) => d.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain('aadhaar');
    expect(keys).toContain('income_cert');
  });

  it('parses Yes/No replies accurately across Indian languages', () => {
    // Affirmative
    for (const phrase of [
      'yes',
      'I have it ready',
      'haan',
      'aama irukku',
      'aamam',
      'avunu',
      'athe',
      'howdu',
      'hyan',
      'ஆமாம்',
      'हाँ'
    ]) {
      expect(parseDocYesNoReply(phrase)).toBe('yes');
    }

    // Negative
    for (const phrase of [
      'no',
      'not yet',
      "don't have it",
      'nahi',
      'illa',
      'illai',
      'ledu',
      'இல்லை',
      'नहीं'
    ]) {
      expect(parseDocYesNoReply(phrase)).toBe('no');
    }

    // Neutral/unrelated
    expect(parseDocYesNoReply('what is this')).toBeNull();
  });

  it('computes per-scheme readiness accurately', () => {
    const student: CitizenProfile = {
      ...EMPTY_PROFILE,
      state: 'Tamil Nadu',
      landholdingAcres: 2.5,
      cropType: 'Paddy / Rice',
      familyIncome: 150000
    };
    const evals = evaluateSchemes(student, 'farmer');
    const pmKisan = evals.find((e) => e.scheme.id === 'pm-kisan-2026')!.scheme;

    const ready = computeSchemeDocReadiness(pmKisan, {
      aadhaar: 'ready',
      land_record: 'ready',
      bank_passbook: 'ready'
    });
    expect(ready?.isReady).toBe(true);
    expect(ready?.missingCount).toBe(0);

    const missing = computeSchemeDocReadiness(pmKisan, {
      aadhaar: 'ready',
      land_record: 'missing',
      bank_passbook: 'ready'
    });
    expect(missing?.isReady).toBe(false);
    expect(missing?.missingCount).toBe(1);
  });
});
