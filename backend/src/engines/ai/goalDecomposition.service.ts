import { config } from '../../config/env.js';
import {
  IGoalDecompositionProvider,
  GoalDecompositionRequest,
  GoalDecompositionResult,
} from './goalDecomposition.interface.js';
import { MockGoalDecompositionProvider } from './mockGoalDecomposition.service.js';
import { RealGoalDecompositionProvider } from './realGoalDecomposition.service.js';

export class GoalDecompositionService {
  private static mockProvider: IGoalDecompositionProvider = new MockGoalDecompositionProvider();
  private static realProvider: IGoalDecompositionProvider = new RealGoalDecompositionProvider();
  private static customProvider: IGoalDecompositionProvider | null = null;

  /**
   * Set a custom provider if needed.
   */
  public static setProvider(provider: IGoalDecompositionProvider): void {
    this.customProvider = provider;
  }

  /**
   * Decomposes a goal into structured tasks.
   * If AI_PROVIDER is "mock", uses the heuristic mock provider.
   * Otherwise, calls the real LLM provider (Gemini, OpenAI, Anthropic).
   */
  public static async decomposeGoal(
    request: GoalDecompositionRequest
  ): Promise<GoalDecompositionResult> {
    if (this.customProvider) {
      return this.customProvider.decomposeGoal(request);
    }

    if (config.ai.provider === 'mock') {
      return this.mockProvider.decomposeGoal(request);
    }

    try {
      return await this.realProvider.decomposeGoal(request);
    } catch (err: any) {
      console.warn('[GoalDecompositionService] Real LLM provider failed, using heuristic decomposition:', err.message || err);
      return this.mockProvider.decomposeGoal(request);
    }
  }
}
