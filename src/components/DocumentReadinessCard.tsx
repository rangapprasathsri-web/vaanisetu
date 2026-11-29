import { AlertTriangle, Check, FileCheck2, Mic, RotateCcw, Volume2, X } from 'lucide-react';
import { DocCheckStatus, NormalizedDoc } from '../utils/documentChecklist';

interface DocumentReadinessCardProps {
  docs: NormalizedDoc[];
  docStatus: Record<string, DocCheckStatus>;
  currentDocIndex: number | null;
  questionText: string | null;
  summaryText: string | null;
  isListening: boolean;
  isSpeaking: boolean;
  onAnswer: (answer: 'yes' | 'no') => void;
  onReplay: () => void;
  onReplyByVoice: () => void;
  onRestartCheck: () => void;
}

export function DocumentReadinessCard({
  docs,
  docStatus,
  currentDocIndex,
  questionText,
  summaryText,
  isListening,
  isSpeaking,
  onAnswer,
  onReplay,
  onReplyByVoice,
  onRestartCheck
}: DocumentReadinessCardProps) {
  if (docs.length === 0) return null;

  const isChecking = currentDocIndex !== null && currentDocIndex < docs.length;
  const readyDocs = docs.filter((d) => docStatus[d.key] === 'ready');
  const missingDocs = docs.filter((d) => docStatus[d.key] === 'missing');
  const isComplete = !isChecking && Object.keys(docStatus).length > 0;

  if (!isChecking && !isComplete) return null;

  return (
    <section
      aria-label={isChecking ? 'Check Your Documents' : 'Application Readiness'}
      className="rounded-3xl border border-[#157A54]/30 bg-white p-6 shadow-sm"
    >
      {isChecking && questionText ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#157A54]">
              <FileCheck2 className="h-4 w-4" />
              <span>Check Your Documents</span>
            </div>
            <span className="rounded-full bg-[#FAF8F4] px-3 py-1 font-mono text-[11px] font-bold text-[#141413]">
              {currentDocIndex + 1} / {docs.length}
            </span>
          </div>

          <p className="font-serif text-xl leading-snug text-[#141413] sm:text-2xl">
            {questionText}
          </p>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => onAnswer('yes')}
              className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-full bg-[#157A54] px-6 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#116344]"
            >
              <Check className="h-4 w-4" />
              <span>Yes, Ready</span>
            </button>

            <button
              type="button"
              onClick={() => onAnswer('no')}
              className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-full bg-[#B43D13] px-6 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#94310E]"
            >
              <X className="h-4 w-4" />
              <span>No, Missing</span>
            </button>

            <button
              type="button"
              onClick={onReplyByVoice}
              className={`inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-full px-5 py-2.5 text-sm font-bold transition ${
                isListening
                  ? 'bg-[#141413] text-[#FAF8F4]'
                  : 'border border-[#E85D2A] bg-[#E85D2A]/10 text-[#E85D2A] hover:bg-[#E85D2A] hover:text-white'
              }`}
            >
              <Mic className="h-4 w-4" />
              <span>{isListening ? 'Listening...' : 'Reply by Voice'}</span>
            </button>

            <button
              type="button"
              onClick={onReplay}
              className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-full border border-[#141413]/15 bg-[#FAF8F4] px-4 py-2.5 text-xs font-bold text-[#141413] transition hover:border-[#141413]"
            >
              <Volume2 className={`h-4 w-4 text-[#157A54] ${isSpeaking ? 'animate-pulse' : ''}`} />
              <span>Replay</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#157A54]">
              <FileCheck2 className="h-4 w-4" />
              <span>Application Readiness</span>
            </div>

            <div className="flex items-center gap-2">
              {summaryText && (
                <button
                  type="button"
                  onClick={onReplay}
                  className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-full border border-[#141413]/15 bg-[#FAF8F4] px-3.5 py-1.5 font-mono text-[11px] font-bold text-[#141413] transition hover:border-[#141413]"
                >
                  <Volume2
                    className={`h-3.5 w-3.5 text-[#157A54] ${isSpeaking ? 'animate-pulse' : ''}`}
                  />
                  <span>Replay Summary</span>
                </button>
              )}

              <button
                type="button"
                onClick={onRestartCheck}
                className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-full border border-[#141413]/15 bg-white px-3.5 py-1.5 font-mono text-[11px] font-semibold text-[#57534E] transition hover:border-[#141413] hover:text-[#141413]"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Re-check</span>
              </button>
            </div>
          </div>

          {summaryText && <p className="text-sm font-medium text-[#141413]">{summaryText}</p>}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#157A54]/25 bg-[#157A54]/6 p-4">
              <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#157A54]">
                <Check className="h-3.5 w-3.5" />
                <span>Ready to Apply ({readyDocs.length})</span>
              </div>
              <ul className="mt-2 space-y-1 text-xs font-medium text-[#141413]">
                {readyDocs.length > 0 ? (
                  readyDocs.map((d) => (
                    <li key={d.key} className="flex items-center gap-1.5">
                      <Check className="h-3 w-3 shrink-0 text-[#157A54]" />
                      <span>{d.label}</span>
                    </li>
                  ))
                ) : (
                  <li className="text-[#57534E]">No documents confirmed yet.</li>
                )}
              </ul>
            </div>

            <div className="rounded-2xl border border-[#C87A14]/30 bg-[#C87A14]/8 p-4">
              <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#9A5B0B]">
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>Need to Arrange ({missingDocs.length})</span>
              </div>
              <ul className="mt-2 space-y-1 text-xs font-medium text-[#141413]">
                {missingDocs.length > 0 ? (
                  missingDocs.map((d) => (
                    <li key={d.key} className="flex items-center gap-1.5">
                      <AlertTriangle className="h-3 w-3 shrink-0 text-[#C87A14]" />
                      <span>{d.label}</span>
                    </li>
                  ))
                ) : (
                  <li className="text-[#157A54]">All essential documents ready!</li>
                )}
              </ul>
              {missingDocs.length > 0 && (
                <p className="mt-2.5 border-t border-[#C87A14]/20 pt-2 text-[11px] leading-relaxed text-[#7A4707]">
                  Get missing documents at your nearest <strong>CSC / e-Sevai / MeeSeva / Tehsil</strong> centre.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

