import { TaskPriority, TaskType, PrimaryStruggle } from '@prisma/client';
import {
  IGoalDecompositionProvider,
  GoalDecompositionRequest,
  GoalDecompositionResult,
  DecomposedTaskDraft,
} from './goalDecomposition.interface.js';
import { resolveStruggleStrategy } from '../../modules/planner/struggleStrategies.js';

export class MockGoalDecompositionProvider implements IGoalDecompositionProvider {
  public async decomposeGoal(request: GoalDecompositionRequest): Promise<GoalDecompositionResult> {
    const titleLower = request.goalTitle.toLowerCase();
    const strategy = resolveStruggleStrategy(request.userContext?.primaryStruggle);
    const tasks: DecomposedTaskDraft[] = [];

    if (strategy.struggle === PrimaryStruggle.PROCRASTINATION) {
      // PROCRASTINATION strategy:
      // Smaller front-loaded tasks with a 15-20 min low-friction starter milestone to eliminate initiation friction
      tasks.push(
        {
          title: `Quick-Start: 15-min low-friction setup for "${request.goalTitle}"`,
          description: 'Immediate micro-step: set up folder, scan materials, and write 3 target takeaways.',
          estimatedDurationMinutes: strategy.starterDurationMinutes,
          priority: TaskPriority.URGENT,
          taskType: TaskType.READING,
          suggestedDayOffset: 0,
          dependsOnIndices: [],
        },
        {
          title: 'Bite-sized core concepts: Part 1 key definitions',
          description: 'Digest foundational concepts in a short, focused sprint.',
          estimatedDurationMinutes: 35,
          priority: TaskPriority.HIGH,
          taskType: TaskType.STUDY,
          suggestedDayOffset: 0,
          dependsOnIndices: [0],
        },
        {
          title: 'Bite-sized core concepts: Part 2 application rules',
          description: 'Continue short sprint on practical applications without fatigue.',
          estimatedDurationMinutes: 35,
          priority: TaskPriority.HIGH,
          taskType: TaskType.STUDY,
          suggestedDayOffset: 1,
          dependsOnIndices: [1],
        },
        {
          title: 'Rapid active recall & flashcard test',
          description: 'Quick retention check using spaced flashcards.',
          estimatedDurationMinutes: 25,
          priority: TaskPriority.MEDIUM,
          taskType: TaskType.FLASHCARDS,
          suggestedDayOffset: 1,
          dependsOnIndices: [2],
        },
        {
          title: 'Targeted problem set sprint',
          description: 'Solve 3-4 selected exercises to build confidence.',
          estimatedDurationMinutes: 40,
          priority: TaskPriority.HIGH,
          taskType: TaskType.PRACTICE,
          suggestedDayOffset: 2,
          dependsOnIndices: [3],
        },
        {
          title: 'Early milestone review & closure',
          description: 'Synthesize learnings well ahead of target date to lock in mastery.',
          estimatedDurationMinutes: 30,
          priority: TaskPriority.HIGH,
          taskType: TaskType.REVISION,
          suggestedDayOffset: 2,
          dependsOnIndices: [4],
        }
      );
    } else if (strategy.struggle === PrimaryStruggle.EXECUTIVE_DYSFUNCTION) {
      // EXECUTIVE_DYSFUNCTION strategy:
      // Highly granular subtask breakdown with explicit sequential dependency chain and clear single-action scopes
      tasks.push(
        {
          title: `Step 1: Gather and organize files for "${request.goalTitle}"`,
          description: 'Single action: locate syllabus, open editor/notebook, and create workspace.',
          estimatedDurationMinutes: 20,
          priority: TaskPriority.HIGH,
          taskType: TaskType.READING,
          suggestedDayOffset: 0,
          dependsOnIndices: [],
        },
        {
          title: 'Step 2: Read Section 1 and highlight key terms',
          description: 'Read first short section only and note definitions.',
          estimatedDurationMinutes: 25,
          priority: TaskPriority.HIGH,
          taskType: TaskType.STUDY,
          suggestedDayOffset: 0,
          dependsOnIndices: [0],
        },
        {
          title: 'Step 3: Read Section 2 and review examples',
          description: 'Read second section and inspect worked solutions.',
          estimatedDurationMinutes: 25,
          priority: TaskPriority.HIGH,
          taskType: TaskType.STUDY,
          suggestedDayOffset: 1,
          dependsOnIndices: [1],
        },
        {
          title: 'Step 4: Solve Practice Exercise #1',
          description: 'Focus exclusively on completing one single introductory problem.',
          estimatedDurationMinutes: 20,
          priority: TaskPriority.MEDIUM,
          taskType: TaskType.PRACTICE,
          suggestedDayOffset: 1,
          dependsOnIndices: [2],
        },
        {
          title: 'Step 5: Solve Practice Exercise #2 & #3',
          description: 'Work through the next two exercises step by step.',
          estimatedDurationMinutes: 30,
          priority: TaskPriority.MEDIUM,
          taskType: TaskType.PRACTICE,
          suggestedDayOffset: 2,
          dependsOnIndices: [3],
        },
        {
          title: 'Step 6: Review error log and clarify confusion points',
          description: 'Identify where mistakes occurred and write one-sentence corrections.',
          estimatedDurationMinutes: 25,
          priority: TaskPriority.HIGH,
          taskType: TaskType.REVISION,
          suggestedDayOffset: 2,
          dependsOnIndices: [4],
        },
        {
          title: 'Step 7: Final step-by-step summary checklist',
          description: 'Cross off all milestones on the checklist and archive completed notes.',
          estimatedDurationMinutes: 20,
          priority: TaskPriority.MEDIUM,
          taskType: TaskType.REVISION,
          suggestedDayOffset: 3,
          dependsOnIndices: [5],
        }
      );
    } else if (strategy.struggle === PrimaryStruggle.DEADLINE_ANXIETY) {
      // DEADLINE_ANXIETY strategy:
      // Buffer-padded schedule with visible slack cushion milestones
      tasks.push(
        {
          title: `Calm Kickoff: Structured plan review for "${request.goalTitle}"`,
          description: 'Low-stress setup and goal scoping with clear boundaries.',
          estimatedDurationMinutes: 40,
          priority: TaskPriority.HIGH,
          taskType: TaskType.READING,
          suggestedDayOffset: 0,
          dependsOnIndices: [],
        },
        {
          title: 'Core content study session (Part 1)',
          description: 'Focused chapter study without time pressure.',
          estimatedDurationMinutes: 60,
          priority: TaskPriority.HIGH,
          taskType: TaskType.STUDY,
          suggestedDayOffset: 1,
          dependsOnIndices: [0],
        },
        {
          title: 'Mid-goal breathing space & progress checkpoint',
          description: 'Visible slack buffer: review what is done, celebrate momentum, and de-stress.',
          estimatedDurationMinutes: 30,
          priority: TaskPriority.MEDIUM,
          taskType: TaskType.REVISION,
          suggestedDayOffset: 2,
          dependsOnIndices: [1],
        },
        {
          title: 'Guided practice & self-paced exercises',
          description: 'Comfortable practice session with solutions handbook available.',
          estimatedDurationMinutes: 60,
          priority: TaskPriority.HIGH,
          taskType: TaskType.PRACTICE,
          suggestedDayOffset: 3,
          dependsOnIndices: [2],
        },
        {
          title: 'Pre-deadline safety cushion & final review buffer',
          description: 'Visible cushion buffer: finalize all tasks with generous margin before the real deadline.',
          estimatedDurationMinutes: 45,
          priority: TaskPriority.HIGH,
          taskType: TaskType.REVISION,
          suggestedDayOffset: 4,
          dependsOnIndices: [3],
        }
      );
    } else if (strategy.struggle === PrimaryStruggle.INCONSISTENT_ENERGY) {
      // INCONSISTENT_ENERGY strategy:
      // Alternating high/low cognitive energy blocks for flexible pacing
      tasks.push(
        {
          title: `Low-Energy Skim: Resources and outlines for "${request.goalTitle}"`,
          description: 'Low cognitive load: organize materials, skim headers, and bookmark key sections.',
          estimatedDurationMinutes: 30,
          priority: TaskPriority.MEDIUM,
          taskType: TaskType.READING,
          suggestedDayOffset: 0,
          dependsOnIndices: [],
        },
        {
          title: 'High-Energy Deep Dive: Complex theory & mechanisms',
          description: 'Reserve for high stamina window: tackle challenging conceptual foundations.',
          estimatedDurationMinutes: 75,
          priority: TaskPriority.HIGH,
          taskType: TaskType.STUDY,
          suggestedDayOffset: 1,
          dependsOnIndices: [0],
        },
        {
          title: 'Low-Energy Spaced Review: Key formula flashcards',
          description: 'Lightweight recovery task: review definitions and quick flashcards.',
          estimatedDurationMinutes: 25,
          priority: TaskPriority.LOW,
          taskType: TaskType.FLASHCARDS,
          suggestedDayOffset: 2,
          dependsOnIndices: [1],
        },
        {
          title: 'High-Energy Problem Solving Sprint',
          description: 'Tackle rigorous practice exercises during your peak cognitive window.',
          estimatedDurationMinutes: 60,
          priority: TaskPriority.HIGH,
          taskType: TaskType.PRACTICE,
          suggestedDayOffset: 3,
          dependsOnIndices: [2],
        },
        {
          title: 'Flexible Wind-Down: Wrap up notes & synthesis',
          description: 'Gentle closing review that can be rescheduled or adapted as energy dictates.',
          estimatedDurationMinutes: 35,
          priority: TaskPriority.MEDIUM,
          taskType: TaskType.REVISION,
          suggestedDayOffset: 4,
          dependsOnIndices: [3],
        }
      );
    } else if (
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
