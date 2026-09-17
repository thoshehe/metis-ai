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
  const displayTitle = title || `Welcome back, ${userName.split(' ')[0]}`;
  const displayDate = subtitle || formatDateHeading();

  return (
    <header className="flex items-center justify-between gap-4 py-4 md:py-6 mb-2 select-none">
      {/* Title & Date */}
      <div className="min-w-0">
        <h1 className="text-2xl sm:text-3xl font-extrabold font-display tracking-tight text-[var(--text-primary)] truncate">
          {displayTitle}
        </h1>
        <p className="text-xs sm:text-sm font-medium text-[var(--text-secondary)] mt-0.5">{displayDate}</p>
      </div>

      {/* Action buttons */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Quick AI Trigger */}
        <button
          type="button"
          onClick={() => navigate('/assistant')}
          className="hidden sm:flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-[var(--accent-soft)] border border-[var(--border-accent)] text-[var(--accent)] font-semibold text-xs hover:brightness-110 transition-all cursor-pointer shadow-sm whitespace-nowrap shrink-0"
          title="Open Nivi AI Planning Assistant"
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span>Ask Nivi AI</span>
        </button>

        {/* Quick Add Button */}
        {onQuickAdd && (
          <button
            type="button"
            onClick={() => onQuickAdd('task')}
            className="flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[var(--button-primary-bg)] text-[var(--button-primary-text)] font-semibold text-xs shadow-accent-sm hover:brightness-110 active:scale-95 transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4 stroke-[2.5] shrink-0" />
            <span className="hidden xs:inline">Add Task</span>
          </button>
        )}

        {/* Search / Context */}
        {onSearchClick && (
          <button
            type="button"
            onClick={onSearchClick}
            className="w-9 h-9 rounded-2xl bg-[var(--surface-glass)] backdrop-blur-md border border-[var(--border)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-glass-hover)] transition-all cursor-pointer shadow-sm shrink-0"
            title="Search Workspace"
          >
            <Search className="w-4 h-4 shrink-0" />
          </button>
        )}

        {/* Profile Avatar */}
        <button
          type="button"
          onClick={() => navigate('/profile')}
          className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-[var(--surface-elevated)] border border-[var(--border-strong)] text-[var(--text-primary)] font-bold text-xs sm:text-sm flex items-center justify-center shadow-sm hover:scale-105 transition-all cursor-pointer shrink-0"
          title="View Profile & Appearance"
        >
          {userName.charAt(0).toUpperCase()}
        </button>
      </div>
    </header>
  );
};
