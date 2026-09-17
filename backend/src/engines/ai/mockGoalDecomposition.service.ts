import { TaskPriority, TaskType } from '@prisma/client';
import {
  IGoalDecompositionProvider,
  GoalDecompositionRequest,
  GoalDecompositionResult,
  DecomposedTaskDraft,
} from './goalDecomposition.interface.js';

export class MockGoalDecompositionProvider implements IGoalDecompositionProvider {
  public async decomposeGoal(request: GoalDecompositionRequest): Promise<GoalDecompositionResult> {
    const titleLower = request.goalTitle.toLowerCase();
    const tasks: DecomposedTaskDraft[] = [];

    if (
      titleLower.includes('study') ||
      titleLower.includes('exam') ||
      titleLower.includes('midterm') ||
      titleLower.includes('course') ||
      titleLower.includes('class') ||
      titleLower.includes('learn')
    ) {
      tasks.push(
        {
          title: `Gather syllabus and curated resources for "${request.goalTitle}"`,
          description: 'Download textbooks, lecture notes, and create dedicated study workspace.',
          estimatedDurationMinutes: 45,
          priority: TaskPriority.HIGH,
          taskType: TaskType.READING,
          suggestedDayOffset: 0,
          dependsOnIndices: [],
        },
        {
          title: 'Deep dive: Fundamental concepts and core theory (Part 1)',
          description: 'Read primary chapters and take active recall notes.',
          estimatedDurationMinutes: 90,
          priority: TaskPriority.HIGH,
          taskType: TaskType.STUDY,
          suggestedDayOffset: 1,
          dependsOnIndices: [0],
        },
        {
          title: 'Hands-on practice exercises & problem sets',
          description: 'Solve real-world application problems and self-assess.',
          estimatedDurationMinutes: 75,
          priority: TaskPriority.HIGH,
          taskType: TaskType.PRACTICE,
          suggestedDayOffset: 2,
          dependsOnIndices: [1],
        },
        {
          title: 'Spaced repetition flashcards and review',
          description: 'Reinforce memory retention on key formulas and definitions.',
          estimatedDurationMinutes: 30,
          priority: TaskPriority.MEDIUM,
          taskType: TaskType.FLASHCARDS,
          suggestedDayOffset: 3,
          dependsOnIndices: [2],
        },
        {
          title: 'Simulated practice assessment & comprehensive revision',
          description: 'Test retention under timed constraints and summarize findings.',
          estimatedDurationMinutes: 60,
          priority: TaskPriority.URGENT,
          taskType: TaskType.REVISION,
          suggestedDayOffset: 4,
          dependsOnIndices: [3],
        }
      );
    } else if (
      titleLower.includes('launch') ||
      titleLower.includes('mvp') ||
      titleLower.includes('product') ||
      titleLower.includes('app')
    ) {
      tasks.push(
        {
          title: `Define core scope and architecture for "${request.goalTitle}"`,
          description: 'Document requirements, user flows, and technical stack specifications.',
          estimatedDurationMinutes: 60,
          priority: TaskPriority.HIGH,
          taskType: TaskType.STUDY,
          suggestedDayOffset: 0,
          dependsOnIndices: [],
        },
        {
          title: 'Design database schema and API contracts',
          description: 'Model relational entities, migrations, endpoints, and error handling.',
          estimatedDurationMinutes: 90,
          priority: TaskPriority.HIGH,
          taskType: TaskType.PRACTICE,
          suggestedDayOffset: 1,
          dependsOnIndices: [0],
        },
        {
          title: 'Implement core business logic and services',
          description: 'Build backend handlers, integration tests, and core validations.',
          estimatedDurationMinutes: 120,
          priority: TaskPriority.HIGH,
          taskType: TaskType.ASSIGNMENT,
          suggestedDayOffset: 2,
          dependsOnIndices: [1],
        },
        {
          title: 'Conduct end-to-end testing and edge case audit',
          description: 'Validate error handling, performance bottlenecks, and security standards.',
          estimatedDurationMinutes: 60,
          priority: TaskPriority.MEDIUM,
          taskType: TaskType.REVISION,
          suggestedDayOffset: 3,
          dependsOnIndices: [2],
        }
      );
    } else {
      tasks.push(
        {
          title: `Initial research and planning for: ${request.goalTitle}`,
          description: request.goalDescription || 'Break down requirements and identify prerequisites.',
          estimatedDurationMinutes: 45,
          priority: TaskPriority.HIGH,
          taskType: TaskType.STUDY,
          suggestedDayOffset: 0,
          dependsOnIndices: [],
        },
        {
          title: 'Execute Phase 1 milestone deliverables',
          description: 'Focus on highest-leverage foundational component during peak focus hours.',
          estimatedDurationMinutes: 90,
          priority: TaskPriority.HIGH,
          taskType: TaskType.PRACTICE,
          suggestedDayOffset: 1,
          dependsOnIndices: [0],
        },
        {
          title: 'Execute Phase 2 milestone deliverables',
          description: 'Build secondary components and refine implementation.',
          estimatedDurationMinutes: 75,
          priority: TaskPriority.MEDIUM,
          taskType: TaskType.ASSIGNMENT,
          suggestedDayOffset: 2,
          dependsOnIndices: [1],
        },
        {
          title: 'Review results and polish outcome',
          description: 'Finalize deliverable, review against success criteria, and mark complete.',
          estimatedDurationMinutes: 45,
          priority: TaskPriority.MEDIUM,
          taskType: TaskType.REVISION,
          suggestedDayOffset: 4,
          dependsOnIndices: [2],
        }
      );
    }

    const totalMinutes = tasks.reduce((sum, t) => sum + t.estimatedDurationMinutes, 0);
    const totalHours = Math.round((totalMinutes / 60) * 10) / 10;

    return {
      summary: `Decomposed goal "${request.goalTitle}" into ${tasks.length} structured, actionable tasks totaling ~${totalHours} hours of focused work tailored to your ${request.userContext?.energyPattern || 'MORNING_BIRD'} energy pattern.`,
      tasks,
      estimatedTotalHours: totalHours,
      recommendedPace: '1-2 focused blocks per active day for sustained momentum without burnout.',
    };
  }
}
