import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Fintrix Premium Ivory & Burgundy Design Tokens
        'bg-base': '#E9E5D6',
        'bg-base-start': '#E9E5D6',
        'bg-base-end': '#E9E5D6',
        canvas: '#E9E5D6',
        surface: '#F7F4EB',
        'surface-subtle': '#F2EEE3',
        'surface-muted': '#EBE6D8',
        'surface-elevated': '#FFFFFF',
        'primary-dark': '#321813',
        burgundy: {
          DEFAULT: '#82434A',
          hover: '#6E383E',
          active: '#5C2E34',
          soft: '#F3ECE9',
          glow: 'rgba(130, 67, 74, 0.12)',
        },
        sand: {
          DEFAULT: '#C9B5A0',
          light: '#DFD5C6',
          dark: '#B09B84',
        },
        'muted-sand': '#C9B5A0',
        'border-color': '#D4CDBD',
        'border-subtle': '#DFD9CC',
        'border-strong': '#C4BCAC',
        'success-sage': '#87947A',
        'dusty-rose': '#B87B83',
        'rose-soft': '#F4ECEB',

        // Semantic Category Accents
        'accent-work': {
          DEFAULT: '#82434A',
          start: '#82434A',
          end: '#9E555D',
        },
        'accent-goal': {
          DEFAULT: '#87947A',
          start: '#87947A',
          end: '#99A88C',
        },
        'accent-social': {
          DEFAULT: '#A3636B',
          start: '#A3636B',
          end: '#B87B83',
        },

        'text-primary': '#321813',
        'text-secondary': '#75685D',
        'text-muted': '#9E9287',
        'card-glass': '#F7F4EB',

        // Brand Palette (Burgundy to Warm Sand)
        brand: {
          50: '#FAF7F2',
          100: '#F3ECE9',
          200: '#E4D5D2',
          300: '#CDB4B7',
          400: '#A8757D',
          500: '#82434A',
          600: '#6E383E',
          700: '#5C2E34',
          800: '#462327',
          900: '#321813',
        },

        accent: {
          DEFAULT: '#82434A',
          start: '#82434A',
          end: '#9E555D',
          hover: '#6E383E',
          soft: '#F3ECE9',
          glow: 'rgba(130, 67, 74, 0.12)',
        },

        glass: {
          surface: '#F7F4EB',
          'surface-hover': '#EFEBE0',
          'surface-elevated': '#FFFFFF',
          border: '#D4CDBD',
          'border-subtle': '#DFD9CC',
          'border-accent': '#82434A',
        },
        // Metis Scoped Pure Neutral Design Tokens (DESIGN.md)
        metis: {
          black: '#000000',
          white: '#FFFFFF',
          page: '#FAF9F9',
          'surface-subtle': '#F4F3F3',
          'surface-subtle-hover': '#EEEEED',
          track: '#EEEEED',
          border: '#E3E2E2',
          'border-inverse': '#474646',
          'control-border': '#747878',
          text: '#1A1C1C',
          'text-secondary': '#5E5E5E',
          'text-inverse-secondary': '#E3E2E2',
        },
      },
      fontFamily: {
        sans: ['"DM Sans"', 'system-ui', 'sans-serif'],
        display: ['"Manrope"', '"DM Sans"', 'sans-serif'],
        heading: ['"Manrope"', '"DM Sans"', 'sans-serif'],
        'metis-sans': ['"Geist Variable"', 'Geist', 'system-ui', 'sans-serif'],
        'metis-mono': ['"JetBrains Mono Variable"', '"JetBrains Mono"', 'monospace'],
      },
      borderRadius: {
        'metis-control': '8px',
        'metis-card': '12px',
        'metis-chip': '6px',
        'metis-full': '9999px',
        'xs': '4px',
        'sm': '6px',
        'md': '8px',
        'lg': '10px',
        'xl': '12px',
        '2xl': '14px',
        '3xl': '16px',
        'pill': '9999px',
      },
      boxShadow: {
        card: '0 1px 2px 0 rgba(50, 24, 19, 0.04)',
        glass: '0 1px 2px 0 rgba(50, 24, 19, 0.04)',
        'glass-hover': '0 2px 4px 0 rgba(50, 24, 19, 0.06)',
        'glass-elevated': '0 4px 16px -2px rgba(50, 24, 19, 0.08), 0 1px 3px -1px rgba(50, 24, 19, 0.04)',
        'glow-primary': '0 2px 8px -2px rgba(130, 67, 74, 0.16)',
        'glow-work': '0 2px 8px -2px rgba(130, 67, 74, 0.14)',
        'glow-goal': '0 2px 8px -2px rgba(135, 148, 122, 0.14)',
        'glow-social': '0 2px 8px -2px rgba(163, 99, 107, 0.14)',
        'card-work': '0 1px 2px 0 rgba(50, 24, 19, 0.04)',
        'card-goal': '0 1px 2px 0 rgba(50, 24, 19, 0.04)',
        'card-study': '0 1px 2px 0 rgba(50, 24, 19, 0.04)',
        'card-social': '0 1px 2px 0 rgba(50, 24, 19, 0.04)',
      },
      backgroundImage: {
        'canvas-clean': 'none',
      },
      backdropBlur: {
        xs: '2px',
      },
    },
  },
  plugins: [],
} satisfies Config;
