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

  // Next month leading days to fill grid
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
      <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-2">
        {weekdays.map((day) => (
          <div
            key={day}
            className="text-center text-xs font-semibold text-[#9E9287] uppercase tracking-wider py-1 font-display"
          >
            {day}
          </div>
        ))}
      </div>

      {/* Days Grid */}
      <div className="grid grid-cols-7 gap-1 sm:gap-2">
        {days.map((item, idx) => {
          const isSelected = item.isSelected;
          const isToday = item.isToday;
          const isDeadline = item.hasGoalDeadline && !isToday;
          const isAIReview = item.hasAIReview && !isToday && !isDeadline;

          return (
            <motion.div
              key={idx}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => onSelectDate(item.date)}
              className="flex flex-col items-center justify-center cursor-pointer relative py-1"
            >
              <div
                className={cn(
                  'w-9 h-9 sm:w-10 sm:h-10 rounded-lg flex flex-col items-center justify-center text-xs sm:text-sm font-medium transition-colors relative',
                  // Current month vs other
                  !item.isCurrentMonth && 'text-[#9E9287]/40',
                  item.isCurrentMonth && !isToday && !isSelected && 'text-[#321813] hover:bg-[#EFEBE0]',

                  // Today
                  isToday && 'bg-[#82434A] text-[#F7F4EB] font-semibold shadow-xs',

                  // Selected date
                  isSelected && !isToday && 'bg-[#F3ECE9] border border-[#82434A] text-[#82434A] font-semibold',

                  // Goal-deadline
                  isDeadline && !isSelected && 'border border-[#82434A]/40 text-[#82434A] bg-[#F7F2F0]',

                  // AI-review day
                  isAIReview && !isSelected && 'border border-[#87947A]/40 text-[#87947A] bg-[#F2F5F0]'
                )}
              >
                <span>{item.date.getDate()}</span>

                {/* Task indicator dot */}
                {item.hasTasks && !isToday && !isSelected && (
                  <span className="w-1 h-1 rounded-full bg-[#82434A] absolute bottom-1" />
                )}
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
};
