import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, Plus, Search } from 'lucide-react';
import { formatDateHeading } from '../../lib/utils';
import { User } from '../../types';

export interface HeaderProps {
  user?: User | null;
  title?: string;
  subtitle?: string;
  onQuickAdd?: (type: 'task' | 'goal') => void;
  onSearchClick?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  user,
  title,
  subtitle,
  onQuickAdd,
  onSearchClick,
}) => {
  const navigate = useNavigate();
  const userName = user?.name || 'Alex';
  const displayTitle = title || `Welcome, ${userName.split(' ')[0]}`;
  const displayDate = subtitle || formatDateHeading();

  return (
    <header className="flex items-center justify-between gap-4 py-3 sm:py-4 mb-4 select-none">
      {/* Title & Context */}
      <div className="min-w-0">
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#321813] font-display truncate">
          {displayTitle}
        </h1>
        <p className="text-xs sm:text-sm text-[#75685D] mt-0.5">{displayDate}</p>
      </div>

      {/* Action buttons */}
      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        {/* Quick AI Trigger */}
        <button
          type="button"
          onClick={() => navigate('/legacy/assistant')}
          className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F7F4EB] border border-[#D4CDBD] text-[#82434A] font-medium text-xs hover:bg-[#EFEBE0] hover:border-[#82434A] transition-colors cursor-pointer shadow-xs whitespace-nowrap shrink-0"
          title="Open Nivi AI Planning Assistant"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#82434A] shrink-0" />
          <span>Ask Nivi</span>
        </button>

        {/* Quick Add Button */}
        {onQuickAdd && (
          <button
            type="button"
            onClick={() => onQuickAdd('task')}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#82434A] text-white font-medium text-xs hover:bg-[#6E383E] active:scale-95 transition-all cursor-pointer whitespace-nowrap shadow-xs shrink-0"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
            <span className="hidden xs:inline">New Block</span>
          </button>
        )}

        {/* Search */}
        {onSearchClick && (
          <button
            type="button"
            onClick={onSearchClick}
            className="w-8 h-8 rounded-lg bg-[#F7F4EB] border border-[#D4CDBD] flex items-center justify-center text-[#75685D] hover:text-[#321813] hover:bg-[#EFEBE0] transition-colors cursor-pointer shadow-xs shrink-0"
            title="Search Workspace"
          >
            <Search className="w-3.5 h-3.5 shrink-0" />
          </button>
        )}

        {/* Profile Avatar */}
        <button
          type="button"
          onClick={() => navigate('/legacy/profile')}
          className="w-8 h-8 rounded-full bg-[#82434A] text-[#F7F4EB] font-semibold text-xs flex items-center justify-center shadow-xs hover:bg-[#6E383E] transition-all cursor-pointer shrink-0"
          title="Profile & Calibration"
        >
          {userName.charAt(0).toUpperCase()}
        </button>
      </div>
    </header>
  );
};
