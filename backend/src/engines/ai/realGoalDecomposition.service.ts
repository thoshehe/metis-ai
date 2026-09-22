import { TaskPriority, TaskType, TaskCategory } from '@prisma/client';
import {
  IGoalDecompositionProvider,
  GoalDecompositionRequest,
  GoalDecompositionResult,
} from './goalDecomposition.interface.js';
import { LLMClient } from './llm.client.js';

export class RealGoalDecompositionProvider implements IGoalDecompositionProvider {
  public async decomposeGoal(request: GoalDecompositionRequest): Promise<GoalDecompositionResult> {
    const systemPrompt = `You are ZeitPlan's Adaptive AI Goal Decomposition Engine.
Your role is to take a high-level goal or academic objective and decompose it into 3 to 6 structured, actionable, and realistically timeboxed tasks.

You must personalize the task distribution according to the user's specific context:
- Target Deadline: ${request.targetDate ? new Date(request.targetDate).toDateString() : 'Flexible'}
- User Energy Profile: ${request.userContext?.energyPattern || 'MORNING_BIRD'}
- User Planning Struggle: ${request.userContext?.primaryStruggle || 'None'}
- Course Context: ${request.userContext?.courseName || 'None'} ${
      request.userContext?.courseExamDate
        ? `(Exam on ${new Date(request.userContext.courseExamDate).toDateString()})`
        : ''
    }
- Work Hours / Daily Rhythm: ${request.userContext?.workHours || '09:00 - 17:30'}

STRUGGLE-SPECIFIC ADAPTATIONS:
- PROCRASTINATION: Provide smaller front-loaded tasks, starting with a 15-20 min low-friction starter milestone and shorter duration blocks.
- EXECUTIVE_DYSFUNCTION: Provide a highly granular subtask breakdown with single-action scopes and strict sequential dependencies.
- DEADLINE_ANXIETY: Include buffer-padded schedule milestones with explicit slack and progress checkpoints.
- INCONSISTENT_ENERGY: Alternate low-energy and high-energy tasks for stamina flexibility.

RULES:
1. Each task must have a clear, active title.
2. estimatedDurationMinutes should be realistic for deep work (25-120 minutes).
3. priority must be one of: "LOW", "MEDIUM", "HIGH", "URGENT".
4. taskType must be one of: "STUDY", "PRACTICE", "READING", "FLASHCARDS", "ASSIGNMENT", "REVISION", "GENERAL".
5. category must be one of: "STUDY", "ASSIGNMENT", "PROJECT", "PERSONAL", "WORK", "OTHER".
6. dependsOnIndices is an array of 0-based indices of earlier prerequisite tasks in this list that must precede this task (e.g., [0]). Must be acyclic.
7. suggestedDayOffset is a 0-indexed integer spacing out the tasks before the deadline.
8. The summary must explain the personalized pacing rationale.

You MUST respond strictly with a JSON object matching this schema:
{
  "summary": "String explaining how the plan is tailored to user deadlines and energy peaks",
  "tasks": [
    {
      "title": "String",
      "description": "String",
      "estimatedDurationMinutes": 45,
      "priority": "HIGH",
      "taskType": "STUDY",
      "category": "STUDY",
      "suggestedDayOffset": 0,
      "dependsOnIndices": []
    }
  ],
  "estimatedTotalHours": 4.5,
  "recommendedPace": "String recommendation (e.g. 1-2 focused blocks per day)"
}`;

    const userPrompt = `Please decompose this goal into structured milestones:
Goal Title: "${request.goalTitle}"
${request.goalDescription ? `Goal Description: "${request.goalDescription}"` : ''}
${request.targetDate ? `Target Completion Date: ${new Date(request.targetDate).toISOString()}` : ''}`;

    const result = await LLMClient.generateStructuredJson<GoalDecompositionResult>(
      systemPrompt,
      userPrompt
    );

    // Validate and sanitize response fields
    const validPriorities: TaskPriority[] = [
      TaskPriority.LOW,
      TaskPriority.MEDIUM,
      TaskPriority.HIGH,
      TaskPriority.URGENT,
    ];
    const validTaskTypes: TaskType[] = [
      TaskType.STUDY,
      TaskType.PRACTICE,
      TaskType.READING,
      TaskType.FLASHCARDS,
      TaskType.ASSIGNMENT,
      TaskType.REVISION,
      TaskType.GENERAL,
      TaskType.EXAM,
    ];
    const validCategories: TaskCategory[] = [
      TaskCategory.STUDY,
      TaskCategory.ASSIGNMENT,
      TaskCategory.PROJECT,
      TaskCategory.PERSONAL,
      TaskCategory.WORK,
      TaskCategory.OTHER,
    ];

    const sanitizedTasks = (result.tasks || []).map((t, idx) => {
      // Sanitize dependency indices: must be numbers, within bounds, and not self-referencing
      const rawIndices = Array.isArray(t.dependsOnIndices) ? t.dependsOnIndices : [];
      const validIndices = rawIndices
        .map((n) => Number(n))
        .filter((n) => !isNaN(n) && n >= 0 && n < (result.tasks?.length || 0) && n !== idx);

      return {
        title: t.title || `Milestone ${idx + 1} for ${request.goalTitle}`,
        description: t.description || undefined,
        estimatedDurationMinutes: Number(t.estimatedDurationMinutes) || 45,
        priority: validPriorities.includes(t.priority as any) ? t.priority : TaskPriority.MEDIUM,
        taskType: validTaskTypes.includes(t.taskType as any) ? t.taskType : TaskType.STUDY,
        category: validCategories.includes(t.category as any) ? t.category : TaskCategory.STUDY,
        suggestedDayOffset: typeof t.suggestedDayOffset === 'number' ? t.suggestedDayOffset : idx,
        dependsOnIndices: validIndices,
      };
    });

    const totalMinutes = sanitizedTasks.reduce((sum, t) => sum + t.estimatedDurationMinutes, 0);
    const totalHours = Math.round((totalMinutes / 60) * 10) / 10;

    return {
      summary:
        result.summary ||
        `Decomposed "${request.goalTitle}" into ${sanitizedTasks.length} focused tasks tailored to your energy pattern and deadlines.`,
      tasks: sanitizedTasks,
      estimatedTotalHours: result.estimatedTotalHours || totalHours,
      recommendedPace:
        result.recommendedPace ||
        '1-2 focused study blocks during your peak energy hours.',
    };
  }
}
