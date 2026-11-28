import { Quote } from 'lucide-react';
import { getSampleScriptsForPersona, LocalePack } from '../locales';
import { CitizenPersona, SampleScript } from '../types';

interface SampleVoiceScriptsProps {
  persona: CitizenPersona;
  locale: LocalePack;
  onRunScript: (script: SampleScript) => void;
}

export function SampleVoiceScripts({
  persona,
  locale,
  onRunScript
}: SampleVoiceScriptsProps) {
  const scripts = getSampleScriptsForPersona(persona);

  return (
    <div className="space-y-2.5 border-t border-[#E5E0D5] pt-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Quote className="h-3.5 w-3.5 text-[#E85D2A]" />
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#141413]">
            Sample Voice Scripts
          </h2>
        </div>
        <span className="text-[11px] text-[#57534E]">{locale.ui.sampleScriptsHint}</span>
      </div>

      <div className="divide-y divide-[#E5E0D5] overflow-hidden rounded-2xl border border-[#E5E0D5] bg-white">
        {scripts.map((script) => (
          <button
            key={script.id}
            type="button"
            onClick={() => onRunScript(script)}
            title={script.description}
            className="group flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition hover:bg-[#FAF8F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#E85D2A]"
          >
            <span className="shrink-0 whitespace-nowrap rounded-md border border-[#E5E0D5] bg-[#F3EFE6] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wide text-[#57534E]">
              {script.label.split(' ')[0]}
            </span>

            <span className="min-w-0 flex-1 truncate text-xs font-medium text-[#141413]">
              “{script.text}”
            </span>

            <span className="shrink-0 whitespace-nowrap font-mono text-[11px] font-bold text-[#E85D2A] transition group-hover:translate-x-0.5">
              Speak →
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
