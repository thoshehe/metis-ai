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
      navigate('/legacy/home', { replace: true });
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
    <div className="min-h-screen bg-[var(--bg-base)] text-[var(--text-primary)] relative overflow-hidden flex flex-col justify-between p-6 sm:p-10 select-none">
      {/* Top Header / Progress Indicator Bar */}
      <header className="relative z-20 flex items-center justify-between max-w-4xl mx-auto w-full">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[var(--accent)] flex items-center justify-center text-xs font-bold text-[var(--accent-text)]">
            Z
          </div>
          <span className="font-bold text-sm sm:text-base tracking-tight font-display text-[var(--text-primary)]">ZeitPlan</span>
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
                    ? 'w-6 bg-[var(--accent)]'
                    : idx < currentStepIndex
                    ? 'w-2 bg-[var(--accent)]/40'
                    : 'w-2 bg-[var(--border)]'
                } ${isSubmitting ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
                title={`Step ${idx + 1}`}
              />
            ))}
          </div>

          <button
            onClick={() => completeOnboarding()}
            disabled={isSubmitting}
            className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors px-2 py-1 whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {isSubmitting ? 'Saving...' : 'Skip to App'}
          </button>
        </div>
      </header>

      {/* Main Center Area */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center max-w-2xl mx-auto w-full my-auto py-4">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentStep.id}
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.98 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="w-full flex flex-col items-center text-center"
          >
            {/* Top Illustration Area */}
            <div className="w-full h-44 sm:h-56 relative flex items-center justify-center mb-2">
              <RibbonBlob3D theme={currentStep.theme} variant="hero" />
            </div>

            {/* Category Tag Chip */}
            <div className="mb-3">
              <TagChip
                category={currentStep.tagCategory}
                label={currentStep.categoryTag}
                size="md"
              />
            </div>

            {/* Main Headline */}
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-[var(--text-primary)] max-w-xl leading-tight mb-2">
              {currentStep.headlinePrimary}
              <span className="text-[var(--text-primary)] font-bold underline decoration-[var(--accent)]/40 decoration-wavy">
                {currentStep.headlineHighlight}
              </span>
            </h1>

            {/* Subtext */}
            <p className="text-xs sm:text-sm font-normal text-[var(--text-secondary)] max-w-lg leading-relaxed mb-6">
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
                      className={`p-3.5 rounded-xl border text-left cursor-pointer transition-all duration-200 shadow-xs ${
                        isSelected
                          ? 'bg-[var(--surface-elevated)] border-2 border-[var(--accent)] ring-1 ring-[var(--accent)]/20'
                          : 'bg-[var(--surface-card)] border-[var(--border)] hover:bg-[var(--surface-elevated)] hover:border-[var(--border-strong)]'
                      } ${isSubmitting ? 'pointer-events-none opacity-60' : ''}`}
                    >
                      <div className="text-lg mb-1">{opt.icon}</div>
                      <div className="font-semibold text-xs sm:text-sm text-[var(--text-primary)] mb-0.5">{opt.label}</div>
                      <div className="text-[11px] text-[var(--text-secondary)] line-clamp-2">{opt.desc}</div>
                    </div>
                  );
                })}
              </motion.div>
            )}

            {/* Step 5: AI Launch summary */}
            {currentStep.id === 5 && (
              <div className="flex flex-col items-center gap-4 max-w-md w-full mb-6">
                <div className="flex items-center gap-3 p-4 rounded-xl bg-[var(--surface-card)] border border-[var(--border)] w-full text-left shadow-xs">
                  <ShieldCheck className="w-5 h-5 text-[var(--accent)] shrink-0" />
                  <div className="text-xs text-[var(--text-secondary)]">
                    <span className="font-semibold text-[var(--text-primary)] block">Constraint Engine Calibrated</span>
                    Focus: <span className="text-[var(--text-primary)] font-medium">{getWorkStyleLabel()}</span> • Obstacle: <span className="text-[var(--text-primary)] font-medium">{getStruggleLabel()}</span>
                  </div>
                </div>

                <GlassButton
                  variant="primary"
                  size="lg"
                  loading={isSubmitting}
                  disabled={isSubmitting}
                  onClick={completeOnboarding}
                  className="w-full py-3 text-sm font-semibold shadow-xs"
                >
                  {isSubmitting ? 'Calibrating Workspace...' : 'Launch ZeitPlan 🚀'}
                </GlassButton>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Bottom Area: Progress CTA */}
      <footer className="relative z-20 max-w-4xl mx-auto w-full flex items-center justify-between pt-4 gap-4 flex-wrap">
        <div className="flex items-center gap-3.5 min-w-0">
          <GlassButton
            variant="progress-cta"
            progress={progressPercentage}
            onClick={handleNext}
            loading={isSubmitting}
            disabled={isSubmitting}
            title={currentStepIndex === totalSteps - 1 ? 'Launch ZeitPlan' : 'Next Step'}
          />

          <div className="text-left min-w-0">
            <span className="text-xs font-semibold text-[var(--text-primary)] block truncate">
              {currentStepIndex === totalSteps - 1 ? 'Finish setup' : `Step ${currentStepIndex + 1} of ${totalSteps}`}
            </span>
            <span className="text-[11px] text-[var(--text-secondary)] truncate block">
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
            className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-card)] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            Back
          </button>
        )}
      </footer>
    </div>
  );
};
