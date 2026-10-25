import React, { createContext, useContext, useState, useLayoutEffect } from 'react';
import { ThemeId, ThemeDefinition } from '../../types/theme';
import { THEME_DEFINITIONS, DEFAULT_THEME_ID } from '../../lib/themeDefinitions';

interface ThemeContextValue {
  theme: ThemeId;
  setTheme: (theme: ThemeId) => void;
  themeDefinition: ThemeDefinition;
  allThemes: ThemeDefinition[];
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const STORAGE_KEY = 'zeitplan_theme_v2';

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setCurrentTheme] = useState<ThemeId>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as ThemeId;
      if (saved && THEME_DEFINITIONS[saved]) {
        return saved;
      }
    } catch {
      // ignore
    }
    return DEFAULT_THEME_ID;
  });

  const setTheme = (newTheme: ThemeId) => {
    if (THEME_DEFINITIONS[newTheme]) {
      setCurrentTheme(newTheme);
      try {
        localStorage.setItem(STORAGE_KEY, newTheme);
      } catch {
        // ignore
      }
    }
  };

  // Apply data-theme attribute and CSS variables immediately on root
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);

    const tokens = THEME_DEFINITIONS[theme].tokens;
    // Map tokens to CSS variables
    root.style.setProperty('--bg-base', tokens.bgBase);
    root.style.setProperty('--bg-secondary', tokens.bgSecondary);
    root.style.setProperty('--surface-glass', tokens.surfaceGlass);
    root.style.setProperty('--surface-glass-hover', tokens.surfaceGlassHover);
    root.style.setProperty('--surface-elevated', tokens.surfaceElevated);
    root.style.setProperty('--surface-card', tokens.surfaceCard);
    root.style.setProperty('--text-primary', tokens.textPrimary);
    root.style.setProperty('--text-secondary', tokens.textSecondary);
    root.style.setProperty('--text-muted', tokens.textMuted);
    root.style.setProperty('--border', tokens.border);
    root.style.setProperty('--border-subtle', tokens.borderSubtle);
    root.style.setProperty('--border-strong', tokens.borderStrong);
    root.style.setProperty('--border-accent', tokens.borderAccent);
    root.style.setProperty('--accent', tokens.accent);
    root.style.setProperty('--accent-hover', tokens.accentHover);
    root.style.setProperty('--accent-active', tokens.accentActive);
    root.style.setProperty('--accent-soft', tokens.accentSoft);
    root.style.setProperty('--accent-text', tokens.accentText);
    root.style.setProperty('--accent-glow', tokens.accentGlow);
    root.style.setProperty('--input-bg', tokens.inputBg);
    root.style.setProperty('--input-border', tokens.inputBorder);
    root.style.setProperty('--input-text', tokens.inputText);
    root.style.setProperty('--input-border-focus', tokens.borderAccent);
    root.style.setProperty('--input-placeholder', tokens.textMuted);
    root.style.setProperty('--button-primary-bg', tokens.buttonPrimaryBg);
    root.style.setProperty('--button-primary-text', tokens.buttonPrimaryText);
    root.style.setProperty('--button-secondary-bg', tokens.buttonSecondaryBg);
    root.style.setProperty('--button-secondary-text', tokens.buttonSecondaryText);
    root.style.setProperty('--calendar-fixed-bg', tokens.calendarFixedBg);
    root.style.setProperty('--calendar-fixed-text', tokens.calendarFixedText);
    root.style.setProperty('--calendar-ai-bg', tokens.calendarAiBg);
    root.style.setProperty('--calendar-ai-text', tokens.calendarAiText);
    root.style.setProperty('--semantic-success', tokens.semanticSuccess);
    root.style.setProperty('--semantic-warning', tokens.semanticWarning);
    root.style.setProperty('--semantic-error', tokens.semanticError);
    root.style.setProperty('--semantic-info', tokens.semanticInfo);

    // Update body background and color classes
    if (THEME_DEFINITIONS[theme].isDark) {
      document.body.classList.add('dark');
      root.style.colorScheme = 'dark';
    } else {
      document.body.classList.remove('dark');
      root.style.colorScheme = 'light';
    }
  }, [theme]);

  const allThemes = Object.values(THEME_DEFINITIONS);
  const themeDefinition = THEME_DEFINITIONS[theme] || THEME_DEFINITIONS[DEFAULT_THEME_ID];

  return (
    <ThemeContext.Provider value={{ theme, setTheme, themeDefinition, allThemes }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
