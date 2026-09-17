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
    <nav className="fixed bottom-6 inset-x-0 z-50 flex justify-center px-4 pointer-events-none">
      <motion.div 
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className="pointer-events-auto bg-[#1C1330]/80 backdrop-blur-2xl text-white rounded-full p-2 shadow-2xl shadow-black/60 flex items-center justify-between gap-1.5 sm:gap-3 border border-white/15 max-w-md w-full"
      >
        {navItems.map((item) => {
          const isActive = item.activePattern.test(location.pathname);
          const Icon = item.icon;

          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={cn(
                'relative flex items-center justify-center w-11 h-11 rounded-full transition-all duration-200 select-none group',
                isActive 
                  ? 'text-[#0F0A17]' 
                  : 'text-[#B8AFC9] hover:text-white hover:bg-white/10'
              )}
            >
              {isActive && (
                <motion.div
                  layoutId="bottom-nav-active-bubble"
                  className="absolute inset-0 bg-white rounded-full shadow-lg shadow-white/20 z-0"
                  transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                />
              )}
              <span className="relative z-10 flex items-center justify-center">
                <Icon className={cn('w-5 h-5 transition-transform group-hover:scale-110', isActive ? 'text-[#0F0A17] stroke-[2.5]' : 'text-[#B8AFC9]')} />
              </span>
            </NavLink>
          );
        })}
      </motion.div>
    </nav>
  );
};
