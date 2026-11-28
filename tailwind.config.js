/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        serif: ['"Instrument Serif"', 'Georgia', 'Cambria', 'serif'],
        sans: [
          '"Plus Jakarta Sans"',
          'Inter',
          '"Noto Sans Tamil"',
          '"Noto Sans Devanagari"',
          'system-ui',
          '-apple-system',
          'sans-serif'
        ],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace']
      },
      colors: {
        ivory: '#FAF8F4',
        parchment: '#F3EFE6',
        ink: '#141413',
        muted: '#57534E',
        hairline: '#E5E0D5',
        vermilion: '#E85D2A',
        forest: '#157A54',
        ochre: '#C87A14'
      },
      boxShadow: {
        editorial: '0 1px 2px rgba(20, 20, 19, 0.04), 0 8px 24px -12px rgba(20, 20, 19, 0.08)',
        'editorial-hover': '0 4px 12px rgba(20, 20, 19, 0.08), 0 14px 30px -12px rgba(20, 20, 19, 0.14)'
      }
    }
  },
  plugins: []
};
