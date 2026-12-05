import forms from '@tailwindcss/forms';

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F8FAFC',
        surface: '#FFFFFF',
        brand: {
          950: '#042F2E',
          900: '#074440',
          800: '#115E59',
          700: '#0F766E',
          600: '#0D9488',
          500: '#14B8A6',
          200: '#99F6E4',
          100: '#CCFBF1',
          50: '#F0FDFA',
        },
        semantic: {
          red: '#B91C1C',
          'red-bright': '#E11D48',
          'red-bg': '#FFF1F2',
          'red-border': '#FECDD3',
          amber: '#B45309',
          'amber-bright': '#D97706',
          'amber-bg': '#FFFBEB',
          'amber-border': '#FDE68A',
          green: '#15803D',
          'green-bright': '#059669',
          'green-bg': '#ECFDF5',
          'green-border': '#A7F3D0',
          blue: '#1D4ED8',
          'blue-bg': '#EEF2FF',
          'blue-border': '#C7D2FE',
          violet: '#6D28D9',
          'violet-bg': '#F5F3FF',
          'violet-border': '#DDD6FE',
        },
        saffron: {
          500: '#F59E0B',
          600: '#D97706',
          700: '#B45309',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 3px rgba(15, 23, 42, 0.04), 0 1px 2px rgba(15, 23, 42, 0.02)',
        'card-hover': '0 8px 20px -4px rgba(15, 23, 42, 0.08), 0 2px 6px -1px rgba(15, 23, 42, 0.04)',
        elevated: '0 10px 25px -5px rgba(15, 23, 42, 0.08), 0 4px 10px -2px rgba(15, 23, 42, 0.04)',
      },
    },
  },
  plugins: [forms],
};
