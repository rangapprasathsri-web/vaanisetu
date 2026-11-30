import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, Lock, ShieldCheck, Ticket } from 'lucide-react';
import { LocalePack } from '../locales';
import { PERSONA_SCHEMAS } from '../schemas/personas';
import { CitizenPersona, CitizenProfile, SchemeEvaluation } from '../types';

interface VerificationExportCardProps {
  persona: CitizenPersona;
  categoryLabel?: string;
  profile: CitizenProfile;
  evaluations: SchemeEvaluation[];
  isConfirmed: boolean;
  canConfirm: boolean;
  locale: LocalePack;
  onConfirm: () => void;
  onDownloadPdf: () => void;
}

function buildCaseId(profile: CitizenProfile): string {
  const seed = `${profile.citizenName}|${profile.state}|${profile.tradeType}|${profile.course}`;
  let hash = 1042;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 9000 + 1000;
  }
  return `Case #VS-2026-${hash}`;
}

export function VerificationExportCard({
  persona,
  categoryLabel,
  profile,
  evaluations,
  isConfirmed,
  canConfirm,
  locale,
  onConfirm,
  onDownloadPdf
}: VerificationExportCardProps) {
  const eligibleSchemes = evaluations.filter((e) => e.status === 'eligible');
  const potentialSchemes = evaluations.filter((e) => e.status === 'potential');
  const passSchemes = eligibleSchemes;
  const checklistDocs = Array.from(
    new Set(
      passSchemes
        .slice(0, 3)
        .flatMap((e) => e.scheme.requiredDocuments)
    )
  ).slice(0, 4);

  const caseNumber = buildCaseId(profile);

  return (
    <div className="dark-surface relative overflow-hidden rounded-3xl border border-[#141413] bg-[#141413] text-[#FAF8F4] shadow-editorial-hover">
      {/* Top Ticket Header */}
      <div className="p-6 pb-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Ticket className="h-4 w-4 text-[#E85D2A]" />
            <span className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#FAF8F4]/80">
              VAANISETU CIVIC PASS
            </span>
          </div>

          <span className="whitespace-nowrap rounded-md border border-white/20 bg-white/10 px-2.5 py-1 font-mono text-[11px] font-bold text-[#FAF8F4]">
            {caseNumber}
          </span>
        </div>

        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#FAF8F4]/60">
              Citizen Persona · {categoryLabel || PERSONA_SCHEMAS[persona].title}
            </div>
            <h2 className="mt-1 font-serif text-3xl tracking-tight text-[#FAF8F4]">
              {profile.citizenName || 'Verified Citizen Applicant'}
            </h2>
          </div>

          {isConfirmed ? (
            <motion.span
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 420, damping: 24 }}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#157A54] px-3 py-1 font-mono text-[11px] font-bold text-white"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              VERIFIED PASS
            </motion.span>
          ) : (
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-white/20 bg-white/10 px-3 py-1 font-mono text-[11px] font-semibold text-[#FAF8F4]/80">
              <Lock className="h-3.5 w-3.5 text-[#E85D2A]" />
              AWAITING CONFIRMATION
            </span>
          )}
        </div>

        {/* Matched Schemes & Document Checklist */}
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-white/15 bg-white/[0.05] p-3.5">
            <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#FAF8F4]/60">
              Matched Schemes ({eligibleSchemes.length > 0 ? `${eligibleSchemes.length} Eligible` : `${potentialSchemes.length} Pending`})
            </div>
            <ul className="mt-2 space-y-1 text-xs text-[#FAF8F4]/90">
              {passSchemes
                .slice(0, 3)
                .map((ev) => (
                  <li key={ev.scheme.id} className="flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#E85D2A]" />
                    <span className="truncate font-medium">{ev.scheme.shortName}</span>
                  </li>
                ))}
              {passSchemes.length === 0 && (
                <li className="text-[#FAF8F4]/55">
                  {potentialSchemes.length > 0
                    ? `No verified eligible schemes yet (${potentialSchemes.length} pending confirmation).`
                    : 'Complete voice or form slots to populate.'}
                </li>
              )}
            </ul>
          </div>

          <div className="rounded-2xl border border-white/15 bg-white/[0.05] p-3.5">
            <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#FAF8F4]/60">
              Document Readiness Checklist
            </div>
            <ul className="mt-2 space-y-1 text-xs text-[#FAF8F4]/90">
              {checklistDocs.length > 0 ? (
                checklistDocs.map((doc, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span className="mt-0.5 font-mono text-[10px] text-[#157A54]">[ ]</span>
                    <span className="line-clamp-1">{doc}</span>
                  </li>
                ))
              ) : (
                <li className="text-[#FAF8F4]/55">Aadhaar, Income & Bank NPCI seeding.</li>
              )}
            </ul>
          </div>
        </div>
      </div>

      {/* Perforated Ticket Divider */}
      <div className="relative flex items-center">
        <span className="-ml-3 h-6 w-6 rounded-full bg-[#FAF8F4]" aria-hidden="true" />
        <div className="w-full border-t-2 border-dashed border-white/25" />
        <span className="-mr-3 h-6 w-6 rounded-full bg-[#FAF8F4]" aria-hidden="true" />
      </div>

      {/* Ticket Footer CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-6 pt-5">
        <p className="max-w-md text-xs text-[#FAF8F4]/75">
          {isConfirmed ? locale.ui.verifiedBadge : locale.ui.verificationPrompt}
        </p>

        {!isConfirmed ? (
          <motion.button
            type="button"
            disabled={!canConfirm}
            whileHover={canConfirm ? { scale: 1.02 } : undefined}
            whileTap={canConfirm ? { scale: 0.98 } : undefined}
            onClick={onConfirm}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-[#E85D2A] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#d24f20] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <CheckCircle2 className="h-4 w-4" />
            {locale.ui.verifyBtn}
          </motion.button>
        ) : (
          <motion.button
            type="button"
            initial={{ scale: 0.94, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={onDownloadPdf}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-[#FAF8F4] px-5 py-2.5 text-xs font-bold text-[#141413] transition hover:bg-[#E85D2A] hover:text-white"
          >
            <span>Download Verified PDF Pass</span>
            <ArrowRight className="h-4 w-4" />
          </motion.button>
        )}
      </div>
    </div>
  );
}
