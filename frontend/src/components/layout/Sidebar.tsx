import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { 
  Home, 
  Calendar,
  Target,
  Sparkles, 
  Settings, 
  Plus, 
  Compass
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
      to: '/',
      label: 'Today',
      icon: Home,
      activePattern: /^\/(dashboard|home|today)?$/,
    },
    {
      to: '/planner',
      label: 'Plan',
      icon: Calendar,
      activePattern: /^\/(planner|calendar|schedule)/,
    },
    {
      to: '/goals',
      label: 'Goals',
      icon: Target,
      activePattern: /^\/(tasks|goals|goals-tasks)/,
    },
    {
      to: '/assistant',
      label: 'Nivi',
      icon: Sparkles,
      activePattern: /^\/(assistant|ai|chat)/,
    },
    {
      to: '/profile',
      label: 'Settings',
      icon: Settings,
      activePattern: /^\/(profile|settings)/,
    },
  ];

  return (
    <aside className="hidden lg:flex flex-col w-64 xl:w-72 fixed top-0 left-0 bottom-0 z-40 p-4 xl:p-5 select-none">
      <div className="flex-1 flex flex-col justify-between rounded-[24px] bg-white/[0.04] backdrop-blur-2xl border border-white/10 shadow-2xl p-5 relative overflow-hidden text-white">
        {/* Subtle background glow */}
        <div className="absolute -top-16 -left-16 w-40 h-40 bg-[#6C5CE7]/20 rounded-full blur-3xl pointer-events-none" />

        {/* Top Header & Brand */}
        <div className="space-y-5 relative z-10">
          <div className="flex items-center justify-between">
            <NavLink to="/" className="flex items-center gap-3 group">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#6C5CE7] to-[#8B7CF6] text-white flex items-center justify-center font-extrabold shadow-lg shadow-[#6C5CE7]/30 group-hover:scale-105 transition-transform">
                Z
              </div>
              <div>
                <span className="font-extrabold text-xl tracking-tight text-white block">
                  ZeitPlan
                </span>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#7FF0D0] animate-pulse" />
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#B8AFC9]">
                    AI Platform v2
                  </span>
                </div>
              </div>
            </NavLink>
          </div>

          {/* Quick Action Button */}
          {onQuickAdd && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => onQuickAdd('task')}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-full bg-white text-[#0F0A17] font-bold text-sm shadow-lg shadow-white/15 hover:bg-[#F4F2FF] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4 stroke-[2.5] shrink-0" />
                <span>Add Task</span>
              </button>
            </div>
          )}

          {/* Primary Navigation */}
          <nav className="space-y-1">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#B8AFC9]/60 px-3 pb-1">
              Workspace
            </div>
            {navItems.map((item) => {
              const isActive = item.activePattern.test(location.pathname);
              const Icon = item.icon;

              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={`relative flex items-center gap-3.5 px-3.5 py-2.5 rounded-2xl font-medium text-sm transition-all duration-200 group ${
                    isActive
                      ? 'text-white font-bold bg-white/10 shadow-sm border border-white/15'
                      : 'text-[#B8AFC9] hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  {isActive && (
                    <motion.div
                      layoutId="sidebar-active-bar"
                      className="absolute left-0 top-2 bottom-2 w-1.5 bg-[#8B7CF6] rounded-r-full shadow-[0_0_10px_#8B7CF6]"
                      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                    />
                  )}
                  <Icon
                    className={`w-4 h-4 transition-colors ${
                      isActive ? 'text-[#8B7CF6]' : 'text-[#B8AFC9] group-hover:text-white'
                    }`}
                  />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Bottom User / Focus Status Widget */}
        <div className="relative z-10 pt-4 border-t border-white/10 space-y-3">
          <NavLink
            to="/onboarding"
            className="flex items-center gap-2 p-2.5 rounded-2xl bg-white/[0.04] border border-white/10 text-xs text-[#B8AFC9] hover:text-white hover:bg-white/08 transition-all"
          >
            <Compass className="w-4 h-4 text-[#8B7CF6]" />
            <span>Onboarding Survey</span>
          </NavLink>

          {/* User Profile Mini */}
          <NavLink
            to="/profile"
            className="flex items-center gap-3 p-2 rounded-2xl hover:bg-white/[0.06] transition-colors group"
          >
            <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-[#6C5CE7] to-[#8B7CF6] text-white font-bold text-xs flex items-center justify-center shadow-md">
              {(user?.name?.charAt(0) || 'U').toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold text-white truncate group-hover:text-[#8B7CF6] transition-colors">
                {user?.name || 'User'}
              </div>
              <div className="text-[11px] text-[#B8AFC9] truncate">
                {user?.email || ''}
              </div>
            </div>
          </NavLink>
        </div>
      </div>
    </aside>
  );
};
