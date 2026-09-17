import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Plandule v2 Design Tokens
        'bg-base-start': '#0F0A17',
        'bg-base-end': '#1C1330',
        'accent-primary-start': '#6C5CE7',
        'accent-primary-end': '#8B7CF6',
        'accent-work': {
          start: '#FFB648',
          end: '#FF8A3D',
          DEFAULT: '#FFB648',
        },
        'accent-goal': {
          start: '#7FF0D0',
          end: '#4ED8B8',
          DEFAULT: '#7FF0D0',
        },
        'accent-social': {
          start: '#FFC2E2',
          end: '#F79CC9',
          DEFAULT: '#FFC2E2',
        },
        'text-primary': '#FFFFFF',
        'text-secondary': '#B8AFC9',
        'card-glass': 'rgba(255, 255, 255, 0.06)',
        
        // Brand & Accent Palette
        brand: {
          50: '#F4F2FF',
          100: '#EBE6FF',
          200: '#D7CEFF',
          300: '#B8A5FE',
          400: '#9472FD',
          500: '#6C5CE7',
          600: '#5A45DC',
          700: '#4D36C8',
          800: '#402CA7',
          900: '#352588',
          950: '#1F1459',
        },
        accent: {
          DEFAULT: '#6C5CE7',
          start: '#6C5CE7',
          end: '#8B7CF6',
          glow: 'rgba(108, 92, 231, 0.4)',
        },
        glass: {
          surface: 'rgba(255, 255, 255, 0.06)',
          'surface-hover': 'rgba(255, 255, 255, 0.10)',
          'surface-elevated': 'rgba(255, 255, 255, 0.09)',
          border: 'rgba(255, 255, 255, 0.10)',
          'border-subtle': 'rgba(255, 255, 255, 0.05)',
          'border-accent': 'rgba(108, 92, 231, 0.35)',
        },
      },
      fontFamily: {
        sans: ['Poppins', '"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        display: ['Poppins', 'Outfit', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        heading: ['Poppins', 'Outfit', 'sans-serif'],
      },
      borderRadius: {
        '2xl': '18px',
        '3xl': '24px',
        '4xl': '32px',
        'pill': '9999px',
      },
      boxShadow: {
        glass: '0 8px 32px 0 rgba(0, 0, 0, 0.36), inset 0 1px 0 0 rgba(255, 255, 255, 0.08)',
        'glass-hover': '0 14px 40px 0 rgba(0, 0, 0, 0.45), inset 0 1px 0 0 rgba(255, 255, 255, 0.15)',
        'glass-elevated': '0 20px 48px -8px rgba(0, 0, 0, 0.5), inset 0 1px 1px 0 rgba(255, 255, 255, 0.12)',
        'glow-primary': '0 0 28px 0 rgba(108, 92, 231, 0.45)',
        'glow-work': '0 0 28px 0 rgba(255, 182, 72, 0.38)',
        'glow-goal': '0 0 28px 0 rgba(127, 240, 208, 0.38)',
        'glow-social': '0 0 28px 0 rgba(255, 194, 226, 0.38)',
        'card-work': '0 12px 36px -8px rgba(255, 138, 61, 0.25)',
        'card-goal': '0 12px 36px -8px rgba(78, 216, 184, 0.25)',
        'card-study': '0 12px 36px -8px rgba(108, 92, 231, 0.30)',
        'card-social': '0 12px 36px -8px rgba(247, 156, 201, 0.25)',
      },
      backgroundImage: {
        'plandule-gradient': 'radial-gradient(ellipse at top, #1C1330 0%, #0F0A17 100%)',
        'plandule-diagonal': 'linear-gradient(135deg, #0F0A17 0%, #1C1330 100%)',
        'gradient-work': 'linear-gradient(135deg, #FFB648 0%, #FF8A3D 100%)',
        'gradient-goal': 'linear-gradient(135deg, #7FF0D0 0%, #4ED8B8 100%)',
        'gradient-social': 'linear-gradient(135deg, #FFC2E2 0%, #F79CC9 100%)',
        'gradient-primary': 'linear-gradient(135deg, #6C5CE7 0%, #8B7CF6 100%)',
      },
      backdropBlur: {
        xs: '2px',
      },
    },
  },
  plugins: [],
} satisfies Config;
