import React from 'react';
import { Menu } from 'lucide-react';
import { useShellData } from '../../../data/shell';

interface MetisHeaderProps {
  isMenuOpen?: boolean;
  onMenuClick?: () => void;
  menuButtonRef?: React.RefObject<HTMLButtonElement>;
}

export const MetisHeader: React.FC<MetisHeaderProps> = ({
  isMenuOpen = false,
  onMenuClick,
  menuButtonRef,
}) => {
  const { user, context } = useShellData();

  return (
    <header className="fixed top-0 left-0 lg:left-[240px] right-0 h-14 bg-metis-white border-b border-metis-border px-6 z-30 flex items-center justify-between font-metis-sans">
      {/* Left: Hamburger (mobile/tablet < 1024px) & Current Date Context */}
      <div className="flex items-center gap-3">
        {onMenuClick && (
          <button
            ref={menuButtonRef}
            id="metis-menu-button"
            type="button"
            onClick={onMenuClick}
            aria-expanded={isMenuOpen}
            aria-controls="metis-sidebar-mobile"
            aria-label="Toggle navigation menu"
            className="lg:hidden p-1.5 -ml-1 text-metis-text-secondary hover:text-metis-text hover:bg-metis-surface-subtle rounded-lg transition-colors metis-focus-ring"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}
        <span className="text-xs font-medium text-metis-text flex items-center gap-1.5">
          <span>{context.dateDisplay}</span>
          <span className="text-metis-text-secondary">·</span>
          <span className="text-metis-text-secondary font-metis-mono tabular-nums">
            {context.timezoneDisplay}
          </span>
        </span>
      </div>

      {/* Right: Sync Status & Black Avatar Circle (Strictly No Page Title) */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 text-xs text-metis-text-secondary">
          <span
            className={`w-2 h-2 rounded-full flex-shrink-0 ${
              context.calendarSyncDisplay.includes('not connected')
                ? 'border border-metis-border-control'
                : 'bg-metis-black'
            }`}
          />
          <span className="hidden sm:inline">{context.calendarSyncDisplay}</span>
          <span className="sm:hidden">{context.calendarSyncMobileDisplay}</span>
        </div>

        <div
          className="w-7 h-7 rounded-full bg-metis-black text-metis-white text-xs font-semibold flex items-center justify-center flex-shrink-0 font-metis-mono"
          aria-label={`User avatar for ${user.name}`}
        >
          {user.avatarText}
        </div>
      </div>
    </header>
  );
};
