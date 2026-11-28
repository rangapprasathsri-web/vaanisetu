import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bot, MessageSquare, User } from 'lucide-react';
import { LocalePack } from '../locales';
import { TranscriptEntry } from '../types';

interface TranscriptFeedProps {
  entries: TranscriptEntry[];
  locale: LocalePack;
}

export function TranscriptFeed({ entries, locale }: TranscriptFeedProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [entries.length]);

  return (
    <div className="space-y-2.5 border-t border-[#E5E0D5] pt-4">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#141413]">
          <MessageSquare className="h-3.5 w-3.5 text-[#157A54]" />
          {locale.ui.transcriptTitle}
        </h2>
        <span className="whitespace-nowrap rounded-md border border-[#E5E0D5] bg-[#F3EFE6] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#57534E]">
          {entries.length} msgs
        </span>
      </div>

      <div
        ref={scrollRef}
        aria-live="polite"
        aria-label="Live conversation transcript"
        className="max-h-56 space-y-2.5 overflow-y-auto rounded-2xl border border-[#E5E0D5] bg-white p-3.5"
      >
        {entries.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#E5E0D5] bg-[#FAF8F4] px-4 py-6 text-center text-xs text-[#57534E]">
            {locale.ui.transcriptEmpty}
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {entries.map((entry) => {
              const isUser = entry.speaker === 'user';
              const isLowConf =
                typeof entry.confidence === 'number' && entry.confidence < 80;
              return (
                <motion.div
                  key={entry.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                  className={`flex gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <div className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#E5E0D5] bg-[#F3EFE6] text-[#141413]">
                      <Bot className="h-3.5 w-3.5" />
                    </div>
                  )}

                  <div
                    className={`max-w-[85%] rounded-2xl border px-3.5 py-2.5 text-xs leading-relaxed ${
                      isUser
                        ? isLowConf
                          ? 'border-[#C87A14]/50 bg-[#C87A14]/10 text-[#141413]'
                          : 'border-[#141413] bg-[#141413] text-[#FAF8F4]'
                        : 'border-[#E5E0D5] bg-[#FAF8F4] text-[#141413]'
                    }`}
                  >
                    <p>{entry.text}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1">
                      {typeof entry.confidence === 'number' && (
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                            isLowConf
                              ? 'bg-[#C87A14] text-white'
                              : isUser
                                ? 'bg-[#157A54] text-white'
                                : 'bg-[#F3EFE6] text-[#57534E]'
                          }`}
                        >
                          ASR {entry.confidence}%
                        </span>
                      )}
                      {entry.extractedSlots?.map((slot) => (
                        <span
                          key={slot}
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                            isUser && !isLowConf
                              ? 'bg-white/15 text-[#FAF8F4]'
                              : 'border border-[#E5E0D5] bg-white text-[#57534E]'
                          }`}
                        >
                          +{slot}
                        </span>
                      ))}
                    </div>
                  </div>

                  {isUser && (
                    <div className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#E85D2A] text-white">
                      <User className="h-3.5 w-3.5" />
                    </div>
                  )}
                </motion.div>
              );
            })}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}
