/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        serif: ['"Playfair Display"', '"EB Garamond"', 'Baskerville', 'Georgia', 'Cambria', '"Times New Roman"', 'serif'],
        cinzel: ['"Cinzel"', 'Baskerville', 'Georgia', 'serif'],
        garamond: ['"EB Garamond"', 'Georgia', 'Baskerville', 'serif'],
        sans: ['"Readex Pro"', 'system-ui', 'sans-serif'],
      },
      colors: {
        paper: '#F7F5EF',
        parchment: {
          DEFAULT: '#F9F7F1',
          light: '#FCFBF7',
          dark: '#EDE7D8',
          border: '#DCD4C2',
        },
        oxford: {
          DEFAULT: '#002147',
          dark: '#001630',
          light: '#0E3666',
          tint: '#EBF1F8',
        },
        crimson: {
          DEFAULT: '#8A1C24',
          dark: '#6D141B',
          tint: '#FAECEE',
        },
        gold: {
          DEFAULT: '#B89047',
          dark: '#967230',
          light: '#D4B06A',
          tint: '#FAF5EA',
        },
        ink: {
          DEFAULT: '#1A1815',
          soft: '#45403B',
          faint: '#7A7268',
        },
        mark: {
          DEFAULT: '#002147',
          dark: '#001630',
          tint: '#EBF1F8',
        },
        pen: {
          DEFAULT: '#8A1C24',
          tint: '#FAECEE',
        },
        danger: {
          DEFAULT: '#8A1C24',
          tint: '#FAECEE',
        },
        ok: {
          DEFAULT: '#1E5136',
          tint: '#E8F3ED',
        },
        line: '#DED7C8',
      },
      boxShadow: {
        '2xs': '0 1px 2px 0 rgba(0, 0, 0, 0.04)',
        xs: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
        parchment: '0 4px 20px -2px rgba(42, 36, 26, 0.08), 0 2px 6px -1px rgba(42, 36, 26, 0.04)',
        sheet: '0 16px 48px -8px rgba(42, 36, 26, 0.16), 0 0 0 1px rgba(42, 36, 26, 0.1)',
        seal: '0 2px 10px rgba(138, 28, 36, 0.25)',
        academic: '0 1px 3px rgba(42, 36, 26, 0.08), 0 1px 2px rgba(42, 36, 26, 0.04)',
      },
    },
  },
  plugins: [],
};
