import { describe, expect, it } from 'vitest';
import { evaluateSchemes } from '../../engine/eligibilityEngine';
import { extractSlotsFromUtterance } from '../../engine/slotExtractor';
import { EMPTY_PROFILE } from '../../services/db';
import { formatCscOperatorText } from '../applicationSlip';
import { extractTopDocuments, getTopMatchedSchemes } from '../documentChecklist';
import {
  getRepeatPrompt,
  isMessyOrEmptyTranscript,
  nextFailedCaptureState
} from '../voiceRecovery';

describe('Wispr-Grade Voice Recovery, Mid-Flow Correction & CSC Operator Copy', () => {
  it('detects empty/garbled transcripts and triggers Hold-to-Talk suggestion after 2 failures', () => {
    expect(isMessyOrEmptyTranscript('')).toBe(true);
    expect(isMessyOrEmptyTranscript('a')).toBe(true);
    expect(isMessyOrEmptyTranscript('... ! ?')).toBe(true);
    expect(isMessyOrEmptyTranscript('தமிழ்நாடு')).toBe(false);

    expect(getRepeatPrompt('en')).toContain('repeat');
    expect(getRepeatPrompt('ta')).toContain('மீண்டும்');
    expect(getRepeatPrompt('hi')).toContain('फिर से');

    const strike1 = nextFailedCaptureState(0, false);
    expect(strike1.consecutiveFailures).toBe(1);
    expect(strike1.suggestHoldToTalk).toBe(false);

    const strike2 = nextFailedCaptureState(strike1.consecutiveFailures, false);
    expect(strike2.consecutiveFailures).toBe(2);
    expect(strike2.suggestHoldToTalk).toBe(true);

    const reset = nextFailedCaptureState(strike2.consecutiveFailures, true);
    expect(reset.consecutiveFailures).toBe(0);
    expect(reset.suggestHoldToTalk).toBe(false);
  });

  it('overwrites an already-captured field mid-flow and immediately re-ranks eligibility', () => {
    // Turn 1: High income (9 lakh) -> PM-USP CSSS (4.5L cap) is almost_eligible
    const turn1 = extractSlotsFromUtterance(
      'I am a B.E. student in Tamil Nadu with 88 percent marks, OBC, income 9 lakh.',
      { ...EMPTY_PROFILE }
    );
    const evals1 = evaluateSchemes(turn1.updatedProfile, 'student');
    expect(evals1.find((e) => e.scheme.id === 'pm-usp-csss-2026')?.status).toBe('almost_eligible');

    // Turn 2: Mid-flow correction to 1.5 lakh -> PM-USP CSSS flips to eligible without resetting state/marks
    const turn2 = extractSlotsFromUtterance('Actually annual income is 1.5 lakh', turn1.updatedProfile);
    expect(turn2.updatedProfile.state).toBe('Tamil Nadu');
    expect(turn2.updatedProfile.marksPercent).toBe(88);
    expect(turn2.updatedProfile.familyIncome).toBe(150000);

    const evals2 = evaluateSchemes(turn2.updatedProfile, 'student');
    expect(evals2.find((e) => e.scheme.id === 'pm-usp-csss-2026')?.status).toBe('eligible');
  });

  it('formats structured plain-text summary for 1-tap CSC operator intake copy', () => {
    const slotRes = extractSlotsFromUtterance(
      'I am a B.E. student in Tamil Nadu with 88 percent marks, OBC, female, govt school, income 1.5 lakh.',
      { ...EMPTY_PROFILE }
    );
    const evals = evaluateSchemes(slotRes.updatedProfile, 'student');
    const topSchemes = getTopMatchedSchemes(evals, 3);
    const docs = extractTopDocuments(evals, 5);
    const docStatus: Record<string, 'ready' | 'missing'> = {};
    docs.forEach((d, idx) => {
      docStatus[d.key] = idx === 0 ? 'ready' : 'missing';
    });

    const cscText = formatCscOperatorText({
      citizenName: 'Kanimozhi',
      topSchemes,
      docs,
      docStatus,
      lang: 'ta'
    });

    expect(cscText).toContain('VAANISETU — CSC / PORTAL INTAKE SUMMARY');
    expect(cscText).toContain('Applicant: Kanimozhi | Language: TA');
    expect(cscText).toContain('MATCHED SCHEMES:');
    expect(cscText).toContain(topSchemes[0].scheme.name);
    expect(cscText).toContain('READY DOCUMENTS (1):');
    expect(cscText).toContain(`MISSING DOCUMENTS (${docs.length - 1}):`);
  });
});

