/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['"Readex Pro"', 'system-ui', 'sans-serif'] },
      colors: {
        paper: '#F6F7FA',
        ink: { DEFAULT: '#14213D', soft: '#4A5675', faint: '#8A93AB' },
        mark: { DEFAULT: '#3346D3', dark: '#2636A8', tint: '#E8EBFC' },
        pen: { DEFAULT: '#C8312B', tint: '#FCEBEA' },
        danger: { DEFAULT: '#C8312B', tint: '#FCEBEA' },
        ok: { DEFAULT: '#1F7A4D', tint: '#E4F4EB' },
        line: '#DDE1EB',
      },
      boxShadow: {
        '2xs': '0 1px 2px 0 rgba(0, 0, 0, 0.04)',
        xs: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
        glass: '0 8px 32px 0 rgba(31, 38, 135, 0.08)',
        'glass-lg': '0 12px 40px 0 rgba(31, 38, 135, 0.14)',
        'glass-glow': '0 0 25px 0 rgba(51, 70, 211, 0.15)',
        sheet: '0 10px 40px -10px rgba(20, 33, 61, 0.1), 0 0 1px 1px rgba(20, 33, 61, 0.05)',
      },
      backdropBlur: {
        '2xs': '2px',
        xs: '4px',
      },
    },
  },
  plugins: [],
};
