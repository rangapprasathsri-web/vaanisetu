import { describe, expect, it } from 'vitest';
import schemesData from '../../data/schemes.json';
import { EMPTY_PROFILE } from '../../services/db';
import { SchemeDefinition } from '../../types';
import { parsePostResultVoiceCommand } from '../../utils/voiceCommands';
import { evaluateSchemes } from '../eligibilityEngine';
import { extractSlotsFromUtterance } from '../slotExtractor';

describe('Pan-India 44-Scheme Catalog & Persona Stress Tests', () => {
  it('contains 40+ verified schemes with officialFee, helpline, and 3 applySteps', () => {
    const schemes = schemesData as SchemeDefinition[];
    expect(schemes.length).toBeGreaterThanOrEqual(40);
    for (const s of schemes) {
      expect(s.officialUrl).toMatch(/^https:\/\//);
      expect(s.officialFee).toBeTruthy();
      expect(s.helpline).toBeTruthy();
      expect(s.applySteps?.length).toBe(3);
    }
  });

  it('Persona 1: Tamil Nadu 2nd-year B.Tech student gets college/TN scholarships and zero Class 9-12 schemes', () => {
    const res = extractSlotsFromUtterance(
      'I am a 2nd year B.Tech student in Tamil Nadu with 85 percent marks, OBC, female, govt school, income 1.5 lakh.',
      { ...EMPTY_PROFILE }
    );
    const evals = evaluateSchemes(res.updatedProfile, 'student');
    const visible = evals.filter((e) => e.status !== 'ineligible');

    expect(visible.some((e) => e.scheme.id === 'pm-usp-csss-2026')).toBe(true);
    expect(visible.some((e) => e.scheme.id === 'aicte-pragati-2026')).toBe(true);
    expect(visible.some((e) => e.scheme.id === 'tn-pudhumai-penn-2026')).toBe(true);
    expect(visible.some((e) => e.scheme.id === 'nmms-2026')).toBe(false);
    expect(visible.some((e) => e.scheme.id === 'pm-yasasvi-2026')).toBe(false);
  });

  it('Persona 2: Maharashtra small farmer (2 acres) gets PM-KISAN / PMFBY / KCC and zero TN state schemes', () => {
    const res = extractSlotsFromUtterance(
      'I am a farmer in Maharashtra with 2 acres paddy crop and annual income 1.4 lakh.',
      { ...EMPTY_PROFILE }
    );
    expect(res.detectedCategory).toBe('farmer');
    const evals = evaluateSchemes(res.updatedProfile, 'farmer');
    const visible = evals.filter((e) => e.status !== 'ineligible');

    expect(visible.some((e) => e.scheme.id === 'pm-kisan-2026' && e.status === 'eligible')).toBe(true);
    expect(visible.some((e) => e.scheme.id === 'pmfby-2026' && e.status === 'eligible')).toBe(true);
    expect(visible.some((e) => e.scheme.id === 'kcc-2026' && e.status === 'eligible')).toBe(true);
    expect(visible.some((e) => e.scheme.id.startsWith('tn-'))).toBe(false);
  });

  it('Persona 3: Tamil Nadu woman homemaker (income 1.2L) gets Kalaignar Magalir Urimai / PM Ujjwala and zero student schemes', () => {
    const res = extractSlotsFromUtterance(
      'I am a woman homemaker in Tamil Nadu, age 35, annual family income 1.2 lakh.',
      { ...EMPTY_PROFILE }
    );
    expect(res.detectedCategory).toBe('general');
    expect(res.updatedProfile.gender).toBe('Female');

    const evals = evaluateSchemes(res.updatedProfile, 'general');
    const visible = evals.filter((e) => e.status !== 'ineligible');

    expect(visible.some((e) => e.scheme.id === 'tn-magalir-urimai-2026' && e.status === 'eligible')).toBe(true);
    expect(visible.some((e) => e.scheme.id === 'pm-ujjwala-2026' && e.status === 'eligible')).toBe(true);
    expect(visible.some((e) => e.scheme.persona === 'student')).toBe(false);
    expect(visible.some((e) => e.scheme.id === 'mh-ladki-bahin-2026')).toBe(false);
  });

  it('Persona 4: Uttar Pradesh street vendor & artisan get PM SVANidhi & PM Vishwakarma', () => {
    const artisanRes = extractSlotsFromUtterance(
      'I am a carpenter in Uttar Pradesh, age 30, no family member in govt job, income 1.5 lakh.',
      { ...EMPTY_PROFILE }
    );
    expect(artisanRes.detectedCategory).toBe('artisan');
    const artisanEvals = evaluateSchemes(artisanRes.updatedProfile, 'artisan');
    expect(artisanEvals.some((e) => e.scheme.id === 'pm-vishwakarma-2026' && e.status === 'eligible')).toBe(true);

    const vendorRes = extractSlotsFromUtterance(
      'I am a street vendor in Uttar Pradesh, age 32, income 1.5 lakh.',
      { ...EMPTY_PROFILE }
    );
    expect(vendorRes.detectedCategory).toBe('artisan');
    const vendorEvals = evaluateSchemes(vendorRes.updatedProfile, 'artisan');
    expect(vendorEvals.some((e) => e.scheme.id === 'pm-svanidhi-2026' && e.status === 'eligible')).toBe(true);
  });

  it('Persona 5: Senior citizen widow (age 65, BPL) gets IGNOAPS, IGNWPS & Ayushman Bharat', () => {
    const res = extractSlotsFromUtterance(
      'I am a 65 year old widow woman in Bihar, annual income 80000.',
      { ...EMPTY_PROFILE }
    );
    expect(res.detectedCategory).toBe('general');
    const evals = evaluateSchemes(res.updatedProfile, 'general');
    const visible = evals.filter((e) => e.status !== 'ineligible');

    expect(visible.some((e) => e.scheme.id === 'ignoaps-2026' && e.status === 'eligible')).toBe(true);
    expect(visible.some((e) => e.scheme.id === 'ignwps-2026' && e.status === 'eligible')).toBe(true);
    expect(visible.some((e) => e.scheme.id === 'pmjay-universal-2026' && e.status === 'eligible')).toBe(true);
  });

  it('Persona 6: Parses multilingual post-result voice commands (EN, TA/Tanglish, HI/Hinglish)', () => {
    expect(parsePostResultVoiceCommand('Read scheme 1')).toEqual({ type: 'read_scheme', index: 0 });
    expect(parsePostResultVoiceCommand('rendavathu scheme padi')).toEqual({ type: 'read_scheme', index: 1 });
    expect(parsePostResultVoiceCommand('teesri yojana padho')).toEqual({ type: 'read_scheme', index: 2 });
    expect(parsePostResultVoiceCommand('How to apply for second scheme')).toEqual({ type: 'how_to_apply', index: 1 });
    expect(parsePostResultVoiceCommand('eppadi apply')).toEqual({ type: 'how_to_apply', index: 0 });
    expect(parsePostResultVoiceCommand('WhatsApp anuppu')).toEqual({ type: 'share_whatsapp' });
    expect(parsePostResultVoiceCommand('Print slip')).toEqual({ type: 'print_slip' });
    expect(parsePostResultVoiceCommand('Start over')).toEqual({ type: 'start_over' });
  });
});
