import React from 'react';
import { MetisShell } from '../../components/metis/layout/MetisShell';
import { Card } from '../../components/metis/ui/Card';
import { Switch } from '../../components/metis/ui/Switch';
import { LoadingState } from '../../components/metis/ui/LoadingState';
import { EmptyState } from '../../components/metis/ui/EmptyState';
import { ErrorState } from '../../components/metis/ui/ErrorState';
import { useLearnedData } from '../../data/learned';
import { usePageTitle } from '../../hooks/metis';

export const LearnedPage: React.FC = () => {
  usePageTitle('What Metis learned');
  const { status, data, toggleSignal, error } = useLearnedData();

  return (
    <MetisShell>
      <div className="max-w-[1200px] mx-auto space-y-6">
        <div>
          <h1 className="text-[28px] leading-[36px] font-semibold text-metis-text font-metis-sans tracking-[-0.01em]">
            What Metis learned
          </h1>
          <p className="text-sm text-metis-text-secondary mt-1 font-metis-sans">
            Metis uses these when it suggests time slots. Turn off anything that's wrong.
          </p>
        </div>

        {status === 'loading' && (
          <LoadingState label="Loading what Metis learned..." rows={4} />
        )}

        {status === 'empty' && (
          <EmptyState
            title="Nothing learned yet"
            description="Complete a few tasks and Metis will start learning."
          />
        )}

        {status === 'error' && (
          <ErrorState
            title="Failed to load learned signals"
            message={error || 'An unexpected error occurred while loading learned patterns.'}
            onRetry={() => window.location.reload()}
          />
        )}

        {status === 'success' && data && (
          <div>
            <Card className="divide-y divide-metis-border overflow-hidden p-0">
              <ul role="list" aria-label="Learned signals" className="divide-y divide-metis-border">
                {data.signals.map((signal) => {
                  const sentenceId = `signal-sentence-${signal.id}`;
                  const evidenceId = `signal-evidence-${signal.id}`;

                  if (signal.isDashed) {
                    return (
                      <li key={signal.id} className="p-3">
                        <div className="flex items-center justify-between p-4 rounded-xl border border-dashed border-metis-border bg-metis-page/50 gap-4">
                          <div className="flex flex-col gap-0.5">
                            <span
                              id={sentenceId}
                              className="text-sm font-medium text-metis-text font-metis-sans"
                            >
                              {signal.sentence}
                            </span>
                            <span
                              id={evidenceId}
                              className="text-xs text-metis-text-secondary font-metis-sans"
                            >
                              {signal.evidence}
                            </span>
                          </div>

                          <Switch
                            id={`switch-${signal.id}`}
                            checked={signal.checked}
                            disabled={true}
                            aria-disabled="true"
                            aria-label={signal.sentence}
                            aria-describedby={evidenceId}
                            onChange={() => toggleSignal(signal.id)}
                            showStateText={true}
                            stateTextOff="Off"
                          />
                        </div>
                      </li>
                    );
                  }

                  return (
                    <li
                      key={signal.id}
                      className="flex items-center justify-between p-6 gap-4"
                    >
                      <div className="flex flex-col gap-0.5">
                        <span
                          id={sentenceId}
                          className="text-sm font-medium text-metis-text font-metis-sans"
                        >
                          {signal.sentence}
                        </span>
                        <span
                          id={evidenceId}
                          className="text-xs text-metis-text-secondary font-metis-sans"
                        >
                          {signal.evidence}
                        </span>
                      </div>

                      <Switch
                        id={`switch-${signal.id}`}
                        checked={signal.checked}
                        disabled={signal.disabled}
                        aria-label={signal.sentence}
                        aria-describedby={evidenceId}
                        onChange={() => toggleSignal(signal.id)}
                        showStateText={true}
                      />
                    </li>
                  );
                })}
              </ul>
            </Card>

            <p className="text-xs text-metis-text-secondary mt-4 font-metis-sans">
              {data.footnote}
            </p>
          </div>
        )}
      </div>
    </MetisShell>
  );
};
