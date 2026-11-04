import React from 'react';
import { Link } from 'react-router-dom';
import {
  MetisShell,
  Card,
  CardContent,
  InvertedCard,
  InvertedCardHeader,
  InvertedCardTitle,
  InvertedCardDescription,
  InvertedCardFooter,
  Chip,
  Hatch,
  LoadingState,
  EmptyState,
  ErrorState,
} from '../../components/metis';
import { useStatsData } from '../../data/stats';
import { usePageTitle } from '../../hooks/metis';

export const StatsPage: React.FC = () => {
  usePageTitle('Stats');

  const { status, data, error } = useStatsData();

  if (status === 'loading') {
    return (
      <MetisShell>
        <LoadingState label="Loading performance statistics..." rows={5} />
      </MetisShell>
    );
  }

  if (status === 'empty') {
    return (
      <MetisShell>
        <EmptyState
          title="No statistics recorded yet"
          description="Complete planned focus sessions to generate productivity analytics."
          actionLabel="+ New task"
          onAction={() => {
            window.location.href = '/new-task';
          }}
        />
      </MetisShell>
    );
  }

  if (status === 'error' || !data) {
    return (
      <MetisShell>
        <ErrorState
          title="Unable to load stats"
          message={error || 'Failed to synchronize analytics metrics from calibration engine.'}
          onRetry={() => window.location.reload()}
        />
      </MetisShell>
    );
  }

  const { header, invertedCard, statCards, thisWeek, whenYouFinish } = data;

  return (
    <MetisShell>
      <div className="space-y-6 max-w-[1200px] mx-auto pb-16 font-metis-sans">
        {/* Page Title & Subtitle */}
        <header className="space-y-1">
          <h1 className="text-[28px] leading-[36px] font-semibold text-metis-text tracking-tight">
            {header.title}
          </h1>
          <p className="text-[15px] leading-[24px] text-metis-text-secondary">
            {header.subtitle}
          </p>
        </header>

        {/* ========================================================
            BLOCK 1: Exactly ONE InvertedCard (Estimation Accuracy)
            ======================================================== */}
        <InvertedCard>
          <InvertedCardHeader>
            <p className="text-xs font-semibold uppercase tracking-wider text-metis-text-inverse-secondary">
              ESTIMATION ACCURACY
            </p>
            <InvertedCardTitle className="text-xl sm:text-2xl font-semibold tracking-tight text-metis-white">
              {invertedCard.headline}
            </InvertedCardTitle>
            <InvertedCardDescription className="text-metis-text-inverse-secondary text-sm">
              {invertedCard.evidenceText}
            </InvertedCardDescription>
          </InvertedCardHeader>
          <InvertedCardFooter className="pt-2">
            <Link
              to={invertedCard.linkHref}
              className="inline-flex items-center text-sm font-medium text-metis-white hover:underline metis-focus-ring-inverted rounded-md py-0.5 px-1 -ml-1 transition-colors"
            >
              {invertedCard.linkText}
            </Link>
          </InvertedCardFooter>
        </InvertedCard>

        {/* ========================================================
            BLOCK 2: Three Equal Stat Cards with One-Line Definitions
            ======================================================== */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {statCards.map((card) => (
            <Card key={card.id}>
              <CardContent className="p-6 space-y-4 flex flex-col justify-between h-full">
                <div className="space-y-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-metis-text-secondary">
                    {card.title}
                  </span>
                  <div className="space-y-1">
                    <p className="text-[32px] sm:text-[36px] leading-[40px] sm:leading-[44px] font-medium font-metis-mono tabular-nums text-metis-text tracking-tight">
                      {card.valueDisplay}
                    </p>
                    <p className="text-xs text-metis-text-secondary font-metis-sans">
                      {card.metaDisplay}
                    </p>
                  </div>
                </div>

                <p className="text-xs text-metis-text-secondary pt-3 border-t border-metis-border">
                  {card.definition}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* ========================================================
            BLOCK 3: Card "This week" (Oct 21–27) - Seven Day Rows
            ======================================================== */}
        <Card>
          <CardContent className="p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-metis-border pb-4">
              <div>
                <h2 className="text-[20px] leading-[28px] font-semibold text-metis-text tracking-tight">
                  {thisWeek.title}
                </h2>
                <p className="text-xs text-metis-text-secondary">
                  Standard baseline: 6h 00m daily target
                </p>
              </div>

              <div className="flex items-center gap-4 text-xs font-metis-mono tabular-nums">
                <span className="font-semibold text-metis-text">
                  Week total: {thisWeek.totalLoggedDisplay}
                </span>
              </div>
            </div>

            {/* Legend */}
            <div className="flex items-center gap-6 text-xs text-metis-text-secondary flex-wrap">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-metis-black" />
                <span>Logged focus</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm metis-hatch border border-metis-border" />
                <span>Over-target</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm border-2 border-dashed border-metis-border bg-metis-surface-subtle" />
                <span>Planned</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 border-t-2 border-dashed border-metis-control-border" />
                <span>6h Target</span>
              </span>
            </div>

            {/* Seven Day Rows List */}
            <ul
              role="list"
              aria-label="Weekly focus by day"
              className="space-y-4 pt-2"
            >
              {thisWeek.days.map((day) => (
                <li
                  key={day.dayKey}
                  role="listitem"
                  tabIndex={0}
                  aria-label={day.ariaDescription}
                  className="p-3 rounded-lg border border-metis-border bg-metis-white metis-focus-ring space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-metis-text font-metis-mono">
                        {day.label}
                      </span>
                      {day.isToday && (
                        <Chip variant="subtle" isMono>
                          Today
                        </Chip>
                      )}
                      <span className="text-metis-text-secondary font-metis-mono">
                        {day.dateStr}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 text-right">
                      <span className="font-semibold font-metis-mono tabular-nums text-metis-text">
                        {day.primaryMetricText}
                      </span>
                      <span className="text-metis-text-secondary font-metis-mono tabular-nums">
                        {day.secondaryMetricText}
                      </span>
                    </div>
                  </div>

                  {/* Horizontal Bar with 6h Target Marker */}
                  <div className="relative h-4 w-full bg-metis-timeline rounded-md overflow-hidden flex border border-metis-border">
                    {/* Target dashed line indicator */}
                    <div
                      style={{ left: `${thisWeek.targetLinePercent}%` }}
                      className="absolute top-0 bottom-0 w-[2px] border-r-2 border-dashed border-metis-control-border z-20 pointer-events-none"
                    />

                    {/* Segment 1: Solid actual up to target */}
                    {day.barLayout.solidPercent > 0 && (
                      <div
                        style={{ width: `${day.barLayout.solidPercent}%` }}
                        className="h-full bg-metis-black z-10 transition-all duration-300"
                      />
                    )}

                    {/* Segment 2: Hatched overage past target */}
                    {day.barLayout.overagePercent > 0 && (
                      <Hatch
                        style={{ width: `${day.barLayout.overagePercent}%` }}
                        className="h-full border-l border-metis-border z-10 transition-all duration-300"
                      />
                    )}

                    {/* Segment 3: Dashed scheduled */}
                    {day.barLayout.scheduledPercent > 0 && (
                      <div
                        style={{ width: `${day.barLayout.scheduledPercent}%` }}
                        className="h-full border-2 border-dashed border-metis-border bg-metis-surface-subtle z-10 transition-all duration-300"
                      />
                    )}
                  </div>
                </li>
              ))}
            </ul>

            {/* Caption */}
            <p className="text-xs text-metis-text-secondary pt-3 border-t border-metis-border">
              {thisWeek.caption}
            </p>
          </CardContent>
        </Card>

        {/* ========================================================
            BLOCK 4: Card "When you finish work"
            ======================================================== */}
        <Card>
          <CardContent className="p-6 space-y-5">
            <div>
              <h2 className="text-[20px] leading-[28px] font-semibold text-metis-text tracking-tight">
                {whenYouFinish.title}
              </h2>
              <p className="text-xs text-metis-text-secondary">
                Completion rate grouped by block start time
              </p>
            </div>

            <div className="space-y-4 pt-1">
              {whenYouFinish.rows.map((row) => (
                <div key={row.period} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-metis-text">{row.label}</span>
                      {row.isLowData && (
                        <Chip variant="outline">Low data</Chip>
                      )}
                    </div>
                    <span className="font-metis-mono tabular-nums text-metis-text-secondary">
                      {row.ratioDisplay} ({row.percent}%)
                    </span>
                  </div>

                  <div className="h-3 w-full bg-metis-timeline rounded-full overflow-hidden flex border border-metis-border">
                    <div
                      style={{ width: `${row.percent}%` }}
                      className={
                        row.isLowData
                          ? 'h-full border-2 border-dashed border-metis-border bg-metis-surface-subtle transition-all duration-300'
                          : 'h-full bg-metis-black transition-all duration-300'
                      }
                    />
                  </div>
                </div>
              ))}
            </div>

            <p className="text-xs text-metis-text-secondary pt-3 border-t border-metis-border">
              {whenYouFinish.footnote}
            </p>
          </CardContent>
        </Card>
      </div>
    </MetisShell>
  );
};

