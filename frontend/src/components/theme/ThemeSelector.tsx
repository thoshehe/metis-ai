import React from 'react';
import { useTheme } from './ThemeContext';
import { ThemeId } from '../../types/theme';
import { Check, Palette } from 'lucide-react';
import { motion } from 'framer-motion';

export const ThemeSelector: React.FC = () => {
  const { theme: currentTheme, setTheme, allThemes } = useTheme();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold text-[var(--text-primary)] font-display flex items-center gap-2">
            <Palette className="w-4 h-4 text-[var(--accent)]" />
            Appearance & Visual Theme
          </h3>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Select your preferred visual atmosphere. Changes apply instantly across the entire application and persist on this device.
          </p>
        </div>
      </div>

      {/* Theme Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-2">
        {allThemes.map((item) => {
          const isSelected = currentTheme === item.id;
          const { preview } = item;

          return (
            <motion.button
              key={item.id}
              type="button"
              onClick={() => setTheme(item.id as ThemeId)}
              whileHover={{ scale: 1.02, transition: { duration: 0.15 } }}
              whileTap={{ scale: 0.98 }}
              className={`p-4 rounded-3xl text-left border transition-all relative overflow-hidden select-none cursor-pointer flex flex-col justify-between gap-3 min-w-0 ${
                isSelected
                  ? 'bg-[var(--surface-elevated)] border-2 shadow-lg'
                  : 'bg-[var(--surface-card)] border-[var(--border)] hover:border-[var(--border-strong)]'
              }`}
              style={{
                borderColor: isSelected ? preview.accent : undefined,
              }}
            >
              {/* Top Bar: Title, Tag, and Check Indicator */}
              <div className="flex items-start justify-between gap-2 min-w-0 w-full">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-extrabold text-sm text-[var(--text-primary)] truncate">
                      {item.name}
                    </span>
                    {item.isDark ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--surface-card)] text-[var(--text-secondary)] border border-[var(--border)] shrink-0">
                        Dark
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--surface-card)] text-[var(--text-secondary)] border border-[var(--border)] shrink-0">
                        Light
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5 font-medium line-clamp-1">
                    {item.tagline}
                  </p>
                </div>

                {/* Selected Checkmark Bubble */}
                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center transition-all shrink-0 ${
                    isSelected ? 'shadow-sm' : 'border border-[var(--border)] bg-transparent opacity-40'
                  }`}
                  style={{
                    backgroundColor: isSelected ? preview.accent : undefined,
                    color: item.tokens.accentText,
                  }}
                >
                  {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                </div>
              </div>

              {/* Theme Mini Visual Palette Swatch / UI Preview */}
              <div
                className="w-full h-16 rounded-2xl p-2.5 flex flex-col justify-between border shadow-inner overflow-hidden"
                style={{
                  backgroundColor: preview.bg,
                  borderColor: preview.border,
                }}
              >
                {/* Simulated Mini Card */}
                <div
                  className="rounded-xl px-2.5 py-1.5 flex items-center justify-between border shadow-xs"
                  style={{
                    backgroundColor: preview.surface,
                    borderColor: preview.border,
                  }}
                >
                  <div className="flex items-center gap-1.5">
                    <div
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: preview.accent }}
                    />
                    <div
                      className="w-12 h-2 rounded-full"
                      style={{ backgroundColor: preview.text, opacity: 0.8 }}
                    />
                  </div>
                  <div
                    className="w-6 h-3 rounded-lg flex items-center justify-center text-[8px] font-bold"
                    style={{
                      backgroundColor: preview.accent,
                      color: item.tokens.accentText,
                    }}
                  >
                    AI
                  </div>
                </div>

                {/* Simulated Progress bar swatch */}
                <div className="flex items-center gap-2">
                  <div
                    className="flex-1 h-1.5 rounded-full overflow-hidden"
                    style={{ backgroundColor: preview.surface }}
                  >
                    <div
                      className="h-full rounded-full w-2/3"
                      style={{ backgroundColor: preview.accent }}
                    />
                  </div>
                  <div
                    className="text-[9px] font-bold"
                    style={{ color: preview.accent }}
                  >
                    75%
                  </div>
                </div>
              </div>

              {/* Description footnote */}
              <p className="text-[11px] text-[var(--text-muted)] line-clamp-2 leading-relaxed">
                {item.description}
              </p>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
};
