import { useState } from 'react';
import { motion, type Variants } from 'framer-motion';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  HelpCircle,
  IndianRupee,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';
import { formatInr, summarizeEvaluations } from '../engine/eligibilityEngine';
import { LanguageCode, SchemeEvaluation } from '../types';
import { computeSchemeDocReadiness, DocCheckStatus } from '../utils/documentChecklist';

interface ScholarshipResultsProps {
  evaluations: SchemeEvaluation[];
  language?: LanguageCode;
  speakingSchemeId?: string | null;
  onToggleReadAloud?: (evaluation: SchemeEvaluation) => void;
  docStatus?: Record<string, DocCheckStatus>;
  topSchemeIds?: string[];
}

const listVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.05 }
  }
};

const cardVariants: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { type: 'spring' as const, stiffness: 320, damping: 26 }
  }
};

export function ScholarshipResults({
  evaluations,
  language = 'en',
  speakingSchemeId = null,
  onToggleReadAloud,
  docStatus,
  topSchemeIds
}: ScholarshipResultsProps) {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  if (evaluations.length === 0) return null;

  // Hide hard-disqualified / ineligible schemes completely from the main results list
  const visibleEvaluations = evaluations.filter((e) => e.status !== 'ineligible');
  const summary = summarizeEvaluations(evaluations);
  const eligibleCount = summary.eligibleCount;
  const potentialCount = summary.potentialCount;
  const almostCount = summary.almostEligibleCount;

  const filterMetaText =
    language === 'ta'
      ? `✓ ${eligibleCount > 0 ? `${eligibleCount} தகுதி` : `${potentialCount} பொருந்தும்`} • ${summary.ineligibleFilteredCount} தகுதியற்ற திட்டங்கள் வடிகட்டப்பட்டன`
      : language === 'hi'
        ? `✓ ${eligibleCount > 0 ? `${eligibleCount} पात्र` : `${potentialCount} उपयुक्त`} • ${summary.ineligibleFilteredCount} अपात्र योजनाएं फ़िल्टर की गईं`
        : `✓ ${eligibleCount > 0 ? `${eligibleCount} eligible` : `${potentialCount} matching`} • Filtered out ${summary.ineligibleFilteredCount} ineligible schemes deterministically`;

  const whyQualifyLabel =
    language === 'ta'
      ? 'ஏன் தகுதி பெறுகிறீர்கள்'
      : language === 'hi'
        ? 'आप पात्र क्यों हैं'
        : 'Why you qualify';

  return (
    <section aria-label="Zero-Hallucination Eligibility Audit" className="space-y-4">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold tracking-tight text-[#141413]">
            Deterministic Eligibility Audit
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <span className="whitespace-nowrap rounded-full bg-[#157A54]/12 px-3 py-1 font-mono text-[11px] font-bold text-[#157A54]">
              {eligibleCount} Eligible
            </span>
            {potentialCount > 0 && (
              <span className="whitespace-nowrap rounded-full border border-[#E5E0D5] bg-[#FAF8F4] px-3 py-1 font-mono text-[11px] font-bold text-[#141413]">
                {potentialCount} Partially Eligible
              </span>
            )}
            {almostCount > 0 && (
              <span className="whitespace-nowrap rounded-full bg-[#C87A14]/15 px-3 py-1 font-mono text-[11px] font-bold text-[#9A5B0B]">
                {almostCount} Almost Eligible
              </span>
            )}
          </div>
        </div>

        <p className="font-mono text-[11px] text-[#57534E]">{filterMetaText}</p>
      </div>

      {visibleEvaluations.length === 0 ? (
        <div className="rounded-2xl border border-[#E5E0D5] bg-white p-6 text-xs text-[#57534E]">
          No matching schemes found for the current profile details. Try updating your details or starting over.
        </div>
      ) : (
        <motion.div
          key={visibleEvaluations.map((e) => `${e.scheme.id}:${e.status}:${e.passedCount}`).join('|')}
          variants={listVariants}
          initial="hidden"
          animate="visible"
          className="space-y-3.5"
        >
          {visibleEvaluations.map((evaluation) => {
          const { scheme, status, ruleChecks, almostEligibleReason } = evaluation;
          const isEligible = status === 'eligible';
          const isAlmost = status === 'almost_eligible';
          const isIneligible = status === 'ineligible';
          const isTopMatched = !topSchemeIds || topSchemeIds.includes(scheme.id);
          const readiness =
            docStatus && isTopMatched ? computeSchemeDocReadiness(scheme, docStatus) : null;

          return (
            <motion.article
              key={scheme.id}
              variants={cardVariants}
              className={`rounded-2xl border bg-white p-6 transition-colors ${
                isEligible
                  ? 'border-[#157A54]/40'
                  : isAlmost
                    ? 'border-[#C87A14]/55'
                    : isIneligible
                      ? 'border-[#E5E0D5] opacity-70'
                      : 'border-[#E5E0D5]'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                        isEligible
                          ? 'bg-[#157A54] text-white'
                          : isAlmost
                            ? 'bg-[#C87A14] text-white'
                            : isIneligible
                              ? 'bg-[#E5E0D5] text-[#57534E]'
                              : 'border border-[#E5E0D5] bg-[#FAF8F4] text-[#141413]'
                      }`}
                    >
                      {isEligible ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : isAlmost ? (
                        <AlertTriangle className="h-3 w-3" />
                      ) : (
                        <HelpCircle className="h-3 w-3" />
                      )}
                      {isEligible
                        ? 'Eligible'
                        : isAlmost
                          ? 'Almost Eligible · Missing 1 Rule'
                          : isIneligible
                            ? 'Ineligible'
                            : 'Partially Eligible · Pending Details'}
                    </span>

                    <span className="font-mono text-[11px] text-[#57534E]">
                      {scheme.provider}
                    </span>

                    {readiness && (
                      <span
                        className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                          readiness.isReady
                            ? 'bg-[#157A54]/12 text-[#157A54]'
                            : 'bg-[#C87A14]/15 text-[#9A5B0B]'
                        }`}
                      >
                        {readiness.isReady
                          ? 'Ready to Apply'
                          : `${readiness.missingCount} Doc${readiness.missingCount > 1 ? 's' : ''} Needed`}
                      </span>
                    )}
                  </div>

                  <h3 className="text-base font-bold leading-snug text-[#141413]">
                    {scheme.name}
                  </h3>
                </div>

                <div className="flex shrink-0 items-start gap-2.5 whitespace-nowrap text-right">
                  {onToggleReadAloud && (
                    <button
                      type="button"
                      onClick={() => onToggleReadAloud(evaluation)}
                      aria-label={
                        speakingSchemeId === scheme.id ? 'Stop reading scheme' : 'Read scheme aloud'
                      }
                      aria-pressed={speakingSchemeId === scheme.id}
                      title={
                        speakingSchemeId === scheme.id ? 'Stop reading' : 'Read scheme aloud'
                      }
                      className={`inline-flex h-9 w-9 items-center justify-center rounded-full border transition ${
                        speakingSchemeId === scheme.id
                          ? 'border-[#E85D2A] bg-[#E85D2A] text-white shadow-xs'
                          : 'border-[#E5E0D5] bg-[#FAF8F4] text-[#141413] hover:border-[#E85D2A] hover:text-[#E85D2A]'
                      }`}
                    >
                      {speakingSchemeId === scheme.id ? (
                        <VolumeX className="h-4 w-4" />
                      ) : (
                        <Volume2 className="h-4 w-4" />
                      )}
                    </button>
                  )}

                  <div>
                    <div className="flex items-center justify-end font-mono text-sm font-bold text-[#157A54]">
                      <IndianRupee className="h-3.5 w-3.5" />
                      {formatInr(scheme.annualBenefitInr).replace('₹', '')}
                    </div>
                    <div className="font-mono text-[10px] uppercase text-[#57534E]">benefit</div>
                  </div>
                </div>
              </div>

              <p className="mt-2 text-xs leading-relaxed text-[#57534E]">
                {scheme.benefitSummary}
              </p>

              {almostEligibleReason && (
                <div className="mt-3 rounded-xl bg-[#C87A14]/10 px-3 py-2 text-xs font-medium text-[#7A4707]">
                  {almostEligibleReason}
                </div>
              )}

              {/* Compact Anti-Scam Trust Line */}
              <p className="mt-2.5 font-mono text-[11px] font-medium text-[#157A54]">
                Official Fee: {scheme.officialFee || '₹0 (Free on official portal)'} • Helpline:{' '}
                {scheme.helpline || '1800-11-0001'}
              </p>

              {/* Collapsible Explainable Rule Trace & 3-Step Apply Guide (Collapsed by default) */}
              <div className="mt-3 border-t border-[#E5E0D5] pt-3">
                <button
                  type="button"
                  onClick={() =>
                    setExpandedIds((prev) => ({ ...prev, [scheme.id]: !prev[scheme.id] }))
                  }
                  aria-expanded={Boolean(expandedIds[scheme.id])}
                  className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#57534E] transition hover:text-[#141413]"
                >
                  <span>{whyQualifyLabel}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${
                      expandedIds[scheme.id] ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {expandedIds[scheme.id] && (
                  <div className="mt-2.5 space-y-2.5">
                    <div className="flex flex-wrap gap-1.5">
                      {ruleChecks
                        .filter((r) => r.passed === true)
                        .slice(0, 4)
                        .map((rule) => (
                          <span
                            key={rule.id}
                            title={rule.detail}
                            className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-[#157A54]/30 bg-[#157A54]/10 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[#157A54]"
                          >
                            <Check className="h-3 w-3" />
                            <span>{rule.label}</span>
                          </span>
                        ))}

                      {ruleChecks
                        .filter((r) => r.passed !== true)
                        .slice(0, 2)
                        .map((rule) => (
                          <span
                            key={rule.id}
                            title={rule.detail}
                            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 font-mono text-[10.5px] font-semibold ${
                              rule.passed === false
                                ? 'border-[#E85D2A]/40 bg-[#E85D2A]/10 text-[#B43D13]'
                                : 'border-[#E5E0D5] bg-[#FAF8F4] text-[#57534E]'
                            }`}
                          >
                            {rule.passed === false ? (
                              <X className="h-3 w-3" />
                            ) : (
                              <span>?</span>
                            )}
                            <span>{rule.label}</span>
                          </span>
                        ))}
                    </div>

                    {scheme.applySteps && scheme.applySteps.length > 0 && (
                      <div className="rounded-xl border border-[#E5E0D5] bg-[#FAF8F4] p-3">
                        <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#57534E]">
                          How to Apply (3 Steps)
                        </div>
                        <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-xs text-[#141413]">
                          {scheme.applySteps.slice(0, 3).map((step, idx) => (
                            <li key={idx}>{step}</li>
                          ))}
                        </ol>
                      </div>
                    )}

                    {scheme.officialUrl && (
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#57534E]">
                          Official Portal:
                        </span>
                        <a
                          href={scheme.officialUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-[#E85D2A] underline-offset-4 hover:underline"
                        >
                          <span>{scheme.portal}</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </motion.article>
          );
          })}
        </motion.div>
      )}
    </section>
  );
}
