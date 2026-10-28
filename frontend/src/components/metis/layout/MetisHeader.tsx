import React from 'react';
import { Menu } from 'lucide-react';

interface MetisHeaderProps {
  onMenuClick?: () => void;
}

export const MetisHeader: React.FC<MetisHeaderProps> = ({ onMenuClick }) => {
  return (
    <header className="fixed top-0 left-0 lg:left-[240px] right-0 h-14 bg-white border-b border-[#E3E2E2] px-6 z-30 flex items-center justify-between font-['Geist_Variable',Geist,sans-serif]">
      {/* Left: Hamburger (mobile/tablet < 1024px) & Current Date Context */}
      <div className="flex items-center gap-3">
        {onMenuClick && (
          <button
            type="button"
            onClick={onMenuClick}
            className="lg:hidden p-1.5 -ml-1 text-[#5E5E5E] hover:text-[#1A1C1C] hover:bg-[#F4F3F3] rounded-lg transition-colors metis-focus-ring"
            aria-label="Open sidebar menu"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}
        <span className="text-xs font-medium text-[#1A1C1C] flex items-center gap-1.5">
          <span>Thu, Oct 24</span>
          <span className="text-[#5E5E5E]">·</span>
          <span className="text-[#5E5E5E] font-['JetBrains_Mono_Variable',monospace] tabular-nums">
            PDT (UTC-7)
          </span>
        </span>
      </div>

      {/* Right: Sync Status & Black Avatar Circle (Strictly No Page Title) */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 text-xs text-[#5E5E5E]">
          <span className="w-2 h-2 rounded-full bg-black flex-shrink-0" />
          <span className="hidden sm:inline">Google Calendar · synced 2 min ago</span>
          <span className="sm:hidden">Synced 2m ago</span>
        </div>

        <div
          className="w-7 h-7 rounded-full bg-black text-white text-xs font-semibold flex items-center justify-center flex-shrink-0"
          aria-label="User avatar"
        >
          A
        </div>
      </div>
    </header>
  );
};
