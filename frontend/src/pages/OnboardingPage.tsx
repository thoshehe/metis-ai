import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ShieldCheck, Check } from 'lucide-react';
import { useToast } from '../components/ui/ToastContext';
import { api } from '../lib/api';
import { PrimaryStruggle } from '../types';
import { Button } from '../components/metis/ui/Button';
import { Chip } from '../components/metis/ui/Chip';
import { usePageTitle } from '../hooks/metis';
import { cn } from '../lib/utils';

interface OnboardingOption {
  id: string;
  label: string;
  desc: string;
}

interface OnboardingStep {
  id: number;
  categoryTag: string;
  headline: string;
  subtext: string;
  question?: string;
  options?: OnboardingOption[];
}

export const OnboardingPage: React.FC = () => {
  usePageTitle('Onboarding');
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
      categoryTag: 'System Overview',
      headline: 'Plan smarter & achieve your goals',
      subtext:
        'A calibrated productivity system engineered with deterministic reasoning, peak focus alignment, and adaptive scheduling.',
    },
    {
      id: 1,
      categoryTag: 'Peak Focus Zones',
      headline: 'When is your focus sharpest?',
      subtext:
        'Tell Metis when you do your most impactful work to reserve uninterrupted deep work blocks.',
      question: 'What is your primary work style?',
      options: [
        {
          id: 'morning',
          label: 'Morning Deep Focus',
          desc: '8:00 AM – 12:00 PM high cognitive power',
        },
        {
          id: 'afternoon',
          label: 'Afternoon Sprint',
          desc: '1:00 PM – 5:00 PM collaborative & agile',
        },
        {
          id: 'night',
          label: 'Night Owl Mode',
          desc: '8:00 PM – Midnight quiet uninterrupted flow',
        },
      ],
    },
    {
      id: 2,
      categoryTag: 'Execution Obstacles',
      headline: 'What is your primary planning challenge?',
      subtext:
        'Pinpoint your biggest execution obstacle so Metis can protect your focus and momentum.',
      question: 'What is your primary planning challenge?',
      options: [
        {
          id: 'PROCRASTINATION',
          label: 'Procrastination',
          desc: 'Difficulty initiating tasks until deadline pressure peaks',
        },
        {
          id: 'INCONSISTENT_ENERGY',
          label: 'Inconsistent Energy',
          desc: 'Variable stamina and unpredictable energy crashes',
        },
        {
          id: 'DEADLINE_ANXIETY',
          label: 'Deadline Anxiety',
          desc: 'Acute stress and freeze response near deadlines',
        },
        {
          id: 'EXECUTIVE_DYSFUNCTION',
          label: 'Executive Dysfunction',
          desc: 'Struggling to prioritize, decompose, or sequence work',
        },
        {
          id: 'OTHER',
          label: 'Other Friction',
          desc: 'Multifaceted challenges or unique workflow blockers',
        },
      ],
    },
    {
      id: 3,
      categoryTag: 'Focus Routines',
      headline: 'Build consistency in every domain',
      subtext:
        'Seamlessly balance critical deadlines, core routines, and personal growth targets without burnout.',
      question: 'Select your main habit target:',
      options: [
        {
          id: 'fitness',
          label: 'Daily Fitness & Health',
          desc: '30-45 min workout + hydration',
        },
        {
          id: 'reading',
          label: 'Continuous Learning',
          desc: 'Read 20 pages or paper daily',
        },
        {
          id: 'mindfulness',
          label: 'Mindfulness & Recovery',
          desc: '15 min meditation & evening reflection',
        },
      ],
    },
    {
      id: 4,
      categoryTag: 'Core Objectives',
      headline: 'Deliver key projects & high-stakes milestones',
      subtext:
        'Metis decomposes complex initiatives into focused tasks with deterministic priority curves.',
      question: 'What is your primary deliverable focus?',
      options: [
        {
          id: 'gpa',
          label: 'Core Project Delivery',
          desc: 'Strategic milestone execution & daily focus',
        },
        {
          id: 'research',
          label: 'Technical & Deep Work',
          desc: 'Architecture design & complex problem solving',
        },
        {
          id: 'skills',
          label: 'Capability Growth',
          desc: 'Systems design, tooling & high-impact projects',
        },
      ],
    },
    {
      id: 5,
      categoryTag: 'Workspace Calibrated',
      headline: 'Your intelligent space is ready',
      subtext:
        'Metis has calibrated your focus runway, working constraints, and workload engine.',
    },
  ];

  const totalSteps = steps.length;
  const currentStep = steps[currentStepIndex] || steps[0]!;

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

  const getDeliverableLabel = () => {
    const val = selectedAnswers[4];
    if (val === 'research') return 'Technical & Deep Work';
    if (val === 'skills') return 'Capability Growth';
    return 'Core Project Delivery';
  };

  const [timezone, setTimezone] = useState(() => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
  const completeOnboarding = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);

    try {
      const workStyleAnswer = selectedAnswers[1];
      let energyPattern: 'MORNING_BIRD' | 'AFTERNOON_PEAK' | 'NIGHT_OWL' | undefined;
      if (workStyleAnswer === 'morning') energyPattern = 'MORNING_BIRD';
      else if (workStyleAnswer === 'afternoon') energyPattern = 'AFTERNOON_PEAK';
      else if (workStyleAnswer === 'night') energyPattern = 'NIGHT_OWL';

      const rawStruggle = selectedAnswers[2];
      const validStruggles: PrimaryStruggle[] = [
        'PROCRASTINATION',
        'INCONSISTENT_ENERGY',
        'DEADLINE_ANXIETY',
        'EXECUTIVE_DYSFUNCTION',
        'OTHER',
      ];
      const primaryStruggle: PrimaryStruggle = validStruggles.includes(
        rawStruggle as PrimaryStruggle
      )
        ? (rawStruggle as PrimaryStruggle)
        : 'PROCRASTINATION';

      const payload = {
        timezone,
        primaryStruggle,
        selectedAnswers,
        preferences: {
          primaryStruggle,
          ...(energyPattern ? { energyPattern } : {}),
        },
      };

      await api.post('/users/onboarding/complete', payload);

      await Promise.allSettled([
        queryClient.invalidateQueries({ queryKey: ['auth', 'me'] }),
        queryClient.invalidateQueries({ queryKey: ['users', 'preferences'] }),
      ]);

      showToast('Welcome to Metis', 'success');

      // TODO: Flip to "/" after real data is wired (Phase 12)
      navigate('/', { replace: true });
    } catch (err: unknown) {
      console.error('Failed to complete onboarding:', err);
      const errorMessage =
        err instanceof Error
          ? err.message
          : 'Failed to save your preferences. Please try again.';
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

  const handleBack = () => {
    if (isSubmitting || currentStepIndex === 0) return;
    setCurrentStepIndex((prev) => Math.max(0, prev - 1));
  };

  return (
    <main className="min-h-screen bg-metis-page flex flex-col items-center justify-center p-6 text-metis-text font-metis-sans">
      <div className="w-full max-w-[560px] flex flex-col gap-6">
        {/* Top bar with Wordmark, Step counter, and Skip button */}
        <div className="flex items-center justify-between select-none">
          <div className="flex items-center gap-2">
            <span className="text-[17px] font-semibold text-metis-text tracking-tight font-metis-sans">
              Metis •
            </span>
            <span className="text-xs font-medium text-metis-text-secondary bg-metis-surface-subtle border border-metis-border px-1.5 py-0.5 rounded-md font-metis-mono tabular-nums">
              Step {currentStepIndex + 1} of {totalSteps}
            </span>
          </div>

          <label className="text-xs">Timezone
            <select className="ml-2 max-w-48 rounded-lg border px-2 py-1" value={timezone} onChange={event => setTimezone(event.target.value)}>
              {Array.from(new Set([timezone, 'UTC', ...((Intl as typeof Intl & { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf?.('timeZone') || [])])).map(zone => <option key={zone}>{zone}</option>)}
            </select>
          </label>
          <button
            type="button"
            onClick={completeOnboarding}
            disabled={isSubmitting}
            className="text-xs font-medium text-metis-text-secondary hover:text-metis-text underline underline-offset-4 cursor-pointer transition-colors metis-focus-ring rounded-sm disabled:opacity-50"
          >
            {isSubmitting ? 'Saving...' : 'Skip to app'}
          </button>
        </div>

        {/* Thin Segmented Progress Bar */}
        <div
          className="flex items-center gap-1.5 w-full"
          role="progressbar"
          aria-valuenow={currentStepIndex + 1}
          aria-valuemin={1}
          aria-valuemax={totalSteps}
          aria-label={`Step ${currentStepIndex + 1} of ${totalSteps}`}
        >
          {Array.from({ length: totalSteps }).map((_, idx) => (
            <div
              key={idx}
              className={cn(
                'h-1 flex-1 rounded-full transition-colors duration-200',
                idx <= currentStepIndex ? 'bg-metis-black' : 'bg-metis-timeline'
              )}
            />
          ))}
        </div>

        {/* Centered Main Card */}
        <div className="bg-metis-white border border-metis-border rounded-xl p-8 space-y-6 shadow-none">
          {/* Step Category Tag & Header */}
          <div className="space-y-3">
            <Chip variant="subtle">
              {currentStep.categoryTag}
            </Chip>

            <div className="space-y-1">
              <h1 className="text-[28px] leading-[36px] font-semibold text-metis-text tracking-tight font-metis-sans">
                {currentStep.headline}
              </h1>
              <p className="text-sm text-metis-text-secondary font-metis-sans leading-relaxed">
                {currentStep.subtext}
              </p>
            </div>
          </div>

          {/* Step 0: Overview Feature Highlights */}
          {currentStep.id === 0 && (
            <div className="space-y-3 pt-2">
              <div className="p-3.5 rounded-lg border border-metis-border bg-metis-surface-subtle text-left">
                <span className="text-xs font-semibold text-metis-text block mb-0.5">
                  1. Deterministic capacity forecasting
                </span>
                <span className="text-xs text-metis-text-secondary leading-relaxed">
                  Calculates real available focus hours minus meetings, breaks, and buffers.
                </span>
              </div>
              <div className="p-3.5 rounded-lg border border-metis-border bg-metis-surface-subtle text-left">
                <span className="text-xs font-semibold text-metis-text block mb-0.5">
                  2. Peak energy alignment
                </span>
                <span className="text-xs text-metis-text-secondary leading-relaxed">
                  Schedules demanding work during your highest-focus hours.
                </span>
              </div>
              <div className="p-3.5 rounded-lg border border-metis-border bg-metis-surface-subtle text-left">
                <span className="text-xs font-semibold text-metis-text block mb-0.5">
                  3. Calibrated task estimates
                </span>
                <span className="text-xs text-metis-text-secondary leading-relaxed">
                  Adjusts estimates based on your verified completion history.
                </span>
              </div>
            </div>
          )}

          {/* Survey Options for Steps 1-4 */}
          {currentStep.options && (
            <div
              className="space-y-2.5 pt-2"
              role="radiogroup"
              aria-label={currentStep.question || currentStep.headline}
            >
              {currentStep.options.map((opt) => {
                const isSelected = selectedAnswers[currentStepIndex] === opt.id;
                return (
                  <div
                    key={opt.id}
                    role="radio"
                    aria-checked={isSelected}
                    tabIndex={0}
                    onClick={() => handleSelectOption(opt.id)}
                    onKeyDown={(e) => {
                      if (e.key === ' ' || e.key === 'Enter') {
                        e.preventDefault();
                        handleSelectOption(opt.id);
                      }
                    }}
                    className={cn(
                      'p-4 rounded-lg border text-left cursor-pointer transition-all duration-150 metis-focus-ring flex items-start justify-between gap-3',
                      isSelected
                        ? 'border-2 border-metis-black bg-metis-surface-subtle'
                        : 'border border-metis-border bg-metis-white hover:bg-metis-surface-subtle',
                      isSubmitting && 'pointer-events-none opacity-60'
                    )}
                  >
                    <div className="space-y-0.5 min-w-0">
                      <span className="font-semibold text-xs text-metis-text block">
                        {opt.label}
                      </span>
                      <span className="text-xs text-metis-text-secondary leading-relaxed block">
                        {opt.desc}
                      </span>
                    </div>

                    <div
                      className={cn(
                        'w-4 h-4 rounded-full border flex items-center justify-center shrink-0 mt-0.5 transition-colors',
                        isSelected
                          ? 'border-metis-black bg-metis-black text-metis-white'
                          : 'border-metis-control-border bg-transparent'
                      )}
                    >
                      {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Step 5: Summary Card */}
          {currentStep.id === 5 && (
            <div className="space-y-4 pt-2">
              <div className="p-4 rounded-lg border border-metis-border bg-metis-surface-subtle text-left space-y-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-metis-text shrink-0" />
                  <span className="text-xs font-semibold text-metis-text">
                    Calibrated Focus Configuration
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1 border-t border-metis-border">
                  <div>
                    <span className="text-metis-text-secondary block">Peak Focus:</span>
                    <span className="font-medium text-metis-text font-metis-mono">
                      {getWorkStyleLabel()}
                    </span>
                  </div>
                  <div>
                    <span className="text-metis-text-secondary block">Primary Challenge:</span>
                    <span className="font-medium text-metis-text">
                      {getStruggleLabel()}
                    </span>
                  </div>
                  <div>
                    <span className="text-metis-text-secondary block">Primary Focus:</span>
                    <span className="font-medium text-metis-text">
                      {getDeliverableLabel()}
                    </span>
                  </div>
                  <div>
                    <span className="text-metis-text-secondary block">Engine:</span>
                    <span className="font-medium text-metis-text font-metis-mono">
                      Workload &amp; Buffer Ready
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Actions Footer */}
          <div className="flex items-center justify-between gap-3 pt-4 border-t border-metis-border">
            {currentStepIndex > 0 ? (
              <Button
                type="button"
                variant="secondary"
                onClick={handleBack}
                disabled={isSubmitting}
              >
                Back
              </Button>
            ) : (
              <div />
            )}

            <Button
              type="button"
              variant="primary"
              onClick={handleNext}
              isLoading={isSubmitting}
              disabled={isSubmitting}
            >
              {isSubmitting
                ? 'Calibrating...'
                : currentStepIndex === totalSteps - 1
                ? 'Launch Metis'
                : 'Continue'}
            </Button>
          </div>
        </div>
      </div>
    </main>
  );
};
