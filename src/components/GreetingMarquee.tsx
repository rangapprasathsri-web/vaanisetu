const GREETINGS = [
  'नमस्ते · Delhi · Hindi',
  'வணக்கம் · Chennai · Tamil',
  'নমস্কার · Kolkata · Bengali',
  'ನಮಸ್ಕಾರ · Bengaluru · Kannada',
  'ਸਤ ਸ੍ਰੀ ਅਕਾਲ · Amritsar · Punjabi',
  'നമസ്കാരം · Kochi · Malayalam',
  'నమస్కారం · Hyderabad · Telugu',
  'नमस्कार · Mumbai · Marathi'
];

export function GreetingMarquee() {
  return (
    <div
      aria-label="Multilingual greetings across India"
      className="w-full overflow-hidden border-b border-[#E5E0D5] bg-[#F3EFE6]/75 py-1.5"
    >
      <div className="animate-vaani-marquee">
        {[0, 1].map((dup) => (
          <div key={dup} className="flex shrink-0 items-center">
            {GREETINGS.map((item, idx) => (
              <span
                key={`${dup}-${idx}`}
                className="inline-flex items-center gap-3 whitespace-nowrap px-4 text-xs font-medium text-[#57534E]"
              >
                <span>{item}</span>
                <span className="h-1 w-1 rounded-full bg-[#E85D2A]" aria-hidden="true" />
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

