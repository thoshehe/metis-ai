import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { 
  Home, 
  Calendar,
  Target,
  Sparkles, 
  Settings, 
  Plus, 
  Compass,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useAuth } from '../../hooks/useAuth';

export interface SidebarProps {
  onQuickAdd?: (type: 'task' | 'goal') => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ onQuickAdd }) => {
  const location = useLocation();
  const { user } = useAuth();

  const navItems = [
    {
      to: '/legacy/home',
      label: 'Today',
      icon: Home,
      activePattern: /^\/legacy(\/(home)?)?$/,
    },
    {
      to: '/legacy/planner',
      label: 'Plan',
      icon: Calendar,
      activePattern: /^\/legacy\/(planner|calendar|schedule)/,
    },
    {
      to: '/legacy/goals',
      label: 'Goals',
      icon: Target,
      activePattern: /^\/legacy\/(tasks|goals|goals-tasks)/,
    },
    {
      to: '/legacy/assistant',
      label: 'Nivi',
      icon: Sparkles,
      activePattern: /^\/legacy\/(assistant|ai|chat)/,
    },
    {
      to: '/legacy/profile',
      label: 'Settings',
      icon: Settings,
      activePattern: /^\/legacy\/(profile|settings)/,
    },
  ];

  return (
    <aside className="hidden lg:flex flex-col w-64 xl:w-72 fixed top-0 left-0 bottom-0 z-40 p-3.5 xl:p-4 select-none">
      <div className="flex-1 flex flex-col justify-between rounded-xl bg-[#F7F4EB] border border-[#D4CDBD] shadow-card p-4 xl:p-5 relative overflow-hidden text-[#321813]">
        {/* Top Header & Brand */}
        <div className="space-y-5 relative z-10">
          <div className="flex items-center justify-between">
            <NavLink to="/legacy/home" className="flex items-center gap-3 group">
              <div className="w-9 h-9 rounded-lg bg-[#321813] text-[#F7F4EB] flex items-center justify-center font-bold text-sm shadow-xs border border-[#321813] group-hover:bg-[#82434A] group-hover:border-[#82434A] transition-colors">
                Z
              </div>
              <div>
                <span className="font-bold text-base tracking-tight text-[#321813] block font-display">
                  ZeitPlan
                </span>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#87947A]" />
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#64584D]">
                    Adaptive Planning
                  </span>
                </div>
              </div>
            </NavLink>
          </div>

          {/* Quick Action Button */}
          {onQuickAdd && (
            <div className="pt-0.5">
              <button
                type="button"
                onClick={() => onQuickAdd('task')}
                className="w-full flex items-center justify-center gap-2 py-2 px-3.5 rounded-lg bg-[#82434A] text-white font-medium text-xs shadow-xs hover:bg-[#6E383E] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
                <span>New Focus Block</span>
              </button>
            </div>
          )}

          {/* Primary Navigation */}
          <nav className="space-y-1">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#64584D] px-3 pb-1">
              Workspace
            </div>
            {navItems.map((item) => {
              const isActive = item.activePattern.test(location.pathname);
              const Icon = item.icon;

              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={`relative flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-all duration-150 group ${
                    isActive
                      ? 'bg-[#82434A] text-[#F7F4EB] font-semibold shadow-xs'
                      : 'text-[#64584D] hover:text-[#321813] hover:bg-[#EFEBE0]'
                  }`}
                >
                  {isActive && (
                    <motion.div
                      layoutId="sidebar-active-bar"
                      className="absolute left-0 top-2 bottom-2 w-1 bg-[#C9B5A0] rounded-r-full"
                      transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                    />
                  )}
                  <Icon
                    className={`w-4 h-4 transition-colors shrink-0 ${
                      isActive ? 'text-[#F7F4EB]' : 'text-[#64584D] group-hover:text-[#321813]'
                    }`}
                  />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Bottom User & System Status */}
        <div className="relative z-10 pt-3.5 border-t border-[#D4CDBD] space-y-2">
          <NavLink
            to="/legacy/onboarding"
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#E9E5D6] border border-[#D4CDBD] text-[11px] text-[#64584D] hover:text-[#321813] hover:bg-[#E2DDD0] transition-all"
          >
            <Compass className="w-3.5 h-3.5 text-[#82434A]" />
            <span>Onboarding Guide</span>
          </NavLink>

          {/* User Profile Mini */}
          <NavLink
            to="/legacy/profile"
            className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-[#EFEBE0] transition-colors group"
          >
            <div className="w-8 h-8 rounded-full bg-[#82434A] text-[#F7F4EB] font-semibold text-xs flex items-center justify-center shrink-0 shadow-xs">
              {(user?.name?.charAt(0) || 'U').toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-semibold text-[#321813] truncate font-display group-hover:text-[#82434A] transition-colors">
                {user?.name || 'Account'}
              </div>
              <div className="text-[11px] text-[#64584D] truncate">
                {user?.email || 'Calibrated'}
              </div>
            </div>
          </NavLink>
        </div>
      </div>
    </aside>
  );
};
