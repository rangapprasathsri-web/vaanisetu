import { motion } from 'framer-motion';
import { AlertTriangle, Check } from 'lucide-react';
import { getSlotsForCategory, PersonaFieldSchema } from '../schemas/personas';
import { CitizenProfile, ScreeningCategory, SlotKey } from '../types';

interface LiveProfileFormProps {
  activeCategory: ScreeningCategory;
  profile: CitizenProfile;
  recentlyUpdatedSlots: SlotKey[];
  slotConfidence: Partial<Record<SlotKey, number>>;
  confirmedLowConfSlots: SlotKey[];
  showEditDrawer: boolean;
  onUpdateField: <K extends keyof CitizenProfile>(field: K, value: CitizenProfile[K]) => void;
  onConfirmLowConfSlot: (slot: SlotKey) => void;
}

function isSlotFilled(profile: CitizenProfile, key: SlotKey): boolean {
  const val = profile[key];
  if (typeof val === 'boolean') return true;
  if (typeof val === 'number') return true;
  return Boolean(val);
}

function formatSlotChipValue(profile: CitizenProfile, field: PersonaFieldSchema): string {
  const val = profile[field.key];
  if (field.key === 'course' && profile.courseLabel) return profile.courseLabel;
  if (field.key === 'familyIncome' && typeof val === 'number') {
    if (val >= 100000) {
      const lakhs = (val / 100000).toFixed(val % 100000 === 0 ? 0 : 1);
      return `₹${lakhs}L`;
    }
    return `₹${new Intl.NumberFormat('en-IN').format(val)}`;
  }
  if (field.key === 'marksPercent' && typeof val === 'number') return `${val}%`;
  if (field.key === 'landholdingAcres' && typeof val === 'number') return `${val} ac`;
  if (typeof val === 'boolean') {
    return val ? field.booleanTrueLabel || 'Yes' : field.booleanFalseLabel || 'No';
  }
  return String(val ?? '');
}

export function LiveProfileForm({
  activeCategory,
  profile,
  recentlyUpdatedSlots,
  slotConfidence,
  confirmedLowConfSlots,
  showEditDrawer,
  onUpdateField,
  onConfirmLowConfSlot
}: LiveProfileFormProps) {
  const fields = getSlotsForCategory(activeCategory);
  const filledFields = fields.filter((f) => isSlotFilled(profile, f.key));

  return (
    <section aria-label="Extracted Citizen Profile" className="space-y-3">
      {/* Extracted Profile Strip — ONLY extracted key-value chips, zero empty/pending fields */}
      {filledFields.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {filledFields.map((field) => {
            const pulsing = recentlyUpdatedSlots.includes(field.key);
            const conf = slotConfidence[field.key];
            const isLowConf =
              typeof conf === 'number' && conf < 80 && !confirmedLowConfSlots.includes(field.key);
            const displayVal = formatSlotChipValue(profile, field);

            return (
              <motion.div
                key={`${activeCategory}-chip-${field.key}`}
                animate={pulsing ? { scale: [1, 1.04, 1] } : { scale: 1 }}
                transition={{ duration: 0.4 }}
                className={`inline-flex items-center gap-2 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs ${
                  isLowConf
                    ? 'border-[#C87A14] bg-[#C87A14]/10 text-[#7A4707]'
                    : 'border-[#E5E0D5] bg-white text-[#141413]'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    isLowConf ? 'bg-[#C87A14]' : 'bg-[#157A54]'
                  }`}
                  title={typeof conf === 'number' ? `${conf}% ASR confidence` : 'Verified'}
                />
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#57534E]">
                  {field.label}
                </span>
                <span className="font-semibold text-[#141413]">{displayVal}</span>

                {isLowConf && (
                  <button
                    type="button"
                    onClick={() => onConfirmLowConfSlot(field.key)}
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-[#C87A14] px-2 py-0.5 font-mono text-[10px] font-bold text-white transition hover:bg-[#9A5B0B]"
                  >
                    <AlertTriangle className="h-2.5 w-2.5" />
                    Confirm ({conf}%)
                  </button>
                )}
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Optional Edit Details Drawer */}
      {showEditDrawer && (
        <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#E5E0D5] bg-white p-5 sm:grid-cols-2">
          {fields.map((field) => {
            const conf = slotConfidence[field.key];
            const isLowConf =
              typeof conf === 'number' && conf < 80 && !confirmedLowConfSlots.includes(field.key);

            return (
              <div
                key={`${activeCategory}-${field.key}`}
                className={`rounded-xl border p-3 ${
                  isLowConf ? 'border-[#C87A14] bg-[#C87A14]/5' : 'border-[#E5E0D5] bg-[#FAF8F4]/60'
                }`}
              >
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor={`field-${field.key}`}
                    className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#57534E]"
                  >
                    {field.label}
                  </label>
                  {isLowConf && (
                    <button
                      type="button"
                      onClick={() => onConfirmLowConfSlot(field.key)}
                      className="inline-flex items-center gap-0.5 whitespace-nowrap rounded-full bg-[#157A54] px-2 py-0.5 font-mono text-[10px] font-bold text-white"
                    >
                      <Check className="h-2.5 w-2.5" />
                      Verify
                    </button>
                  )}
                </div>

                {field.inputType === 'text' && (
                  <input
                    id={`field-${field.key}`}
                    type="text"
                    value={String(profile[field.key] ?? '')}
                    onChange={(e) =>
                      onUpdateField(
                        field.key,
                        e.target.value as CitizenProfile[typeof field.key]
                      )
                    }
                    placeholder={field.placeholder}
                    className="w-full bg-transparent text-sm font-semibold text-[#141413] placeholder-[#57534E]/45 outline-none"
                  />
                )}

                {field.inputType === 'number' && (
                  <input
                    id={`field-${field.key}`}
                    type="number"
                    min={field.min}
                    max={field.max}
                    step={field.step}
                    value={
                      profile[field.key] === null || profile[field.key] === undefined
                        ? ''
                        : String(profile[field.key])
                    }
                    onChange={(e) =>
                      onUpdateField(
                        field.key,
                        (e.target.value ? Number(e.target.value) : null) as CitizenProfile[typeof field.key]
                      )
                    }
                    placeholder={field.placeholder}
                    className="w-full bg-transparent font-mono text-sm font-semibold text-[#141413] placeholder-[#57534E]/45 outline-none"
                  />
                )}

                {field.inputType === 'select' && (
                  <select
                    id={`field-${field.key}`}
                    value={String(profile[field.key] ?? '')}
                    onChange={(e) => {
                      const val = e.target.value;
                      onUpdateField(field.key, val as CitizenProfile[typeof field.key]);
                      if (field.key === 'course') {
                        const opt = field.options?.find((o) => o.value === val);
                        onUpdateField('courseLabel', opt ? opt.label : '');
                      }
                    }}
                    className="w-full rounded-lg border border-[#E5E0D5] bg-white px-2 py-1 text-sm font-semibold text-[#141413] outline-none focus:border-[#141413]"
                  >
                    <option value="">Select {field.label}</option>
                    {field.options?.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                )}

                {field.inputType === 'boolean' && (
                  <button
                    id={`field-${field.key}`}
                    type="button"
                    onClick={() =>
                      onUpdateField(
                        field.key,
                        (profile[field.key] === true ? false : true) as CitizenProfile[typeof field.key]
                      )
                    }
                    className={`w-full rounded-lg border px-2.5 py-1.5 text-left text-xs font-semibold transition ${
                      profile[field.key] === true
                        ? field.key === 'familyInGovtService'
                          ? 'border-[#E85D2A]/40 bg-[#E85D2A]/10 text-[#9A3311]'
                          : 'border-[#157A54]/40 bg-[#157A54]/10 text-[#157A54]'
                        : profile[field.key] === false
                          ? 'border-[#157A54]/40 bg-[#157A54]/10 text-[#157A54]'
                          : 'border-[#E5E0D5] bg-white text-[#57534E]'
                    }`}
                  >
                    {profile[field.key] === true
                      ? field.booleanTrueLabel
                      : profile[field.key] === false
                        ? field.booleanFalseLabel
                        : 'Tap to toggle Yes / No'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
