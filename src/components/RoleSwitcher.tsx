import { motion } from 'framer-motion';
import { CitizenPersona } from '../types';

interface RoleSwitcherProps {
  persona: CitizenPersona;
  onChangePersona: (persona: CitizenPersona) => void;
}

const PERSONA_PILLS: Array<{ id: CitizenPersona; num: string; label: string }> = [
  { id: 'farmer', num: '01', label: 'Farmer' },
  { id: 'student', num: '02', label: 'Student' },
  { id: 'artisan', num: '03', label: 'Small Business' },
  { id: 'counselor', num: '04', label: 'Teacher / CSC' }
];

export function RoleSwitcher({ persona, onChangePersona }: RoleSwitcherProps) {
  return (
    <section aria-label="Citizen Persona Switcher" className="w-full">
      <div
        role="tablist"
        aria-label="Select Citizen Persona"
        className="inline-flex flex-wrap items-center gap-1.5 rounded-full border border-[#E5E0D5] bg-[#F3EFE6] p-1.5"
      >
        {PERSONA_PILLS.map((item) => {
          const active = persona === item.id;

          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChangePersona(item.id)}
              className={`relative inline-flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E85D2A] ${
                active ? 'text-[#FAF8F4]' : 'text-[#141413] hover:bg-white/70'
              }`}
            >
              {active && (
                <motion.div
                  layoutId="activeRolePill"
                  transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                  className="absolute inset-0 rounded-full bg-[#141413] shadow-editorial"
                />
              )}

              <span
                className={`relative z-10 font-mono text-[10.5px] font-bold ${
                  active ? 'text-[#E85D2A]' : 'text-[#57534E]'
                }`}
              >
                {item.num}
              </span>
              <span className="relative z-10 tracking-tight">{item.label}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
