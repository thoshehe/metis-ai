import React from 'react';
import { Link } from 'react-router-dom';
import {
  MetisShell,
  Card,
  ProgressBar,
  Hatch,
  LoadingState,
  EmptyState,
  ErrorState,
} from '../../components/metis';
import { useGoalsData } from '../../data/goals';
import { usePageTitle } from '../../hooks/metis';
import { Triangle } from 'lucide-react';

export const GoalsPage: React.FC = () => {
  usePageTitle('Goals');

  const { status, data, error, retry } = useGoalsData();

  if (status === 'loading') {
    return (
      <MetisShell>
        <LoadingState label="Loading goals..." rows={3} />
      </MetisShell>
    );
  }

  if (status === 'empty') {
    return (
      <MetisShell>
        <EmptyState
          title="No goals yet"
          description="Your saved goals will appear here."
          actionLabel="+ New goal"
          onAction={() => {
            window.location.href = '/goals/new';
          }}
        />
      </MetisShell>
    );
  }

  if (status === 'error' || !data) {
    return (
      <MetisShell>
        <ErrorState
          title="Unable to load goals"
          message={error || 'Unable to retrieve your goals.'}
          onRetry={retry}
        />
      </MetisShell>
    );
  }

  const { header, goals } = data;

  return (
    <MetisShell>
      <div className="space-y-8 max-w-[1200px] mx-auto pb-16">
        {/* Header: Title, Subtitle, and + New goal button */}
        <header className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-[28px] leading-[36px] font-semibold text-metis-text tracking-tight">
              {header.title}
            </h1>
            <p className="text-[15px] leading-[24px] text-metis-text-secondary">
              {header.subtitle}
            </p>
          </div>

          <div className="shrink-0 pt-0.5">
            <Link
              to="/goals/new"
              className="h-10 px-4 bg-metis-black hover:bg-metis-text-secondary active:bg-metis-text text-metis-white rounded-lg text-sm font-medium inline-flex items-center justify-center transition-colors metis-focus-ring cursor-pointer"
            >
              + New goal
            </Link>
          </div>
        </header>

        {/* Goals List: Single column of cards */}
        <ul role="list" aria-label="Goals" className="flex flex-col gap-4">
          {goals.map((goal) => (
            <li key={goal.id}>
              <Card className="p-6 space-y-4">
                {/* Header row: Title + Due date */}
                <div className="flex items-start justify-between gap-4">
                  <h2 className="min-w-0 break-words text-base font-semibold text-metis-text tracking-tight">
                    {goal.title}
                  </h2>
                  <span className="text-xs text-metis-text-secondary whitespace-nowrap pt-0.5">
                    {goal.dueDisplay}
                  </span>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-metis-text-secondary">{goal.progressLabel ?? 'Progress'}</span>
                    {goal.progressPercent !== null && (
                      <span className="font-metis-mono tabular-nums font-medium text-metis-text">
                        {goal.progressPercent}%
                      </span>
                    )}
                  </div>
                  {goal.progressPercent !== null && (
                    <ProgressBar
                      value={goal.progressPercent}
                      max={100}
                      ariaLabel={`${goal.title} progress: ${goal.progressPercent}%`}
                    />
                  )}
                </div>

                {/* Verdict mark, verdict text, and reason line */}
                <div className="pt-1 flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2">
                    {goal.verdictMark === 'dot' && (
                      <span
                        className="w-2 h-2 rounded-full bg-metis-black inline-block shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    {goal.verdictMark === 'triangle' && (
                      <Triangle
                        className="w-3.5 h-3.5 text-metis-text stroke-[1.5] shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    {goal.verdictMark === 'hatch' && (
                      <Hatch
                        className="w-3.5 h-3.5 rounded-sm border border-metis-border inline-block shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    <span className="text-xs font-semibold text-metis-text">
                      {goal.verdictLabel}
                    </span>
                  </div>

                  <p className="text-xs text-metis-text-secondary">
                    {goal.reasonLine}
                  </p>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      </div>
    </MetisShell>
  );
};
