import React, { useState } from 'react';
import { Card } from '../ui/Card';
import { GlassButton } from '../ui/GlassButton';
import { useToast } from '../ui/ToastContext';
import {
  useAvailability,
  DAY_LABELS,
  isoToTimeString,
  formatTimeDisplay,
} from '../../hooks/useAvailability';
import { DayOfWeek } from '../../types';
import {
  Calendar,
  Clock,
  Plus,
  Trash2,
  Edit2,
  Check,
  X,
  Sparkles,
  Info,
} from 'lucide-react';

const DAYS: DayOfWeek[] = [
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
  'SUNDAY',
];

export const AvailabilitySettings: React.FC = () => {
  const {
    availabilities,
    isLoading,
    createAvailability,
    updateAvailability,
    deleteAvailability,
    isCreating,
    isDeleting,
  } = useAvailability();

  const { showToast } = useToast();

  const [selectedDay, setSelectedDay] = useState<DayOfWeek>('MONDAY');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('17:00');

  // Inline editing state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDay, setEditDay] = useState<DayOfWeek>('MONDAY');
  const [editStartTime, setEditStartTime] = useState('09:00');
  const [editEndTime, setEditEndTime] = useState('17:00');

  const handleAddWindow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!startTime || !endTime) {
      showToast('Please specify both start and end times', 'error');
      return;
    }

    try {
      await createAvailability({
        dayOfWeek: selectedDay,
        startTime,
        endTime,
      });
      showToast(`Added availability window for ${DAY_LABELS[selectedDay]}! 🗓️`, 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to add availability window', 'error');
    }
  };

  const handleStartEdit = (item: { id: string; dayOfWeek: DayOfWeek; startTime: string; endTime: string }) => {
    setEditingId(item.id);
    setEditDay(item.dayOfWeek);
    setEditStartTime(isoToTimeString(item.startTime));
    setEditEndTime(isoToTimeString(item.endTime));
  };

  const handleCancelEdit = () => {
    setEditingId(null);
  };

  const handleSaveEdit = async (id: string) => {
    try {
      await updateAvailability({
        id,
        dayOfWeek: editDay,
        startTime: editStartTime,
        endTime: editEndTime,
      });
      setEditingId(null);
      showToast('Availability window updated!', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to update availability', 'error');
    }
  };

  const handleDelete = async (id: string, day: DayOfWeek) => {
    try {
      await deleteAvailability(id);
      showToast(`Removed availability window for ${DAY_LABELS[day]}.`, 'info');
    } catch (err: any) {
      showToast(err.message || 'Failed to remove availability', 'error');
    }
  };

  const handleApplyDefaults = async () => {
    try {
      const weekdays: DayOfWeek[] = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'];
      for (const day of weekdays) {
        await createAvailability({
          dayOfWeek: day,
          startTime: '09:00',
          endTime: '17:00',
        });
      }
      showToast('Applied default Monday–Friday (9:00 AM – 5:00 PM) availability! ⚡', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to apply defaults', 'error');
    }
  };

  return (
    <section className="space-y-4 mb-8">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <Calendar className="w-4 h-4 text-[#8B7CF6]" />
          <span>Weekly Availability &amp; Study Windows</span>
        </h2>
        <span className="text-xs text-[#B8AFC9] font-mono">
          {availabilities.length} {availabilities.length === 1 ? 'window' : 'windows'} active
        </span>
      </div>

      <Card variant="glass" className="p-5 sm:p-6 bg-[#1C1330]/60 border-white/12 space-y-5">
        <div className="text-xs text-[#B8AFC9] leading-relaxed">
          Configure the recurring hours when you are free to study. The AI Auto-Planner strictly schedules sessions inside these availability windows.
        </div>

        {/* Add Window Form */}
        <form onSubmit={handleAddWindow} className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 space-y-3">
          <div className="text-xs font-semibold text-white flex items-center gap-1.5">
            <Plus className="w-3.5 h-3.5 text-[#8B7CF6]" />
            <span>Add Study Window</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            {/* Day of Week */}
            <div>
              <label className="block text-[11px] font-semibold text-[#B8AFC9] mb-1">
                Day
              </label>
              <select
                value={selectedDay}
                onChange={(e) => setSelectedDay(e.target.value as DayOfWeek)}
                className="w-full px-3 py-2 rounded-xl bg-white/[0.08] border border-white/12 text-sm text-white focus:outline-none focus:border-[#8B7CF6]"
              >
                {DAYS.map((day) => (
                  <option key={day} value={day} className="bg-[#1C1330] text-white">
                    {DAY_LABELS[day]}
                  </option>
                ))}
              </select>
            </div>

            {/* Start Time */}
            <div>
              <label className="block text-[11px] font-semibold text-[#B8AFC9] mb-1">
                Start Time
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white/[0.08] border border-white/12 text-sm text-white focus:outline-none focus:border-[#8B7CF6]"
              />
            </div>

            {/* End Time */}
            <div>
              <label className="block text-[11px] font-semibold text-[#B8AFC9] mb-1">
                End Time
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white/[0.08] border border-white/12 text-sm text-white focus:outline-none focus:border-[#8B7CF6]"
              />
            </div>

            {/* Submit Button */}
            <div className="flex items-end">
              <GlassButton
                type="submit"
                variant="primary"
                size="sm"
                className="w-full justify-center"
                disabled={isCreating}
                icon={<Plus className="w-3.5 h-3.5" />}
              >
                {isCreating ? 'Adding...' : 'Add Window'}
              </GlassButton>
            </div>
          </div>
        </form>

        {/* List of Availability Windows */}
        <div className="space-y-2.5">
          {isLoading ? (
            <div className="py-6 text-center text-xs text-[#B8AFC9]">
              Loading availability windows...
            </div>
          ) : availabilities.length === 0 ? (
            <div className="p-6 rounded-2xl bg-white/[0.02] border border-dashed border-white/10 text-center space-y-3">
              <div className="w-10 h-10 rounded-full bg-[#8B7CF6]/15 flex items-center justify-center text-[#8B7CF6] mx-auto">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">No custom study windows configured</h4>
                <p className="text-xs text-[#B8AFC9] max-w-md mx-auto mt-1">
                  Auto-Plan currently defaults to standard weekday hours (Monday–Friday, 9:00 AM – 5:00 PM). Add custom windows above to control your study schedule.
                </p>
              </div>
              <GlassButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleApplyDefaults}
                disabled={isCreating}
                icon={<Sparkles className="w-3.5 h-3.5 text-[#8B7CF6]" />}
              >
                Apply Default Mon–Fri (9 AM – 5 PM)
              </GlassButton>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {availabilities.map((avail) => {
                const isEditing = editingId === avail.id;

                if (isEditing) {
                  return (
                    <div
                      key={avail.id}
                      className="p-3.5 rounded-2xl bg-white/[0.08] border border-[#8B7CF6]/50 space-y-2.5"
                    >
                      <div className="grid grid-cols-3 gap-2">
                        <select
                          value={editDay}
                          onChange={(e) => setEditDay(e.target.value as DayOfWeek)}
                          className="px-2 py-1.5 rounded-lg bg-black/40 border border-white/20 text-xs text-white"
                        >
                          {DAYS.map((d) => (
                            <option key={d} value={d} className="bg-[#1C1330]">
                              {DAY_LABELS[d].slice(0, 3)}
                            </option>
                          ))}
                        </select>
                        <input
                          type="time"
                          value={editStartTime}
                          onChange={(e) => setEditStartTime(e.target.value)}
                          className="px-2 py-1.5 rounded-lg bg-black/40 border border-white/20 text-xs text-white"
                        />
                        <input
                          type="time"
                          value={editEndTime}
                          onChange={(e) => setEditEndTime(e.target.value)}
                          className="px-2 py-1.5 rounded-lg bg-black/40 border border-white/20 text-xs text-white"
                        />
                      </div>
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={handleCancelEdit}
                          className="px-2.5 py-1 rounded-lg bg-white/10 text-white text-xs hover:bg-white/20 flex items-center gap-1 cursor-pointer"
                        >
                          <X className="w-3 h-3" /> Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveEdit(avail.id)}
                          className="px-2.5 py-1 rounded-lg bg-[#8B7CF6] text-white text-xs hover:bg-[#7a68e8] flex items-center gap-1 font-semibold cursor-pointer"
                        >
                          <Check className="w-3 h-3" /> Save
                        </button>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={avail.id}
                    className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-between gap-3 hover:bg-white/[0.06] transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-[#8B7CF6]/20 border border-[#8B7CF6]/30 flex items-center justify-center text-[#8B7CF6] text-xs font-bold shrink-0">
                        {DAY_LABELS[avail.dayOfWeek].slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white truncate">
                          {DAY_LABELS[avail.dayOfWeek]}
                        </div>
                        <div className="text-xs text-[#B8AFC9] flex items-center gap-1">
                          <Clock className="w-3 h-3 text-[#7FF0D0]" />
                          <span>
                            {formatTimeDisplay(avail.startTime)} – {formatTimeDisplay(avail.endTime)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleStartEdit(avail)}
                        title="Edit Window"
                        className="p-1.5 rounded-lg text-[#B8AFC9] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(avail.id, avail.dayOfWeek)}
                        disabled={isDeleting}
                        title="Delete Window"
                        className="p-1.5 rounded-lg text-red-400/70 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="p-3 rounded-xl bg-white/[0.02] border border-white/06 flex items-start gap-2 text-[11px] text-[#B8AFC9]">
          <Info className="w-3.5 h-3.5 text-[#8B7CF6] shrink-0 mt-0.5" />
          <span>
            These windows constrain AI Auto-Planning on the Planner page. If a window is removed or no windows exist, the scheduler falls back to standard weekday hours.
          </span>
        </div>
      </Card>
    </section>
  );
};
