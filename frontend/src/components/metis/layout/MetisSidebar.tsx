import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Home,
  Calendar,
  Target,
  BarChart2,
  Brain,
  MessageSquare,
  Plus,
  Settings,
  X,
} from 'lucide-react';

interface MetisSidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

interface NavItem {
  name: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
}

const navItems: NavItem[] = [
  { name: 'Home', path: '/', icon: Home },
  { name: 'Plan', path: '/plan', icon: Calendar },
  { name: 'Goals', path: '/goals', icon: Target },
  { name: 'Stats', path: '/stats', icon: BarChart2 },
  { name: 'What Metis learned', path: '/learned', icon: Brain },
  { name: 'AI Chat', path: '/chat', icon: MessageSquare },
];

export const MetisSidebar: React.FC<MetisSidebarProps> = ({
  isOpen = false,
  onClose,
}) => {
  const navigate = useNavigate();

  return (
    <>
      {/* Mobile / Tablet Overlay for < 1024px */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-40 lg:hidden transition-opacity"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed top-0 left-0 bottom-0 w-[240px] bg-white border-r border-[#E3E2E2] z-50 flex flex-col justify-between transition-transform duration-200 ease-in-out font-['Geist_Variable',Geist,sans-serif] ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Top: Brand Header & New Task Button & Navigation */}
        <div className="flex flex-col flex-1 overflow-y-auto">
          {/* Brand Header */}
          <div className="h-14 px-6 border-b border-[#E3E2E2] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-[17px] font-semibold text-[#1A1C1C] tracking-tight">
                Metis •
              </span>
              <span className="text-xs font-medium text-[#5E5E5E] bg-[#F4F3F3] border border-[#E3E2E2] px-1.5 py-0.5 rounded-md tabular-nums">
                V1.0
              </span>
            </div>

            {/* Mobile close button */}
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="lg:hidden p-1.5 text-[#5E5E5E] hover:text-[#1A1C1C] hover:bg-[#F4F3F3] rounded-lg transition-colors metis-focus-ring"
                aria-label="Close menu"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* New Task Action */}
          <div className="p-4 pb-2">
            <button
              type="button"
              onClick={() => {
                navigate('/new-task');
                if (onClose) onClose();
              }}
              className="w-full h-10 bg-black hover:bg-[#5E5E5E] text-white rounded-lg text-sm font-medium flex items-center justify-center gap-2 transition-colors metis-focus-ring cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>+ New task</span>
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="px-3 py-2 space-y-1">
            {navItems.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/'}
                onClick={() => {
                  if (onClose) onClose();
                }}
                className={({ isActive }) =>
                  `relative flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                    isActive
                      ? 'bg-[#F4F3F3] text-[#1A1C1C] font-semibold before:content-[\'\'] before:absolute before:left-0 before:top-1.5 before:bottom-1.5 before:w-[2px] before:bg-black before:rounded-r'
                      : 'text-[#5E5E5E] hover:text-[#1A1C1C] hover:bg-[#F4F3F3] font-medium'
                  } metis-focus-ring`
                }
              >
                <item.icon className="w-4 h-4 flex-shrink-0" />
                <span className="truncate">{item.name}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Bottom: User Profile Card & Settings Shortcut */}
        <div className="p-3 border-t border-[#E3E2E2]">
          <div
            onClick={() => {
              navigate('/settings');
              if (onClose) onClose();
            }}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                navigate('/settings');
                if (onClose) onClose();
              }
            }}
            className="flex items-center justify-between p-2 rounded-lg hover:bg-[#F4F3F3] transition-colors cursor-pointer metis-focus-ring"
            aria-label="Alex · Pro Plan, go to settings"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-full bg-black text-white text-xs font-medium flex items-center justify-center flex-shrink-0">
                A
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#1A1C1C] truncate">Alex</p>
                <p className="text-xs text-[#5E5E5E] truncate">Pro Plan</p>
              </div>
            </div>
            <Settings className="w-4 h-4 text-[#5E5E5E] hover:text-[#1A1C1C] flex-shrink-0 transition-colors" />
          </div>
        </div>
      </aside>
    </>
  );
};
