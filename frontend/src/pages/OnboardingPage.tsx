import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { RibbonBlob3D, RibbonTheme } from '../components/ui/RibbonBlob3D';
import { GlassButton } from '../components/ui/GlassButton';
import { TagChip, TagCategory } from '../components/ui/TagChip';
import { ShieldCheck } from 'lucide-react';
import { useToast } from '../components/ui/ToastContext';
import { api } from '../lib/api';
import { PrimaryStruggle } from '../types';

interface OnboardingStep {
  id: number;
  theme: RibbonTheme;
  categoryTag: string;
  tagCategory: TagCategory;
  headlinePrimary: string;
  headlineHighlight: string;
  subtext: string;
  question?: string;
  options?: { id: string; label: string; icon: string; desc: string }[];
}

export const OnboardingPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, string>>({
    1: 'morning',
    2: 'PROCRASTINATION',
    3: 'fitness',
    4: 'gpa',
  });

  const steps: OnboardingStep[] = [
    {
      id: 0,
      theme: 'brand',
      categoryTag: 'AI Productivity',
      tagCategory: 'study',
      headlinePrimary: 'Plan smarter & ',
      headlineHighlight: 'achieve your goals.',
      subtext:
        'An AI-native productivity and growth platform engineered with deterministic reasoning, peak focus curve alignment, and adaptive scheduling.',
    },
    {
      id: 1,
      theme: 'work',
      categoryTag: 'Career & Workload',
      tagCategory: 'work',
      headlinePrimary: 'Calibrate your ',
      headlineHighlight: 'peak focus zones.',
      subtext: 'Tell ZeitPlan when you do your most impactful work to auto-lock uninterrupted deep work blocks.',
      question: 'What is your primary work style?',
      options: [
        { id: 'morning', label: 'Morning Deep Focus', icon: '🌅', desc: '8:00 AM - 12:00 PM high cognitive power' },
        { id: 'afternoon', label: 'Afternoon Sprint', icon: '⚡', desc: '1:00 PM - 5:00 PM collaborative & agile' },
        { id: 'night', label: 'Night Owl Mode', icon: '🌙', desc: '8:00 PM - Midnight quiet uninterrupted flow' },
      ],
    },
    {
      id: 2,
      theme: 'work',
      categoryTag: 'Focus & Obstacles',
      tagCategory: 'work',
      headlinePrimary: 'Break through your ',
      headlineHighlight: 'planning friction.',
      subtext: 'Pinpoint your biggest execution obstacle so our adaptive algorithms can protect your momentum.',
      question: 'What is your primary planning challenge?',
      options: [
        { id: 'PROCRASTINATION', label: 'Procrastination', icon: '⏳', desc: 'Difficulty initiating tasks until deadline pressure peaks' },
        { id: 'INCONSISTENT_ENERGY', label: 'Inconsistent Energy', icon: '⚡', desc: 'Variable stamina and unpredictable energy crashes' },
        { id: 'DEADLINE_ANXIETY', label: 'Deadline Anxiety', icon: '😰', desc: 'Acute stress and freeze response near deadlines' },
        { id: 'EXECUTIVE_DYSFUNCTION', label: 'Executive Dysfunction', icon: '🧩', desc: 'Struggling to prioritize, decompose, or sequence work' },
        { id: 'OTHER', label: 'Other Friction', icon: '🎯', desc: 'Multifaceted challenges or unique workflow blockers' },
      ],
    },
    {
      id: 3,
      theme: 'goal',
      categoryTag: 'Growth & Habits',
      tagCategory: 'goal',
      headlinePrimary: 'Build consistency in ',
      headlineHighlight: 'every life domain.',
      subtext: 'Seamlessly balance academic deadlines, fitness routines, and personal growth targets without burnout.',
      question: 'Select your main habit target:',
      options: [
        { id: 'fitness', label: 'Daily Fitness & Health', icon: '🏃‍♂️', desc: '30-45 min workout + hydration' },
        { id: 'reading', label: 'Continuous Learning', icon: '📚', desc: 'Read 20 pages or paper daily' },
        { id: 'mindfulness', label: 'Mindfulness & Recovery', icon: '🧘‍♀️', desc: '15 min meditation & evening reflection' },
      ],
    },
    {
      id: 4,
      theme: 'social',
      categoryTag: 'Study & Network',
      tagCategory: 'social',
      headlinePrimary: 'Master courses & ',
      headlineHighlight: 'high-stakes exams.',
      subtext: 'AI auto-decomposes massive syllabi into bite-sized micro-tasks with deterministic priority curves.',
      question: 'What is your primary academic goal?',
      options: [
        { id: 'gpa', label: 'GPA Mastery (3.8+)', icon: '🎯', desc: 'Strategic exam prep & daily review' },
        { id: 'research', label: 'Capstone & Research', icon: '🔬', desc: 'Thesis writing & lab milestone tracking' },
        { id: 'skills', label: 'Career Skill Building', icon: '💻', desc: 'System design, portfolio & coding projects' },
      ],
    },
    {
      id: 5,
      theme: 'brand',
      categoryTag: 'Ready to Launch',
      tagCategory: 'study',
      headlinePrimary: 'Your intelligent space is ',
      headlineHighlight: 'ready.',
      subtext: 'ZeitPlan has calibrated your personalized focus curve, constraints, and Nivi AI.',
    },
  ];

  const totalSteps = steps.length;
  const currentStep = steps[currentStepIndex] || steps[0]!;
  // Progress percentage for ring
  const progressPercentage = Math.round(((currentStepIndex + 1) / totalSteps) * 100);

  const completeOnboarding = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);

    try {
      // Map work style answer to verified existing backend field EnergyPattern
      const workStyleAnswer = selectedAnswers[1];
      let energyPattern: 'MORNING_BIRD' | 'AFTERNOON_PEAK' | 'NIGHT_OWL' | undefined;
      if (workStyleAnswer === 'morning') energyPattern = 'MORNING_BIRD';
      else if (workStyleAnswer === 'afternoon') energyPattern = 'AFTERNOON_PEAK';
      else if (workStyleAnswer === 'night') energyPattern = 'NIGHT_OWL';

      // Map challenge answer to PrimaryStruggle enum
      const rawStruggle = selectedAnswers[2];
      const validStruggles: PrimaryStruggle[] = [
        'PROCRASTINATION',
        'INCONSISTENT_ENERGY',
        'DEADLINE_ANXIETY',
        'EXECUTIVE_DYSFUNCTION',
        'OTHER',
      ];
      const primaryStruggle: PrimaryStruggle = validStruggles.includes(rawStruggle as PrimaryStruggle)
        ? (rawStruggle as PrimaryStruggle)
        : 'PROCRASTINATION';

      const payload = {
        primaryStruggle,
        selectedAnswers,
        preferences: {
          primaryStruggle,
          ...(energyPattern ? { energyPattern } : {}),
        },
      };

      await api.post('/users/onboarding/complete', payload);

      // Invalidate relevant React Query caches to reflect updated user & preferences immediately
      await Promise.allSettled([
        queryClient.invalidateQueries({ queryKey: ['auth', 'me'] }),
        queryClient.invalidateQueries({ queryKey: ['users', 'preferences'] }),
      ]);

      showToast('Welcome to ZeitPlan! 🚀', 'success');
      navigate('/', { replace: true });
    } catch (err: any) {
      console.error('Failed to complete onboarding:', err);
      const errorMessage =
        err?.message ||
        'Failed to save your preferences. Please try again.';
      showToast(errorMessage, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleNext = () => {
    if (isSubmitting) return;
    if (currentStepIndex < totalSteps - 1) {
      setCurrentStepIndex((prev) => prev + 1);
    } else {
      completeOnboarding();
    }
  };

  const handleSelectOption = (optionId: string) => {
    if (isSubmitting) return;
    setSelectedAnswers((prev) => ({
      ...prev,
      [currentStepIndex]: optionId,
    }));
  };

  const getWorkStyleLabel = () => {
    const val = selectedAnswers[1];
    if (val === 'night') return 'Night Owl Mode';
    if (val === 'afternoon') return 'Afternoon Sprint';
    return 'Morning Deep Focus';
  };

  const getStruggleLabel = () => {
    const val = selectedAnswers[2];
    if (val === 'INCONSISTENT_ENERGY') return 'Inconsistent Energy';
    if (val === 'DEADLINE_ANXIETY') return 'Deadline Anxiety';
    if (val === 'EXECUTIVE_DYSFUNCTION') return 'Executive Dysfunction';
    if (val === 'OTHER') return 'Other Workflow Friction';
    return 'Procrastination';
  };

  return (
    <div className="min-h-screen bg-[#0F0A17] bg-[radial-gradient(ellipse_at_top,_#1C1330_0%,_#0F0A17_80%)] text-white relative overflow-hidden flex flex-col justify-between p-6 sm:p-10 select-none">
      {/* Background Soft Glow Accents */}
      <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] bg-[#6C5CE7]/15 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] bg-[#FFB648]/10 rounded-full blur-[140px] pointer-events-none" />

      {/* Top Header / Progress Indicator Bar */}
      <header className="relative z-20 flex items-center justify-between max-w-4xl mx-auto w-full">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-white/10 backdrop-blur-xl border border-white/15 flex items-center justify-center text-sm font-bold text-white">
            Z
          </div>
          <span className="font-bold text-base tracking-tight font-display text-white">ZeitPlan</span>
        </div>

        {/* Step dots & Skip */}
        <div className="flex items-center gap-4 shrink-0">
          <div className="flex items-center gap-1.5 shrink-0">
            {steps.map((s, idx) => (
              <button
                key={s.id}
                disabled={isSubmitting}
                onClick={() => setCurrentStepIndex(idx)}
                className={`h-1.5 rounded-full shrink-0 transition-all duration-300 ${
                  idx === currentStepIndex
                    ? 'w-6 bg-white'
                    : idx < currentStepIndex
                    ? 'w-2 bg-[#8B7CF6]'
                    : 'w-2 bg-white/20'
                } ${isSubmitting ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
                title={`Step ${idx + 1}`}
              />
            ))}
          </div>

          <button
            onClick={() => completeOnboarding()}
            disabled={isSubmitting}
            className="text-xs font-medium text-[#B8AFC9] hover:text-white transition-colors px-2 py-1 whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting ? 'Saving...' : 'Skip to App'}
          </button>
        </div>
      </header>

      {/* Main Center Area: Abstract Twisted 3D Ribbon filling top ~60% */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center max-w-2xl mx-auto w-full my-auto py-4">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentStep.id}
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -14, scale: 0.98 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="w-full flex flex-col items-center text-center"
          >
            {/* Top ~60% 3D Ribbon / Blob Vector Art */}
            <div className="w-full h-56 sm:h-72 md:h-80 relative flex items-center justify-center -mb-4 sm:-mb-2">
              <RibbonBlob3D theme={currentStep.theme} variant="hero" />
            </div>

            {/* Category Tag Chip */}
            <div className="mb-4">
              <TagChip
                category={currentStep.tagCategory}
                label={currentStep.categoryTag}
                size="md"
              />
            </div>

            {/* Main Headline: 32-40px bold, tight line-height, white */}
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-white max-w-xl leading-[1.15] mb-3">
              {currentStep.headlinePrimary}
              <span className="text-white font-extrabold underline decoration-[#8B7CF6]/40 decoration-wavy">
                {currentStep.headlineHighlight}
              </span>
            </h1>

            {/* Subtext: 14-16px medium, muted lavender-gray */}
            <p className="text-sm sm:text-base font-normal text-[#B8AFC9] max-w-lg leading-relaxed mb-6">
              {currentStep.subtext}
            </p>

            {/* Interactive Survey Options */}
            {currentStep.options && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 }}
                className={`w-full grid gap-3 mb-6 ${
                  currentStep.options.length > 3
                    ? 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3'
                    : 'grid-cols-1 sm:grid-cols-3'
                }`}
              >
                {currentStep.options.map((opt) => {
                  const isSelected = selectedAnswers[currentStepIndex] === opt.id;
                  return (
                    <div
                      key={opt.id}
                      onClick={() => handleSelectOption(opt.id)}
                      className={`p-3.5 rounded-2xl border backdrop-blur-xl text-left cursor-pointer transition-all duration-200 ${
                        isSelected
                          ? 'bg-white/15 border-white/40 shadow-lg shadow-[#8B7CF6]/20 ring-1 ring-white/50'
                          : 'bg-white/[0.04] border-white/10 hover:bg-white/[0.08] hover:border-white/20'
                      } ${isSubmitting ? 'pointer-events-none opacity-60' : ''}`}
                    >
                      <div className="text-xl mb-1.5">{opt.icon}</div>
                      <div className="font-semibold text-xs sm:text-sm text-white mb-0.5">{opt.label}</div>
                      <div className="text-[11px] text-[#B8AFC9] line-clamp-2">{opt.desc}</div>
                    </div>
                  );
                })}
              </motion.div>
            )}

            {/* Step 5: AI Launch summary */}
            {currentStep.id === 5 && (
              <div className="flex flex-col items-center gap-4 max-w-md w-full mb-6">
                <div className="flex items-center gap-3 p-4 rounded-2xl bg-white/[0.06] border border-white/15 backdrop-blur-xl w-full">
                  <ShieldCheck className="w-6 h-6 text-[#7FF0D0] shrink-0" />
                  <div className="text-left text-xs text-[#B8AFC9]">
                    <span className="font-bold text-white block">Constraint Engine Calibrated</span>
                    Focus: <span className="text-white font-medium">{getWorkStyleLabel()}</span> • Obstacle: <span className="text-white font-medium">{getStruggleLabel()}</span>
                  </div>
                </div>

                <GlassButton
                  variant="accent"
                  size="lg"
                  loading={isSubmitting}
                  disabled={isSubmitting}
                  onClick={completeOnboarding}
                  className="w-full py-3 text-sm sm:text-base font-bold shadow-lg shadow-[#6C5CE7]/30"
                >
                  {isSubmitting ? 'Calibrating Workspace...' : 'Launch ZeitPlan 🚀'}
                </GlassButton>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Bottom Area: Circular White Arrow CTA (→) wrapped in thin partial-ring progress indicator on bottom-left */}
      <footer className="relative z-20 max-w-4xl mx-auto w-full flex items-center justify-between pt-4 gap-4 flex-wrap">
        {/* Bottom-left: Circular white arrow CTA wrapped in progress indicator */}
        <div className="flex items-center gap-4 min-w-0">
          <GlassButton
            variant="progress-cta"
            progress={progressPercentage}
            onClick={handleNext}
            loading={isSubmitting}
            disabled={isSubmitting}
            title={currentStepIndex === totalSteps - 1 ? 'Launch ZeitPlan' : 'Next Step'}
          />

          <div className="text-left min-w-0">
            <span className="text-xs font-semibold text-white block truncate">
              {currentStepIndex === totalSteps - 1 ? 'Finish setup' : `Step ${currentStepIndex + 1} of ${totalSteps}`}
            </span>
            <span className="text-[11px] text-[#B8AFC9] truncate block">
              {isSubmitting
                ? 'Calibrating workspace...'
                : currentStepIndex === totalSteps - 1
                ? 'Launch your dashboard'
                : 'Click to continue survey'}
            </span>
          </div>
        </div>

        {/* Bottom Right Back */}
        {currentStepIndex > 0 && (
          <button
            onClick={() => setCurrentStepIndex((prev) => Math.max(0, prev - 1))}
            disabled={isSubmitting}
            className="text-xs font-semibold text-[#B8AFC9] hover:text-white px-4 py-2 rounded-full border border-white/10 bg-white/5 backdrop-blur-md transition-all whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Back
          </button>
        )}
      </footer>
    </div>
  );
};
