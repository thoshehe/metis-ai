import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { 
  Home, 
  Calendar, 
  Sparkles, 
  Target,
  Settings 
} from 'lucide-react';
import { cn } from '../../lib/utils';

export const BottomNav: React.FC = () => {
  const location = useLocation();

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
    <nav className="lg:hidden fixed bottom-5 inset-x-0 z-50 flex justify-center px-4 pointer-events-none">
      <motion.div 
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="pointer-events-auto bg-[#F7F4EB]/95 backdrop-blur-md text-[#321813] rounded-full p-1.5 shadow-md flex items-center justify-between gap-1 border border-[#D4CDBD] max-w-sm w-full"
      >
        {navItems.map((item) => {
          const isActive = item.activePattern.test(location.pathname);
          const Icon = item.icon;

          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={cn(
                'relative flex items-center justify-center w-11 h-11 rounded-full transition-all duration-150 select-none group',
                isActive 
                  ? 'text-[#F7F4EB]' 
                  : 'text-[#75685D] hover:text-[#321813] hover:bg-[#EFEBE0]'
              )}
            >
              {isActive && (
                <motion.div
                  layoutId="bottom-nav-active-bubble"
                  className="absolute inset-0 bg-[#82434A] border border-[#82434A] rounded-full z-0 shadow-xs"
                  transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                />
              )}
              <span className="relative z-10 flex items-center justify-center">
                <Icon className={cn('w-4 h-4 transition-transform group-hover:scale-105', isActive ? 'text-[#F7F4EB] stroke-[2.2]' : 'text-[#75685D]')} />
              </span>
            </NavLink>
          );
        })}
      </motion.div>
    </nav>
  );
};
