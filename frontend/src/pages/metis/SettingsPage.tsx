import React, { useState, useMemo } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Calendar, X } from 'lucide-react';
import { MetisShell } from '../../components/metis/layout/MetisShell';
import { Card } from '../../components/metis/ui/Card';
import { Button } from '../../components/metis/ui/Button';
import { Chip } from '../../components/metis/ui/Chip';
import { Select } from '../../components/metis/ui/Select';
import { Switch } from '../../components/metis/ui/Switch';
import { FormError } from '../../components/metis/ui/FormError';
import { LoadingState } from '../../components/metis/ui/LoadingState';
import { ErrorState } from '../../components/metis/ui/ErrorState';
import {
  useAccountSettings,
  usePreviewSettings,
  DAYS_OF_WEEK,
  BUFFER_OPTIONS,
  DAILY_FOCUS_OPTIONS,
  generateTimeOptions,
} from '../../data/settings';
import { AutonomyMode } from '../../data/store';
import { usePageTitle } from '../../hooks/metis';
import { cn } from '../../lib/utils';
import { useAuth } from '../../hooks/useAuth';
import { ClassSchedule } from './ClassSchedule';

export const SettingsPage: React.FC = () => {
  const { user, isLoading } = useAuth();
  usePageTitle('Settings');
  if (isLoading) return <MetisShell><p role="status">Loading settings…</p></MetisShell>;
  if (user) return <AccountSettings key={user.id} userId={user.id} timezone={user.timezone} />;
  if (import.meta.env.DEV && String(import.meta.env.VITE_METIS_PREVIEW).trim().toLowerCase() === 'true') return <PreviewSettings />;
  return <MetisShell><p>Sign in to view your settings.</p></MetisShell>;
};

function AccountSettings({ userId, timezone }: { userId: string; timezone?: string }) {
  const { query, schedule, selectedDays, toggleDay, edit, saveState, errors } = useAccountSettings(userId);
  return <MetisShell><div className="max-w-[720px] space-y-6">
    <h1 className="text-[28px] leading-9 font-semibold">Settings</h1>
    {query.isPending && <p role="status">Loading preferences…</p>}
    {query.isError && <div role="alert">Could not load preferences. <Button onClick={() => void query.refetch()}>Retry</Button></div>}
    {schedule && <Card className="space-y-5 p-6">
      <p>Changes save automatically.</p>
      <fieldset><legend className="font-semibold">Work days</legend>
        <div className="mt-2 flex flex-wrap gap-2">{DAYS_OF_WEEK.map(day =>
          <Button key={day.key} aria-label={day.label} aria-pressed={selectedDays.includes(day.key)}
            variant={selectedDays.includes(day.key) ? 'primary' : 'secondary'} onClick={() => toggleDay(day.key)}>{day.letter}</Button>)}</div>
        <FormError message={errors?.workDays} />
      </fieldset>
      <fieldset><legend className="font-semibold">Working hours</legend>
        <div className="mt-2 flex flex-wrap gap-4">{(['workHoursStart', 'workHoursEnd'] as const).map(field =>
          <label className="grid gap-1" key={field}>{field === 'workHoursStart' ? 'Working hours start' : 'Working hours end'}
            <input type="time" className="rounded-lg border border-metis-control px-3 py-2 focus-visible:ring-2 focus-visible:ring-black"
              value={schedule[field]} aria-invalid={!!errors?.workHours} aria-describedby={errors?.workHours ? 'hours-error' : undefined}
              onChange={event => edit({ [field]: event.target.value })} />
          </label>)}</div><FormError id="hours-error" message={errors?.workHours} />
      </fieldset>
      <dl><dt>Timezone</dt><dd>{timezone || 'UTC'}</dd><dt className="mt-3">Autonomy</dt>
        <dd>{{MANUAL:'Manual', SUGGEST_ONLY:'Suggest only', AUTO_SCHEDULE:'Auto-schedule'}[schedule.autonomyLevel]}</dd></dl>
      <p role="status">{saveState === 'saved' ? 'Saved' : saveState === 'saving' ? 'Saving…' : ''}</p>
      {saveState === 'error' && <div role="alert">Changes could not be saved. <Button onClick={() => edit({})}>Retry save</Button></div>}
    </Card>}
    <ClassSchedule userId={userId} />
  </div></MetisShell>;
}

const PreviewSettings: React.FC = () => {

  const {
    status,
    settings,
    errors,
    capacityWarning,
    isSavedVisible,
    activeTab,
    setActiveTab,
    onSetAutonomyMode,
    onToggleWorkDay,
    onSetWorkStart,
    onSetWorkEnd,
    onSetBreakStart,
    onSetBreakEnd,
    onSetBufferMinutes,
    onSetDailyFocusMinutes,
    onSetGoogleCalendarConnected,
    derivedWeeklyDisplay,
  } = usePreviewSettings();

  const [autoScheduleDialogOpen, setAutoScheduleDialogOpen] = useState(false);
  const [disconnectDialogOpen, setDisconnectDialogOpen] = useState(false);

  const timeOptions = useMemo(() => generateTimeOptions(), []);

  const handleSelectAutonomy = (mode: AutonomyMode) => {
    if (mode === 'auto') {
      if (settings.autonomyMode !== 'auto') {
        setAutoScheduleDialogOpen(true);
      }
    } else {
      onSetAutonomyMode(mode);
    }
  };

  const handleAutonomyKeyDown = (
    e: React.KeyboardEvent<HTMLDivElement>,
    currentMode: AutonomyMode
  ) => {
    const modes: AutonomyMode[] = ['manual', 'suggest', 'auto'];
    const currentIndex = modes.indexOf(currentMode);
    if (currentIndex === -1) return;

    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      const nextMode = modes[(currentIndex + 1) % modes.length];
      handleSelectAutonomy(nextMode);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      const prevMode = modes[(currentIndex - 1 + modes.length) % modes.length];
      handleSelectAutonomy(prevMode);
    }
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      setActiveTab(activeTab === 'planning' ? 'scheduling' : 'planning');
    }
  };

  return (
    <MetisShell>
      <div className="max-w-[1200px] mx-auto space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 border-b border-metis-border pb-4">
          <div>
            <h1 className="text-[28px] leading-[36px] font-semibold text-metis-text font-metis-sans tracking-[-0.01em]">
              Settings
            </h1>
            <p className="text-xs text-metis-text-secondary mt-0.5 font-metis-sans">
              Changes save automatically.
            </p>
          </div>
          <div
            role="status"
            aria-live="polite"
            className={cn(
              'text-xs font-semibold text-metis-text font-metis-sans transition-opacity duration-200',
              isSavedVisible ? 'opacity-100' : 'opacity-0'
            )}
          >
            Saved
          </div>
        </div>

        {/* Status Views */}
        {status === 'loading' && (
          <LoadingState label="Loading settings..." rows={6} />
        )}

        {status === 'error' && (
          <ErrorState
            title="Failed to load settings"
            message="An unexpected error occurred while loading settings."
            onRetry={() => window.location.reload()}
          />
        )}

        {status === 'success' && (
          <div className="space-y-6">
            {/* Plain Text Tabs: Planning and Scheduling */}
            <div
              role="tablist"
              aria-label="Settings sections"
              onKeyDown={handleTabKeyDown}
              className="flex items-center gap-6 border-b border-metis-border"
            >
              <button
                type="button"
                role="tab"
                id="tab-planning"
                aria-selected={activeTab === 'planning'}
                aria-controls="tabpanel-planning"
                tabIndex={activeTab === 'planning' ? 0 : -1}
                onClick={() => setActiveTab('planning')}
                className={cn(
                  'pb-3 text-sm font-medium transition-colors relative metis-focus-ring',
                  activeTab === 'planning'
                    ? 'text-metis-text font-semibold border-b-2 border-metis-black -mb-[1px]'
                    : 'text-metis-text-secondary hover:text-metis-text'
                )}
              >
                Planning
              </button>
              <button
                type="button"
                role="tab"
                id="tab-scheduling"
                aria-selected={activeTab === 'scheduling'}
                aria-controls="tabpanel-scheduling"
                tabIndex={activeTab === 'scheduling' ? 0 : -1}
                onClick={() => setActiveTab('scheduling')}
                className={cn(
                  'pb-3 text-sm font-medium transition-colors relative metis-focus-ring',
                  activeTab === 'scheduling'
                    ? 'text-metis-text font-semibold border-b-2 border-metis-black -mb-[1px]'
                    : 'text-metis-text-secondary hover:text-metis-text'
                )}
              >
                Scheduling
              </button>
            </div>

            {/* TAB PANEL 1: PLANNING */}
            {activeTab === 'planning' && (
              <div
                role="tabpanel"
                id="tabpanel-planning"
                aria-labelledby="tab-planning"
                className="space-y-6"
              >
                {/* Card 1: Six rows */}
                <Card className="divide-y divide-metis-border p-0 overflow-hidden">
                  {/* Row 1: Work days */}
                  <div className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="max-w-md">
                      <h2 className="text-sm font-semibold text-metis-text font-metis-sans">
                        Work days
                      </h2>
                      <p className="text-xs text-metis-text-secondary font-metis-sans mt-0.5">
                        Days Metis schedules focus blocks and counts toward weekly targets.
                      </p>
                    </div>
                    <div className="flex flex-col items-start md:items-end gap-1.5">
                      <div
                        role="group"
                        aria-label="Work days"
                        className="flex flex-wrap items-center gap-1.5"
                      >
                        {DAYS_OF_WEEK.map((day) => {
                          const isSelected = settings.workDays.includes(day.key);
                          return (
                            <Chip
                              key={day.key}
                              variant="selectable"
                              selected={isSelected}
                              aria-label={day.label}
                              onSelect={() => onToggleWorkDay(day.key)}
                              className="w-8 h-8 p-0 flex items-center justify-center text-xs font-semibold"
                            >
                              {day.letter}
                            </Chip>
                          );
                        })}
                      </div>
                      {errors.workDays && (
                        <FormError id="error-work-days" message={errors.workDays} />
                      )}
                    </div>
                  </div>

                  {/* Row 2: Working hours */}
                  <div className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="max-w-md">
                      <h2 className="text-sm font-semibold text-metis-text font-metis-sans">
                        Working hours
                      </h2>
                      <p className="text-xs text-metis-text-secondary font-metis-sans mt-0.5">
                        Focus time is scheduled only between these hours.
                      </p>
                    </div>
                    <div className="flex flex-col items-start md:items-end gap-1.5">
                      <div className="flex items-center gap-2">
                        <Select
                          id="select-work-start"
                          aria-label="Working hours start"
                          aria-invalid={Boolean(errors.workHours)}
                          aria-describedby={errors.workHours ? 'error-work-hours' : undefined}
                          value={settings.workingHours.start}
                          onChange={(e) => onSetWorkStart(e.target.value)}
                          options={timeOptions}
                          isMono
                          className={cn('w-[124px]', errors.workHours && 'border-2 border-metis-black')}
                        />
                        <span className="text-xs text-metis-text-secondary font-metis-sans select-none">
                          to
                        </span>
                        <Select
                          id="select-work-end"
                          aria-label="Working hours end"
                          aria-invalid={Boolean(errors.workHours)}
                          aria-describedby={errors.workHours ? 'error-work-hours' : undefined}
                          value={settings.workingHours.end}
                          onChange={(e) => onSetWorkEnd(e.target.value)}
                          options={timeOptions}
                          isMono
                          className={cn('w-[124px]', errors.workHours && 'border-2 border-metis-black')}
                        />
                      </div>
                      {errors.workHours && (
                        <FormError id="error-work-hours" message={errors.workHours} />
                      )}
                    </div>
                  </div>

                  {/* Row 3: Break */}
                  <div className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="max-w-md">
                      <h2 className="text-sm font-semibold text-metis-text font-metis-sans">
                        Break
                      </h2>
                      <p className="text-xs text-metis-text-secondary font-metis-sans mt-0.5">
                        Metis never schedules focus blocks during your break.
                      </p>
                    </div>
                    <div className="flex flex-col items-start md:items-end gap-1.5">
                      <div className="flex items-center gap-2">
                        <Select
                          id="select-break-start"
                          aria-label="Break start"
                          aria-invalid={Boolean(errors.breakHours)}
                          aria-describedby={errors.breakHours ? 'error-break-hours' : undefined}
                          value={settings.breakHours.start}
                          onChange={(e) => onSetBreakStart(e.target.value)}
                          options={timeOptions}
                          isMono
                          className={cn('w-[124px]', errors.breakHours && 'border-2 border-metis-black')}
                        />
                        <span className="text-xs text-metis-text-secondary font-metis-sans select-none">
                          to
                        </span>
                        <Select
                          id="select-break-end"
                          aria-label="Break end"
                          aria-invalid={Boolean(errors.breakHours)}
                          aria-describedby={errors.breakHours ? 'error-break-hours' : undefined}
                          value={settings.breakHours.end}
                          onChange={(e) => onSetBreakEnd(e.target.value)}
                          options={timeOptions}
                          isMono
                          className={cn('w-[124px]', errors.breakHours && 'border-2 border-metis-black')}
                        />
                      </div>
                      {errors.breakHours && (
                        <FormError id="error-break-hours" message={errors.breakHours} />
                      )}
                    </div>
                  </div>

                  {/* Row 4: Buffer between tasks */}
                  <div className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="max-w-md">
                      <h2 className="text-sm font-semibold text-metis-text font-metis-sans">
                        Buffer between tasks
                      </h2>
                      <p className="text-xs text-metis-text-secondary font-metis-sans mt-0.5">
                        Breathing room inserted between consecutive focus blocks.
                      </p>
                    </div>
                    <div>
                      <Select
                        id="select-buffer"
                        aria-label="Buffer between tasks"
                        value={settings.bufferMinutes.toString()}
                        onChange={(e) => onSetBufferMinutes(parseInt(e.target.value, 10))}
                        options={BUFFER_OPTIONS.map((b) => ({
                          value: b.value.toString(),
                          label: b.label,
                        }))}
                        className="w-[200px]"
                      />
                    </div>
                  </div>

                  {/* Row 5: Daily focus target */}
                  <div className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="max-w-md">
                      <h2 className="text-sm font-semibold text-metis-text font-metis-sans">
                        Daily focus target
                      </h2>
                      <p className="text-xs text-metis-text-secondary font-metis-sans mt-0.5">
                        Weekly target: <span className="font-metis-mono tabular-nums">{derivedWeeklyDisplay}</span>
                      </p>
                    </div>
                    <div className="flex flex-col items-start md:items-end gap-1.5">
                      <Select
                        id="select-daily-target"
                        aria-label="Daily focus target"
                        value={settings.dailyFocusMinutes.toString()}
                        onChange={(e) => onSetDailyFocusMinutes(parseInt(e.target.value, 10))}
                        options={DAILY_FOCUS_OPTIONS.map((d) => ({
                          value: d.value.toString(),
                          label: d.label,
                        }))}
                        isMono
                        error={errors.dailyTarget}
                        className="w-[200px]"
                      />
                      {capacityWarning && !errors.dailyTarget && (
                        <p className="text-xs text-metis-text-secondary font-metis-sans text-left md:text-right max-w-[240px]">
                          {capacityWarning}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Row 6: Time zone */}
                  <div className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="max-w-md">
                      <h2 className="text-sm font-semibold text-metis-text font-metis-sans">
                        Time zone
                      </h2>
                      <p className="text-xs text-metis-text-secondary font-metis-sans mt-0.5">
                        Detected from your system environment.
                      </p>
                    </div>
                    <div className="text-sm font-medium text-metis-text font-metis-mono tabular-nums">
                      {settings.timeZone}
                    </div>
                  </div>
                </Card>

                {/* Card 2: Google Calendar Integration */}
                <Card className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="flex items-start sm:items-center gap-3">
                    <div className="p-2.5 rounded-lg bg-metis-surface-subtle border border-metis-border text-metis-text">
                      <Calendar className="w-5 h-5 stroke-[1.75]" />
                    </div>
                    <div>
                      <h2 className="text-sm font-semibold text-metis-text font-metis-sans">
                        Google Calendar
                      </h2>
                      <p className="text-xs text-metis-text-secondary font-metis-sans mt-0.5">
                        {settings.googleCalendarConnected
                          ? 'Connected · primary calendar synced'
                          : 'Not connected'}
                      </p>
                    </div>
                  </div>
                  <div>
                    {settings.googleCalendarConnected ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setDisconnectDialogOpen(true)}
                      >
                        Disconnect
                      </Button>
                    ) : (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => onSetGoogleCalendarConnected(true)}
                      >
                        Connect
                      </Button>
                    )}
                  </div>
                </Card>
              </div>
            )}

            {/* TAB PANEL 2: SCHEDULING */}
            {activeTab === 'scheduling' && (
              <div
                role="tabpanel"
                id="tabpanel-scheduling"
                aria-labelledby="tab-scheduling"
                className="space-y-6"
              >
                <div>
                  <h2
                    id="autonomy-heading"
                    className="text-base font-semibold text-metis-text font-metis-sans mb-3"
                  >
                    How much control should Metis have?
                  </h2>

                  {/* Radiogroup cards */}
                  <div
                    role="radiogroup"
                    aria-labelledby="autonomy-heading"
                    className="grid grid-cols-1 md:grid-cols-3 gap-4"
                  >
                    {/* Manual */}
                    <div
                      role="radio"
                      id="radio-manual"
                      aria-checked={settings.autonomyMode === 'manual'}
                      tabIndex={settings.autonomyMode === 'manual' ? 0 : -1}
                      onClick={() => handleSelectAutonomy('manual')}
                      onKeyDown={(e) => handleAutonomyKeyDown(e, 'manual')}
                      className={cn(
                        'p-5 rounded-xl bg-metis-surface transition-all cursor-pointer flex flex-col justify-between select-none metis-focus-ring',
                        settings.autonomyMode === 'manual'
                          ? 'border-2 border-metis-black'
                          : 'border border-metis-border hover:border-metis-border-control'
                      )}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="text-sm font-semibold text-metis-text font-metis-sans">
                            Manual
                          </span>
                        </div>
                        <p className="text-xs text-metis-text-secondary font-metis-sans leading-relaxed">
                          Metis shows analysis only. It never changes your calendar.
                        </p>
                      </div>
                    </div>

                    {/* Suggest only */}
                    <div
                      role="radio"
                      id="radio-suggest"
                      aria-checked={settings.autonomyMode === 'suggest'}
                      tabIndex={settings.autonomyMode === 'suggest' ? 0 : -1}
                      onClick={() => handleSelectAutonomy('suggest')}
                      onKeyDown={(e) => handleAutonomyKeyDown(e, 'suggest')}
                      className={cn(
                        'p-5 rounded-xl bg-metis-surface transition-all cursor-pointer flex flex-col justify-between select-none metis-focus-ring',
                        settings.autonomyMode === 'suggest'
                          ? 'border-2 border-metis-black'
                          : 'border border-metis-border hover:border-metis-border-control'
                      )}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="text-sm font-semibold text-metis-text font-metis-sans">
                            Suggest only
                          </span>
                          <span className="px-1.5 py-0.5 rounded-md text-xs font-medium bg-metis-surface-subtle border border-metis-border text-metis-text font-metis-sans">
                            Default
                          </span>
                        </div>
                        <p className="text-xs text-metis-text-secondary font-metis-sans leading-relaxed">
                          Metis proposes changes. You confirm each one.
                        </p>
                      </div>
                    </div>

                    {/* Auto-schedule */}
                    <div
                      role="radio"
                      id="radio-auto"
                      aria-checked={settings.autonomyMode === 'auto'}
                      tabIndex={settings.autonomyMode === 'auto' ? 0 : -1}
                      onClick={() => handleSelectAutonomy('auto')}
                      onKeyDown={(e) => handleAutonomyKeyDown(e, 'auto')}
                      className={cn(
                        'p-5 rounded-xl bg-metis-surface transition-all cursor-pointer flex flex-col justify-between select-none metis-focus-ring',
                        settings.autonomyMode === 'auto'
                          ? 'border-2 border-metis-black'
                          : 'border border-metis-border hover:border-metis-border-control'
                      )}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="text-sm font-semibold text-metis-text font-metis-sans">
                            Auto-schedule
                          </span>
                        </div>
                        <p className="text-xs text-metis-text-secondary font-metis-sans leading-relaxed">
                          Metis moves your own focus blocks within your working hours. Every change is logged and can be undone.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Locked Switch row */}
                <Card className="p-5">
                  <Switch
                    id="switch-shared-events"
                    checked={true}
                    disabled={true}
                    aria-disabled="true"
                    label="Always ask before changing events with other people"
                    description="Locked for safety: Metis will never reschedule meetings, 1:1s, or external appointments without explicit confirmation."
                    onChange={() => {}}
                  />
                </Card>
              </div>
            )}
          </div>
        )}

        {/* Dialog: Switch to Auto-schedule */}
        <Dialog.Root open={autoScheduleDialogOpen} onOpenChange={setAutoScheduleDialogOpen}>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 bg-black/40 z-50 animate-in fade-in motion-reduce:animate-none" />
            <Dialog.Content className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md bg-metis-surface rounded-xl border border-metis-divider p-6 z-50 space-y-4 focus-visible:outline-none animate-in fade-in zoom-in-95 motion-reduce:animate-none">
              <div className="flex items-start justify-between">
                <div>
                  <Dialog.Title className="text-lg font-semibold text-metis-text font-metis-sans">
                    Switch to Auto-schedule?
                  </Dialog.Title>
                  <Dialog.Description className="text-xs text-metis-text-secondary font-metis-sans pt-1 leading-relaxed">
                    Metis moves your own focus blocks within your working hours. Every change is logged and can be undone.
                  </Dialog.Description>
                </div>
                <Dialog.Close asChild>
                  <button
                    type="button"
                    aria-label="Close dialog"
                    className="p-1 rounded-md text-metis-text-secondary hover:text-metis-text hover:bg-metis-surface-subtle metis-focus-ring"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </Dialog.Close>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <Dialog.Close asChild>
                  <Button variant="secondary" size="sm">
                    Cancel
                  </Button>
                </Dialog.Close>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    onSetAutonomyMode('auto');
                    setAutoScheduleDialogOpen(false);
                  }}
                >
                  Switch
                </Button>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>

        {/* Dialog: Disconnect Google Calendar */}
        <Dialog.Root open={disconnectDialogOpen} onOpenChange={setDisconnectDialogOpen}>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 bg-black/40 z-50 animate-in fade-in motion-reduce:animate-none" />
            <Dialog.Content className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md bg-metis-surface rounded-xl border border-metis-divider p-6 z-50 space-y-4 focus-visible:outline-none animate-in fade-in zoom-in-95 motion-reduce:animate-none">
              <div className="flex items-start justify-between">
                <div>
                  <Dialog.Title className="text-lg font-semibold text-metis-text font-metis-sans">
                    Disconnect Google Calendar?
                  </Dialog.Title>
                  <Dialog.Description className="text-xs text-metis-text-secondary font-metis-sans pt-1 leading-relaxed">
                    Metis will no longer sync events or schedule focus blocks on your calendar.
                  </Dialog.Description>
                </div>
                <Dialog.Close asChild>
                  <button
                    type="button"
                    aria-label="Close dialog"
                    className="p-1 rounded-md text-metis-text-secondary hover:text-metis-text hover:bg-metis-surface-subtle metis-focus-ring"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </Dialog.Close>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <Dialog.Close asChild>
                  <Button variant="secondary" size="sm">
                    Cancel
                  </Button>
                </Dialog.Close>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    onSetGoogleCalendarConnected(false);
                    setDisconnectDialogOpen(false);
                  }}
                >
                  Disconnect
                </Button>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
    </MetisShell>
  );
};
