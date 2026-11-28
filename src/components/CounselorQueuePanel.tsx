import { motion } from 'framer-motion';
import { ClipboardList, PlusCircle, Trash2, Users } from 'lucide-react';
import { formatInr } from '../engine/eligibilityEngine';
import { LocalePack } from '../locales';
import { CitizenProfile, ScreenedCitizenRecord, ScreeningCategory } from '../types';

interface CounselorQueuePanelProps {
  activeCategory: ScreeningCategory;
  onChangeCategory: (cat: ScreeningCategory) => void;
  profile: CitizenProfile;
  queue: ScreenedCitizenRecord[];
  locale: LocalePack;
  onSaveAndNext: () => void;
  onClearQueue: () => void;
}

const SCREENING_CATEGORIES: Array<{ id: ScreeningCategory; label: string }> = [
  { id: 'farmer', label: '01 Farmer' },
  { id: 'student', label: '02 Student' },
  { id: 'artisan', label: '03 Small Business' }
];

export function CounselorQueuePanel({
  activeCategory,
  onChangeCategory,
  profile,
  queue,
  locale,
  onSaveAndNext,
  onClearQueue
}: CounselorQueuePanelProps) {
  const canSave = Boolean(
    profile.citizenName ||
      profile.state ||
      profile.landholdingAcres !== null ||
      profile.course ||
      profile.tradeType
  );

  const totalAnnualUnlock = queue.reduce((sum, item) => sum + item.maxAnnualBenefitInr, 0);

  return (
    <div className="editorial-card rounded-3xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-[#141413]">
            <ClipboardList className="h-4.5 w-4.5 text-[#E85D2A]" />
            {locale.ui.counselorQueueTitle}
          </h2>
          <p className="text-xs text-[#57534E]">{locale.ui.counselorQueueSubtitle}</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!canSave}
            onClick={onSaveAndNext}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#141413] px-4 py-2 text-xs font-bold text-[#FAF8F4] transition hover:bg-[#E85D2A] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <PlusCircle className="h-3.5 w-3.5" />
            {locale.ui.addToQueueBtn}
          </button>

          {queue.length > 0 && (
            <button
              type="button"
              onClick={onClearQueue}
              title="Clear screened roster"
              aria-label="Clear screened roster"
              className="inline-flex items-center rounded-full border border-[#E5E0D5] bg-[#F3EFE6] p-2 text-[#57534E] transition hover:border-[#141413] hover:text-[#141413]"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="mt-3.5 flex flex-wrap items-center gap-2">
        <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#57534E]">
          Active Intake Template:
        </span>
        {SCREENING_CATEGORIES.map((cat) => {
          const active = cat.id === activeCategory;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onChangeCategory(cat.id)}
              className={`rounded-full border px-3 py-1 font-mono text-xs font-semibold transition ${
                active
                  ? 'border-[#141413] bg-[#141413] text-[#FAF8F4]'
                  : 'border-[#E5E0D5] bg-[#FAF8F4] text-[#57534E] hover:border-[#141413] hover:text-[#141413]'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl border border-[#E5E0D5] bg-[#FAF8F4] px-3.5 py-2.5">
          <div className="flex items-center gap-1.5 font-mono text-[10.5px] uppercase text-[#57534E]">
            <Users className="h-3.5 w-3.5 text-[#E85D2A]" />
            Citizens Screened
          </div>
          <div className="mt-0.5 font-mono text-lg font-bold text-[#141413]">{queue.length}</div>
        </div>
        <div className="rounded-2xl border border-[#E5E0D5] bg-[#FAF8F4] px-3.5 py-2.5">
          <div className="font-mono text-[10.5px] uppercase text-[#57534E]">
            Est. Top Benefit Pool
          </div>
          <div className="mt-0.5 font-mono text-lg font-bold text-[#157A54]">
            {formatInr(totalAnnualUnlock)}
          </div>
        </div>
      </div>

      <div className="mt-3.5 space-y-2">
        {queue.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#E5E0D5] bg-[#FAF8F4] px-4 py-5 text-center text-xs text-[#57534E]">
            Speak or simulate any Farmer, Student, or Artisan profile, then click &ldquo;{locale.ui.addToQueueBtn}&rdquo; to build a verified batch screening report.
          </div>
        ) : (
          queue.map((item, idx) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E5E0D5] bg-[#FAF8F4] px-3.5 py-2.5 text-xs"
            >
              <div>
                <div className="flex items-center gap-2 font-bold text-[#141413]">
                  <span className="font-mono text-[#57534E]">#{String(idx + 1).padStart(2, '0')}</span>
                  <span>{item.profile.citizenName || 'Unnamed Citizen'}</span>
                  <span className="rounded border border-[#E5E0D5] bg-white px-2 py-0.5 font-mono text-[10px] uppercase text-[#57534E]">
                    {item.category}
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] text-[#57534E]">
                  {item.profile.state || 'State N/A'} · Top: {item.topSchemes.join(', ') || 'Pending'}
                </div>
              </div>
              <div className="flex items-center gap-1.5 font-mono">
                <span className="rounded-full bg-[#157A54]/12 px-2.5 py-1 text-[10.5px] font-bold text-[#157A54]">
                  {item.eligibleCount} eligible
                </span>
                {item.almostEligibleCount > 0 && (
                  <span className="rounded-full bg-[#C87A14]/15 px-2 py-1 text-[10.5px] font-bold text-[#9A5B0B]">
                    {item.almostEligibleCount} almost
                  </span>
                )}
              </div>
            </motion.div>
          ))
        )}
      </div>
    </div>
  );
}
