export type ThemeId = 'dark' | 'light' | 'sepia' | 'night-owl' | 'pink-day' | 'pink-night';

export interface ThemeColors {
  bgBase: string;
  bgSecondary: string;
  surfaceGlass: string;
  surfaceGlassHover: string;
  surfaceElevated: string;
  surfaceCard: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  borderSubtle: string;
  borderStrong: string;
  borderAccent: string;
  accent: string;
  accentHover: string;
  accentActive: string;
  accentSoft: string;
  accentText: string;
  accentGlow: string;
  inputBg: string;
  inputBorder: string;
  inputText: string;
  buttonPrimaryBg: string;
  buttonPrimaryText: string;
  buttonSecondaryBg: string;
  buttonSecondaryText: string;
  calendarFixedBg: string;
  calendarFixedText: string;
  calendarAiBg: string;
  calendarAiText: string;
  semanticSuccess: string;
  semanticWarning: string;
  semanticError: string;
  semanticInfo: string;
}

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  tagline: string;
  description: string;
  isDark: boolean;
  preview: {
    bg: string;
    surface: string;
    accent: string;
    text: string;
    border: string;
  };
  tokens: ThemeColors;
}
