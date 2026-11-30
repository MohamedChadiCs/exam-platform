/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Roboto"', '"Readex Pro"', 'system-ui', 'sans-serif'],
        google: ['"Plus Jakarta Sans"', '"Roboto"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
        serif: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      colors: {
        surface: '#F8FAFD',
        paper: '#FFFFFF',
        gblue: {
          DEFAULT: '#1A73E8',
          light: '#4285F4',
          dark: '#1557B0',
          tint: '#E8F0FE',
          hover: '#1967D2',
        },
        gred: {
          DEFAULT: '#EA4335',
          light: '#F28B82',
          dark: '#C5221F',
          tint: '#FCE8E6',
        },
        gyellow: {
          DEFAULT: '#F9AB00',
          light: '#FDD663',
          dark: '#E37400',
          tint: '#FEF7E0',
        },
        ggreen: {
          DEFAULT: '#34A853',
          light: '#81C995',
          dark: '#137333',
          tint: '#E6F4EA',
        },
        parchment: {
          DEFAULT: '#F8FAFD',
          light: '#FFFFFF',
          dark: '#F1F3F4',
          border: '#DADCE0',
        },
        oxford: {
          DEFAULT: '#1A73E8',
          dark: '#1557B0',
          light: '#4285F4',
          tint: '#E8F0FE',
        },
        crimson: {
          DEFAULT: '#EA4335',
          dark: '#C5221F',
          tint: '#FCE8E6',
        },
        gold: {
          DEFAULT: '#F9AB00',
          dark: '#E37400',
          light: '#FDD663',
          tint: '#FEF7E0',
        },
        ink: {
          DEFAULT: '#202124',
          soft: '#5F6368',
          faint: '#80868B',
        },
        mark: {
          DEFAULT: '#1A73E8',
          dark: '#1557B0',
          tint: '#E8F0FE',
        },
        pen: {
          DEFAULT: '#EA4335',
          tint: '#FCE8E6',
        },
        danger: {
          DEFAULT: '#EA4335',
          tint: '#FCE8E6',
        },
        ok: {
          DEFAULT: '#34A853',
          tint: '#E6F4EA',
        },
        line: '#DADCE0',
      },
      boxShadow: {
        '2xs': '0 1px 2px 0 rgba(60, 64, 67, 0.08)',
        xs: '0 1px 3px 0 rgba(60, 64, 67, 0.12), 0 1px 2px 0 rgba(60, 64, 67, 0.08)',
        google: '0 1px 3px 0 rgba(60, 64, 67, 0.15), 0 1px 2px 0 rgba(60, 64, 67, 0.1)',
        'google-hover': '0 2px 8px 0 rgba(60, 64, 67, 0.2), 0 1px 3px 1px rgba(60, 64, 67, 0.12)',
        'google-modal': '0 4px 24px 0 rgba(60, 64, 67, 0.25), 0 1px 6px 0 rgba(60, 64, 67, 0.15)',
        sheet: '0 1px 3px 0 rgba(60, 64, 67, 0.15), 0 4px 12px 0 rgba(60, 64, 67, 0.08)',
        parchment: '0 1px 3px 0 rgba(60, 64, 67, 0.15), 0 1px 2px 0 rgba(60, 64, 67, 0.1)',
        academic: '0 1px 3px 0 rgba(60, 64, 67, 0.12)',
        seal: '0 2px 8px rgba(26, 115, 232, 0.25)',
      },
      transitionTimingFunction: {
        google: 'cubic-bezier(0.2, 0, 0, 1)',
        bounce: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
      },
    },
  },
  plugins: [],
};
