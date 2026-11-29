import { describe, expect, it } from 'vitest';
import { evaluateSchemes, summarizeEvaluations } from '../../engine/eligibilityEngine';
import { extractSlotsFromUtterance } from '../../engine/slotExtractor';
import { EMPTY_PROFILE } from '../../services/db';
import { buildWhatsAppShareUrl } from '../applicationSlip';
import { extractTopDocuments, getTopMatchedSchemes } from '../documentChecklist';

describe('WhatsApp Handoff & Deterministic Filter Summary', () => {
  it('computes deterministic filter counts for a B.Tech student', () => {
    const slotRes = extractSlotsFromUtterance('2nd year B.Tech student', { ...EMPTY_PROFILE });
    const evals = evaluateSchemes(slotRes.updatedProfile, 'student');
    const summary = summarizeEvaluations(evals);

    expect(summary.totalEvaluated).toBe(evals.length);
    expect(summary.ineligibleFilteredCount).toBeGreaterThan(0);
    expect(
      summary.eligibleCount +
        summary.potentialCount +
        summary.almostEligibleCount +
        summary.ineligibleFilteredCount
    ).toBe(summary.totalEvaluated);
  });

  it('formats a clean WhatsApp share URL with schemes, links, and ready/missing docs', () => {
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

    const url = buildWhatsAppShareUrl({
      citizenName: 'Kanimozhi',
      topSchemes,
      docs,
      docStatus,
      lang: 'en'
    });

    expect(url.startsWith('https://wa.me/?text=')).toBe(true);
    const decoded = decodeURIComponent(url.replace('https://wa.me/?text=', ''));
    expect(decoded).toContain(topSchemes[0].scheme.name);
    expect(decoded).toContain(topSchemes[0].scheme.officialUrl);
    expect(decoded).toContain('Ready Documents');
    expect(decoded).toContain('Documents to Arrange');
    expect(decoded).toContain(docs[0].label);
  });
});

