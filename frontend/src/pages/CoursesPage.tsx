import React, { useState } from 'react';
import { AppLayout } from '../components/layout/AppLayout';
import { Header } from '../components/layout/Header';
import { Card } from '../components/ui/Card';
import { PillButton } from '../components/ui/PillButton';
import { ProgressBar } from '../components/ui/ProgressBar';
import { useCourses } from '../hooks/useCourses';
import { useTasks } from '../hooks/useTasks';
import { useToast } from '../components/ui/ToastContext';
import { Course, TaskType } from '../types';
import {
  GraduationCap,
  Plus,
  Calendar,
  AlertTriangle,
  Trash2,
  Edit2,
  X,
  Target,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export const CoursesPage: React.FC = () => {
  const { courses, createCourse, updateCourse, deleteCourse, isCreating, isUpdating } = useCourses();
  const { tasks } = useTasks();
  const { showToast } = useToast();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);

  // Form State
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [credits, setCredits] = useState<number>(3.0);
  const [examDate, setExamDate] = useState('');
  const [color, setColor] = useState('#6366f1');

  const openCreateModal = () => {
    setEditingCourse(null);
    setName('');
    setCode('');
    setCredits(3.0);
    setExamDate('');
    setColor('#6366f1');
    setIsModalOpen(true);
  };

  const openEditModal = (c: Course) => {
    setEditingCourse(c);
    setName(c.name);
    setCode(c.code || '');
    setCredits(c.credits || 3.0);
    setExamDate(c.examDate ? c.examDate.split('T')[0]! : '');
    setColor(c.color || '#6366f1');
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('Course name is required.', 'error');
      return;
    }

    try {
      if (editingCourse) {
        await updateCourse({
          courseId: editingCourse.id,
          payload: {
            name,
            code: code || undefined,
            credits: Number(credits),
            examDate: examDate ? new Date(examDate).toISOString() : null,
            color,
          },
        });
        showToast(`Course "${name}" updated successfully.`, 'success');
      } else {
        await createCourse({
          name,
          code: code || undefined,
          credits: Number(credits),
          examDate: examDate ? new Date(examDate).toISOString() : undefined,
          color,
        });
        showToast(`Course "${name}" added to academic plan.`, 'success');
      }
      setIsModalOpen(false);
    } catch {
      showToast('Failed to save course.', 'error');
    }
  };

  const handleDelete = async (courseId: string, courseName: string) => {
    if (window.confirm(`Are you sure you want to remove "${courseName}"?`)) {
      try {
        await deleteCourse(courseId);
        showToast(`Course "${courseName}" removed.`, 'info');
      } catch {
        showToast('Failed to remove course.', 'error');
      }
    }
  };

  // Helper to calculate REAL preparation progress by TaskType for a course
  const calculateCourseProgress = (courseId: string) => {
    const courseTasks = tasks.filter((t) => t.courseId === courseId);
    if (courseTasks.length === 0) {
      return {
        totalTasks: 0,
        completedTasks: 0,
        overallPct: 0,
        byType: [] as { type: TaskType; total: number; completed: number; pct: number }[],
      };
    }

    const totalTasks = courseTasks.length;
    const completedTasks = courseTasks.filter((t) => t.status === 'COMPLETED').length;
    const overallPct = Math.round((completedTasks / totalTasks) * 100);

    const relevantTypes: TaskType[] = ['EXAM', 'REVISION', 'PRACTICE', 'FLASHCARDS', 'STUDY', 'ASSIGNMENT'];
    const byType = relevantTypes
      .map((type) => {
        const typeTasks = courseTasks.filter((t) => (t.taskType || 'STUDY') === type);
        if (typeTasks.length === 0) return null;
        const typeCompleted = typeTasks.filter((t) => t.status === 'COMPLETED').length;
        return {
          type,
          total: typeTasks.length,
          completed: typeCompleted,
          pct: Math.round((typeCompleted / typeTasks.length) * 100),
        };
      })
      .filter(Boolean) as { type: TaskType; total: number; completed: number; pct: number }[];

    return {
      totalTasks,
      completedTasks,
      overallPct,
      byType,
    };
  };

  const getDaysToExam = (dateStr?: string | null) => {
    if (!dateStr) return null;
    const now = new Date();
    const exam = new Date(dateStr);
    const diffDays = Math.ceil((exam.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  return (
    <AppLayout>
      <Header
        title="Courses & Exam Preparation"
        subtitle="Manage academic coursework, upcoming exam deadlines, and actual study completion metrics."
      />

      <div className="space-y-6">
        {/* Top Summary Banner */}
        <Card className="p-6 bg-gradient-to-r from-accent/10 via-surface-elevated to-surface-card border-accent/20">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-accent/20 border border-accent/30 flex items-center justify-center text-accent">
                <GraduationCap className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-semibold text-lg text-text-primary">
                  {courses.length} Active Courses Enrolled
                </h3>
                <p className="text-sm text-text-secondary">
                  Preparation progress is calculated directly from your real task completions.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <PillButton variant="primary" icon={<Plus className="w-4 h-4" />} onClick={openCreateModal}>
                Add Course
              </PillButton>
            </div>
          </div>
        </Card>

        {/* Courses Grid */}
        {courses.length === 0 ? (
          <Card className="p-12 text-center border-dashed border-border-strong">
            <GraduationCap className="w-12 h-12 mx-auto mb-3 text-text-muted opacity-40" />
            <h4 className="text-base font-semibold text-text-primary mb-1">No Courses Added Yet</h4>
            <p className="text-sm text-text-secondary max-w-md mx-auto mb-4">
              Add your university or school courses with exam dates to enable exam-aware priority scheduling.
            </p>
            <PillButton variant="primary" icon={<Plus className="w-4 h-4" />} onClick={openCreateModal}>
              Add Your First Course
            </PillButton>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {courses.map((course) => {
              const daysToExam = getDaysToExam(course.examDate);
              const progress = calculateCourseProgress(course.id);
              const isExamSoon = daysToExam !== null && daysToExam >= 0 && daysToExam <= 7;
              const courseTasks = tasks.filter((t) => t.courseId === course.id);

              return (
                <motion.div
                  key={course.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex"
                >
                  <Card className="p-6 flex flex-col justify-between w-full relative overflow-hidden border-border/80 hover:border-accent/30 transition-all">
                    {/* Color Accent Bar */}
                    <div
                      className="absolute top-0 left-0 right-0 h-1.5"
                      style={{ backgroundColor: course.color || '#6366f1' }}
                    />

                    <div>
                      {/* Card Header */}
                      <div className="flex items-start justify-between gap-2 mb-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 mb-1 flex-wrap">
                            {course.code && (
                              <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-surface-elevated text-accent border border-border shrink-0">
                                {course.code}
                              </span>
                            )}
                            <span className="text-xs text-text-muted font-medium shrink-0">
                              {course.credits} Credits
                            </span>
                          </div>
                          <h3 className="text-base font-semibold text-text-primary leading-snug break-words">
                            {course.name}
                          </h3>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() => openEditModal(course)}
                            className="p-1.5 text-text-muted hover:text-accent rounded-lg hover:bg-surface-elevated transition-colors shrink-0 flex items-center justify-center"
                            title="Edit Course"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(course.id, course.name)}
                            className="p-1.5 text-text-muted hover:text-semantic-error rounded-lg hover:bg-surface-elevated transition-colors shrink-0 flex items-center justify-center"
                            title="Delete Course"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Exam Countdown Badge */}
                      <div className="mb-4">
                        {daysToExam !== null ? (
                          <div
                            className={`flex items-center gap-2 text-xs font-semibold px-3 py-1.5 rounded-xl border ${
                              daysToExam <= 3
                                ? 'bg-semantic-error/15 text-semantic-error border-semantic-error/30 animate-pulse'
                                : isExamSoon
                                ? 'bg-semantic-warning/15 text-semantic-warning border-semantic-warning/30'
                                : 'bg-surface-elevated text-text-secondary border-border'
                            }`}
                          >
                            {daysToExam <= 3 ? (
                              <AlertTriangle className="w-4 h-4" />
                            ) : (
                              <Calendar className="w-4 h-4" />
                            )}
                            <span>
                              {daysToExam === 0
                                ? 'Exam Today!'
                                : daysToExam > 0
                                ? `Exam in ${daysToExam} days (${new Date(course.examDate!).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })})`
                                : `Exam Passed (${new Date(course.examDate!).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })})`}
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-text-muted italic">No exam date scheduled</span>
                        )}
                      </div>

                      {/* Overall Preparation Progress */}
                      <div className="mb-5 bg-surface-elevated/60 p-3 rounded-2xl border border-border-subtle">
                        <div className="flex justify-between items-center text-xs mb-1.5">
                          <span className="text-text-secondary font-medium">Preparation Progress</span>
                          <span className="text-text-primary font-bold">{progress.overallPct}%</span>
                        </div>
                        <ProgressBar progress={progress.overallPct} className="h-2" />
                        <div className="flex justify-between items-center text-[11px] text-text-muted mt-1.5">
                          <span>{progress.completedTasks} completed</span>
                          <span>{progress.totalTasks} total tasks</span>
                        </div>
                      </div>

                      {/* Progress Breakdown by Task Type */}
                      {progress.byType.length > 0 && (
                        <div className="space-y-2 mb-4">
                          <h5 className="text-xs font-semibold text-text-muted uppercase tracking-wider">
                            Breakdown by Task Type
                          </h5>
                          {progress.byType.map((bt) => (
                            <div key={bt.type} className="text-xs space-y-1">
                              <div className="flex justify-between text-text-secondary">
                                <span className="capitalize">{bt.type.toLowerCase()}</span>
                                <span className="font-medium text-text-primary">{bt.pct}%</span>
                              </div>
                              <ProgressBar
                                progress={bt.pct}
                                className="h-1.5"
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Associated Tasks Preview */}
                    <div className="pt-3 border-t border-border-subtle">
                      <div className="text-xs text-text-muted flex items-center justify-between">
                        <span>{courseTasks.length} Associated Tasks</span>
                        <span className="text-accent hover:underline cursor-pointer flex items-center gap-1 font-medium">
                          <Target className="w-3 h-3" />
                          View in Goals & Tasks
                        </span>
                      </div>
                    </div>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Course Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#141517]/35 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="bg-[var(--surface-card)] border border-[var(--border)] rounded-2xl p-6 w-full max-w-md shadow-xl relative"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold text-[var(--text-primary)]">
                  {editingCourse ? 'Edit Course' : 'Add Academic Course'}
                </h3>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSave} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                    Course Name *
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Distributed Systems & Cloud Computing"
                    className="w-full px-3.5 py-2 text-sm rounded-xl glass-input text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                      Course Code
                    </label>
                    <input
                      type="text"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      placeholder="e.g. CS401"
                      className="w-full px-3.5 py-2 text-sm rounded-xl glass-input text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                      Credits / Weight
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      max="10"
                      value={credits}
                      onChange={(e) => setCredits(parseFloat(e.target.value) || 3.0)}
                      className="w-full px-3.5 py-2 text-sm rounded-xl glass-input text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                    Exam Date (Influences Scheduler Urgency)
                  </label>
                  <input
                    type="date"
                    value={examDate}
                    onChange={(e) => setExamDate(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm rounded-xl glass-input text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    Course Theme Color
                  </label>
                  <div className="flex items-center gap-2 flex-wrap">
                    {['#3D4E68', '#3D6B4E', '#8C6024', '#7C3AED', '#2563EB', '#0D9488'].map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setColor(c)}
                        className={`w-6 h-6 rounded-full shrink-0 transition-transform cursor-pointer ${
                          color === c ? 'scale-110 ring-2 ring-[var(--text-primary)] ring-offset-2' : 'opacity-80 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border)] mt-5 flex-wrap">
                  <PillButton variant="ghost" onClick={() => setIsModalOpen(false)}>
                    Cancel
                  </PillButton>
                  <PillButton
                    variant="primary"
                    type="submit"
                    disabled={isCreating || isUpdating}
                  >
                    {editingCourse ? 'Save Changes' : 'Create Course'}
                  </PillButton>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </AppLayout>
  );
};
