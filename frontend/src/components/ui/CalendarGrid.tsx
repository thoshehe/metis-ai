import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '../../lib/utils';

export interface CalendarDayInfo {
  date: Date;
  isCurrentMonth: boolean;
  isToday: boolean;
  isSelected: boolean;
  hasGoalDeadline?: boolean;
  hasAIReview?: boolean;
  hasTasks?: boolean;
  taskCount?: number;
  highlightCategory?: 'work' | 'goal' | 'study' | 'social';
}

export interface CalendarGridProps {
  currentDate: Date;
  selectedDate: Date;
  onSelectDate: (date: Date) => void;
  markedDates?: {
    deadlines?: string[]; // YYYY-MM-DD
    aiReviews?: string[]; // YYYY-MM-DD
    tasks?: Record<string, number>; // YYYY-MM-DD -> count
  };
  className?: string;
}

export const CalendarGrid: React.FC<CalendarGridProps> = ({
  currentDate,
  selectedDate,
  onSelectDate,
  markedDates = {},
  className,
}) => {
  const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  // First day of the month
  const firstDayOfMonth = new Date(year, month, 1);
  // Last day of the month
  const lastDayOfMonth = new Date(year, month + 1, 0);

  // Day of week for 1st of month (Monday as 0)
  let firstDayIndex = firstDayOfMonth.getDay() - 1;
  if (firstDayIndex === -1) firstDayIndex = 6;

  // Days from previous month
  const prevMonthDaysCount = firstDayIndex;
  const prevMonthLastDay = new Date(year, month, 0).getDate();

  const days: CalendarDayInfo[] = [];

  const today = new Date();
  const isSameDay = (d1: Date, d2: Date) =>
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate();

  const formatDateKey = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  // Previous month trailing days
  for (let i = prevMonthDaysCount - 1; i >= 0; i--) {
    const d = new Date(year, month - 1, prevMonthLastDay - i);
    const key = formatDateKey(d);
    days.push({
      date: d,
      isCurrentMonth: false,
      isToday: isSameDay(d, today),
      isSelected: isSameDay(d, selectedDate),
      hasGoalDeadline: markedDates.deadlines?.includes(key),
      hasAIReview: markedDates.aiReviews?.includes(key),
      hasTasks: (markedDates.tasks?.[key] ?? 0) > 0,
      taskCount: markedDates.tasks?.[key] || 0,
    });
  }

  // Current month days
  for (let i = 1; i <= lastDayOfMonth.getDate(); i++) {
    const d = new Date(year, month, i);
    const key = formatDateKey(d);
    
    // Provide nice sample AI review & deadline days if not strictly provided
    const isMockReview = i === 12 || i === 19 || i === 26;
    const isMockDeadline = i === 15 || i === 28;

    days.push({
      date: d,
      isCurrentMonth: true,
      isToday: isSameDay(d, today),
      isSelected: isSameDay(d, selectedDate),
      hasGoalDeadline: markedDates.deadlines ? markedDates.deadlines.includes(key) : isMockDeadline,
      hasAIReview: markedDates.aiReviews ? markedDates.aiReviews.includes(key) : isMockReview,
      hasTasks: (markedDates.tasks?.[key] ?? 0) > 0 || i % 3 === 0,
      taskCount: markedDates.tasks?.[key] || (i % 3 === 0 ? 2 : 0),
    });
  }

  // Next month leading days to fill 5 or 6 weeks (35 or 42 cells)
  const remainingCells = (7 - (days.length % 7)) % 7;
  for (let i = 1; i <= remainingCells + (days.length < 35 ? 7 : 0); i++) {
    const d = new Date(year, month + 1, i);
    const key = formatDateKey(d);
    days.push({
      date: d,
      isCurrentMonth: false,
      isToday: isSameDay(d, today),
      isSelected: isSameDay(d, selectedDate),
      hasGoalDeadline: markedDates.deadlines?.includes(key),
      hasAIReview: markedDates.aiReviews?.includes(key),
      hasTasks: (markedDates.tasks?.[key] ?? 0) > 0,
      taskCount: markedDates.tasks?.[key] || 0,
    });
  }

  return (
    <div className={cn('w-full select-none', className)}>
      {/* Weekday Header Row */}
      <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-3">
        {weekdays.map((day) => (
          <div
            key={day}
            className="text-center text-xs font-semibold text-[#B8AFC9]/70 uppercase tracking-wider py-1"
          >
            {day}
          </div>
        ))}
      </div>

      {/* Days Grid */}
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2.5">
        {days.map((item, idx) => {
          const isSelected = item.isSelected;
          const isToday = item.isToday;
          const isDeadline = item.hasGoalDeadline && !isToday;
          const isAIReview = item.hasAIReview && !isToday && !isDeadline;

          return (
            <motion.div
              key={idx}
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.94 }}
              onClick={() => onSelectDate(item.date)}
              className="flex flex-col items-center justify-center cursor-pointer relative py-1"
            >
              <div
                className={cn(
                  'w-10 h-10 sm:w-11 sm:h-11 rounded-full flex flex-col items-center justify-center text-sm font-medium transition-all relative',
                  // Current month vs other
                  !item.isCurrentMonth && 'text-[#B8AFC9]/30 opacity-40',
                  item.isCurrentMonth && !isToday && !isSelected && 'text-white/90 hover:bg-white/10',

                  // Today: Filled violet circle
                  isToday && 'bg-[#6C5CE7] text-white font-bold shadow-lg shadow-[#6C5CE7]/40 ring-2 ring-[#8B7CF6]/60',

                  // Selected date (if not today)
                  isSelected && !isToday && 'bg-white text-[#0F0A17] font-bold shadow-lg shadow-white/20',

                  // Goal-deadline: Dashed outline circle (amber/teal)
                  isDeadline && !isSelected && 'border-2 border-dashed border-[#7FF0D0] text-[#7FF0D0] bg-[#7FF0D0]/10',

                  // AI-review day: Dashed outline circle (violet/purple)
                  isAIReview && !isSelected && 'border-2 border-dashed border-[#8B7CF6]/80 text-[#B8A5FE] bg-[#6C5CE7]/10'
                )}
              >
                <span>{item.date.getDate()}</span>

                {/* Tiny category indicator dot below number */}
                {item.hasTasks && !isToday && !isSelected && (
                  <span className="w-1 h-1 rounded-full bg-[#FFB648] absolute bottom-1" />
                )}
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
};
