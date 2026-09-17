import React, { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Sidebar } from './Sidebar';
import { BottomNav } from '../ui/BottomNav';
import { CreateTaskModal } from '../modals/CreateTaskModal';
import { CreateGoalModal } from '../modals/CreateGoalModal';
import { GoalDecompositionModal } from '../modals/GoalDecompositionModal';
import { cn } from '../../lib/utils';

export interface AppLayoutProps {
  children: React.ReactNode;
  showNav?: boolean;
  className?: string;
  onQuickAddTrigger?: (type: 'task' | 'goal') => void;
}

export const AppLayout: React.FC<AppLayoutProps> = ({
  children,
  showNav = true,
  className,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [isGoalModalOpen, setIsGoalModalOpen] = useState(false);
  const [aiDecomposeGoalTitle, setAiDecomposeGoalTitle] = useState<string | null>(null);

  const handleQuickAdd = (type: 'task' | 'goal') => {
    if (type === 'task') setIsTaskModalOpen(true);
    if (type === 'goal') setIsGoalModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#0F0A17] bg-[radial-gradient(ellipse_at_top,_#1C1330_0%,_#0F0A17_75%)] text-white flex relative transition-colors duration-200">
      {/* Background Subtle Ambient Glow */}
      <div className="fixed top-0 left-1/4 w-[600px] h-[350px] bg-[#6C5CE7]/10 rounded-full blur-[140px] pointer-events-none" />
      <div className="fixed bottom-0 right-1/4 w-[500px] h-[350px] bg-[#FFB648]/05 rounded-full blur-[140px] pointer-events-none" />

      {/* Desktop Persistent Sidebar */}
      {showNav && <Sidebar onQuickAdd={handleQuickAdd} />}

      {/* Main Content Area */}
      <div className={cn("flex-1 flex flex-col min-w-0 min-h-screen relative z-10", showNav ? "lg:pl-64 xl:pl-72" : "")}>
        <motion.main
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -8 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className={cn(
            'flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-2 sm:pt-4',
            showNav ? 'pb-28 lg:pb-12' : 'pb-8',
            className
          )}
        >
          {children}
        </motion.main>
      </div>

      {/* Mobile & Floating Capsule Bottom Navigation Bar */}
      {showNav && <BottomNav />}

      {/* Global Modals */}
      <CreateTaskModal
        isOpen={isTaskModalOpen}
        onClose={() => setIsTaskModalOpen(false)}
      />

      <CreateGoalModal
        isOpen={isGoalModalOpen}
        onClose={() => setIsGoalModalOpen(false)}
        onOpenAIBreakdown={(title) => {
          setAiDecomposeGoalTitle(title);
        }}
      />

      {aiDecomposeGoalTitle && (
        <GoalDecompositionModal
          isOpen={!!aiDecomposeGoalTitle}
          onClose={() => setAiDecomposeGoalTitle(null)}
          initialPrompt={aiDecomposeGoalTitle}
        />
      )}
    </div>
  );
};
