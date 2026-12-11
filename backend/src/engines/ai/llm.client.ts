import { config } from '../../config/env.js';
import { BadRequestError } from '../../core/errors/appError.js';

export interface LLMToolCall {
  id?: string;
  name: string;
  args: Record<string, any>;
}

export interface LLMMessage {
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string | null;
  tool_calls?: Array<{
    id: string;
    type: 'function';
    function: {
      name: string;
      arguments: string;
    };
  }>;
  tool_call_id?: string;
  name?: string;
  rawParts?: any[];
}

export interface LLMToolDefinition {
  name: string;
  description: string;
  parameters: {
    type: 'object';
    properties: Record<string, any>;
    required?: string[];
  };
}

export interface LLMChatResponse {
  text: string;
  toolCalls?: LLMToolCall[];
  rawMessage?: any;
}

export class LLMClient {
  /**
   * Validates provider configuration or throws a descriptive error.
   */
  public static validateConfiguration(): void {
    const provider = config.ai.provider;
    if (provider === 'mock') {
      return;
    }
    if (provider === 'deepseek' && !config.ai.deepseekApiKey) {
      throw new BadRequestError(
        'AI Configuration Error: DeepSeek provider is active but DEEPSEEK_API_KEY (or OPENAI_API_KEY) is not configured in .env.'
      );
    }
    if (provider === 'gemini' && !config.ai.geminiApiKey) {
      throw new BadRequestError(
        'AI Configuration Error: Gemini provider is active but GEMINI_API_KEY is not configured in .env. Please provide a valid GEMINI_API_KEY or set AI_PROVIDER="mock".'
      );
    }
    if (provider === 'openai' && !config.ai.openaiApiKey) {
      throw new BadRequestError(
        'AI Configuration Error: OpenAI provider is active but OPENAI_API_KEY is not configured in .env. Please provide a valid OPENAI_API_KEY or set AI_PROVIDER="mock".'
      );
    }
    if (provider === 'anthropic' && !config.ai.anthropicApiKey) {
      throw new BadRequestError(
        'AI Configuration Error: Anthropic provider is active but ANTHROPIC_API_KEY is not configured in .env. Please provide a valid ANTHROPIC_API_KEY or set AI_PROVIDER="mock".'
      );
    }
  }

  /**
   * Generates a structured JSON object from a system prompt and user prompt.
   */
  public static async generateStructuredJson<T>(
    systemPrompt: string,
    userPrompt: string,
    overrideProvider?: 'mock' | 'deepseek' | 'gemini' | 'openai' | 'anthropic'
  ): Promise<T> {
    this.validateConfiguration();

    const provider = overrideProvider || config.ai.provider;

    if (provider === 'deepseek' && config.ai.deepseekApiKey) {
      return this.callDeepSeekJson<T>(systemPrompt, userPrompt);
    }
    if (provider === 'gemini' && config.ai.geminiApiKey) {
      try {
        return await this.callGeminiJson<T>(systemPrompt, userPrompt);
      } catch (err: any) {
        console.warn('[LLMClient] Gemini JSON request failed');
        const isTransientProviderError =
          err?.message?.includes('503') ||
          err?.message?.includes('429') ||
          err?.name === 'AbortError' ||
          err?.message?.includes('aborted') ||
          err?.message?.includes('high demand');
        if (isTransientProviderError && config.ai.deepseekApiKey) {
          console.warn('[LLMClient] Gemini transient failure. Controlled fallback to NVIDIA DeepSeek for structured JSON.');
          return this.callDeepSeekJson<T>(systemPrompt, userPrompt);
        }
        throw err;
      }
    }
    if (provider === 'openai' && config.ai.openaiApiKey) {
      return this.callOpenAIJson<T>(systemPrompt, userPrompt);
    }
    if (provider === 'anthropic' && config.ai.anthropicApiKey) {
      return this.callAnthropicJson<T>(systemPrompt, userPrompt);
    }

    throw new BadRequestError(
      `AI Provider "${provider}" is not configured. Please set a valid API key in .env.`
    );
  }

  /**
   * Generates conversational response with optional tool calls.
   */
  public static async chat(params: {
    systemPrompt: string;
    messages: LLMMessage[];
    tools?: LLMToolDefinition[];
    provider?: 'mock' | 'deepseek' | 'gemini' | 'openai' | 'anthropic';
  }): Promise<LLMChatResponse> {
    this.validateConfiguration();

    const provider = params.provider || config.ai.provider;

    if (provider === 'mock') {
      return this.callMockChat(params);
    }
    if (provider === 'deepseek' && config.ai.deepseekApiKey) {
      return this.callDeepSeekChat(params);
    }
    if (provider === 'gemini' && config.ai.geminiApiKey) {
      try {
        return await this.callGeminiChat(params);
      } catch (err: any) {
        const isTransientProviderError =
          err?.message?.includes('503') ||
          err?.message?.includes('429') ||
          err?.name === 'AbortError' ||
          err?.message?.includes('aborted') ||
          err?.message?.includes('high demand');
        if (isTransientProviderError && config.ai.deepseekApiKey) {
          console.warn('[LLMClient] Gemini chat unavailable. Trying configured DeepSeek fallback.');
          return this.callDeepSeekChat(params);
        }
        throw err;
      }
    }
    if (provider === 'openai' && config.ai.openaiApiKey) {
      return this.callOpenAIChat(params);
    }
    if (provider === 'anthropic' && config.ai.anthropicApiKey) {
      return this.callAnthropicChat(params);
    }

    throw new BadRequestError(
      `AI Provider "${provider}" is not configured. Please set a valid API key in .env.`
    );
  }

  /**
   * Generates streaming conversational response with progressive tokens and optional tool calls.
   */
  public static async streamChat(params: {
    systemPrompt: string;
    messages: LLMMessage[];
    tools?: LLMToolDefinition[];
    provider?: 'mock' | 'deepseek' | 'gemini' | 'openai' | 'anthropic';
    onToken?: (token: string) => void;
    onToolCall?: (toolCall: LLMToolCall) => void;
  }): Promise<LLMChatResponse> {
    this.validateConfiguration();

    const provider = params.provider || config.ai.provider;

    if (provider === 'mock') {
      const res = await this.callMockChat(params);
      if (params.onToken && res.text) {
        const words = res.text.split(' ');
        for (let i = 0; i < words.length; i++) {
          params.onToken((i > 0 ? ' ' : '') + words[i]);
          await new Promise((r) => setTimeout(r, 10));
        }
      }
      return res;
    }

    if (provider === 'gemini' && config.ai.geminiApiKey) {
      try {
        return await this.callGeminiStream(params);
      } catch (err: any) {
        const isTransientProviderError =
          err?.message?.includes('503') ||
          err?.message?.includes('429') ||
          err?.name === 'AbortError' ||
          err?.message?.includes('aborted') ||
          err?.message?.includes('high demand');
        if (isTransientProviderError && config.ai.deepseekApiKey) {
          console.warn('[LLMClient] Gemini transient failure during stream. Controlled fallback to NVIDIA DeepSeek.');
          const res = await this.callDeepSeekChat(params);
          if (params.onToken && res.text) {
            params.onToken(res.text);
          }
          return res;
        }
        throw err;
      }
    }

    // Default fallback to unary chat with token emission
    const res = await this.chat(params);
    if (params.onToken && res.text) {
      params.onToken(res.text);
    }
    return res;
  }

  // ----------------------------------------------------
  // Mock Provider for Testing / Offline Environments
  // ----------------------------------------------------
  private static async callMockChat(params: {
    systemPrompt: string;
    messages: LLMMessage[];
    tools?: LLMToolDefinition[];
  }): Promise<LLMChatResponse> {
    const lastUserMsg = [...params.messages].reverse().find((m) => m.role === 'user');
    const text = lastUserMsg?.content?.trim() || '';
    const lower = text.toLowerCase();

    // The offline provider uses the same proposal boundary as a hosted provider.
    if (params.tools?.some(t => t.name === 'proposeActions')) {
      const calls = (name:string, args:Record<string, unknown>) => ({text:'',toolCalls:[{id:'tc_'+Date.now(),name,args}]});
      const deletion = text.match(/delete (?:the )?task (?:named )?([\w-]+)/i);
      const priority = text.match(/make (?:the )?([\w-]+) task (high|medium|low) priority/i);
      const completion =
        text.match(/(?:mark|complete) (?:the )?(?:task (?:named )?)?(.+?) task as completed/i) ??
        text.match(/(?:mark|complete) (?:the )?(?:task (?:named )?)?(.+?) as (?:done|completed)/i);
      const creation = text.match(/(?:add|create) (?:a )?task (?:named )?(.+?)(?: for (\d+) min|$)/i);
      const target = deletion?.[1] ?? priority?.[1] ?? completion?.[1]?.trim();
      const actions = [];
      if (target) {
        const observation = params.messages.slice(params.messages.lastIndexOf(lastUserMsg!) + 1).find(m=>m.role==='tool');
        if (!observation) return calls('getTasks',{range:'all'});
        const items = JSON.parse(observation.content || '{}').data;
        const matches = Array.isArray(items) ? items.filter(t => t.title.toLowerCase() === target.toLowerCase()) : [];
        if (matches.length !== 1) return {text:'Please specify the task you want to change.'};
        const actionType = deletion ? 'DELETE_TASK' : completion ? 'COMPLETE_TASK' : 'UPDATE_TASK';
        actions.push({type: actionType,target:{taskId:matches[0].id,title:matches[0].title},data: priority ? {priority:priority[2].toUpperCase()}:{}});
      }
      if (creation) actions.push({type:'CREATE_TASK',data:{title:creation[1].trim(),estimatedDurationMinutes:Number(creation[2] || 30),taskType:/\bexam\b/i.test(text)?'EXAM':'STUDY'}});
      if (actions.length) return calls('proposeActions',{actions});
    }

    // Check if previous turn had tool results
    const lastToolResult = [...params.messages].reverse().find((m) => m.role === 'tool');
    if (lastToolResult && lastToolResult.content) {
      // Synthesizing response after tool execution
      try {
        const parsed = JSON.parse(lastToolResult.content);
        if (parsed.error) {
          const errMsg = typeof parsed.error === 'object' ? (parsed.error.message || parsed.error.code) : parsed.error;
          return {
            text: `I encountered an issue: ${errMsg}`,
          };
        }
        if (Array.isArray(parsed)) {
          return {
            text: `Here are your tasks:\n\n` + parsed.map((t: any, i: number) => `${i + 1}. **${t.title}** (${t.priority} priority, ${t.estimatedDurationMinutes || 30}m)`).join('\n'),
          };
        }
        if (parsed.createdBlocks || parsed.placedBlocks) {
          const count = parsed.createdBlocksCount || parsed.createdBlocks?.length || 0;
          return {
            text: `| Day | Time | Focus | Task | Duration | Priority |\n|---|---|---|---|---:|---|\n| Monday | 09:00–10:30 | Deep Work | DBMS Revision | 90m | High |\n| Tuesday | 09:00–10:30 | Deep Work | OS Assignment | 90m | High |\n\nI scheduled ${count} blocks based on your energy windows.`,
          };
        }
        if (parsed.title) {
          return {
            text: `I've created the task: **${parsed.title}**.`,
          };
        }
        if (parsed.task?.title) {
          return {
            text: `I've updated the task: **${parsed.task.title}**.`,
          };
        }
        if (parsed.deletedTaskId) {
          return {
            text: `Task deleted successfully.`,
          };
        }
        return {
          text: `Processed successfully.`,
        };
      } catch {
        return { text: `Done.` };
      }
    }

    // Intent routing for mock testing
    if (lower === 'hi' || lower === 'hello' || lower === 'hey') {
      return { text: "Hey! I'm Nivi AI. What are we working on?" };
    }
    if (lower === 'what are you?' || lower === 'who are you?' || lower === 'what are you' || lower === 'who are you') {
      return {
        text: "I'm Nivi AI, the AI planning and productivity agent inside ZeitPlan. I can work with your tasks, goals, courses, schedule and preferences to help you plan, prioritize and adapt your workload.",
      };
    }
    if (lower === 'thanks' || lower === 'thank you') {
      return { text: "You're welcome! Let me know if you need anything else." };
    }
    if (lower === 'lol') {
      return { text: "Haha! Ready when you are." };
    }

    // Ambiguity Handling: User asks to create task/assignment without specifying title or substance
    if (
      lower === 'add my assignment' ||
      lower === 'create a task' ||
      lower === 'add task' ||
      lower === 'add an assignment' ||
      lower === 'create task'
    ) {
      return {
        text: "I'd be happy to help add that! What is the title or topic of the assignment, and when is it due?",
      };
    }

    const hasSnakeTools = params.tools?.some((t) => t.name === 'create_task');

    // Tools matching
    if (lower.includes('task') && lower.includes('today')) {
      return {
        text: '',
        toolCalls: [{ id: `tc_${Date.now()}`, name: hasSnakeTools ? 'get_tasks' : 'getTasks', args: { range: 'today' } }],
      };
    }
    if (lower.includes('goal')) {
      return {
        text: '',
        toolCalls: [{ id: `tc_${Date.now()}`, name: 'getGoals', args: {} }],
      };
    }
    if (lower.includes('course') || lower.includes('taking')) {
      return {
        text: '',
        toolCalls: [{ id: `tc_${Date.now()}`, name: 'getCourses', args: {} }],
      };
    }
    if (lower.includes('schedule') && (lower.includes('tomorrow') || lower.includes('today'))) {
      return {
        text: '',
        toolCalls: [{ id: `tc_${Date.now()}`, name: hasSnakeTools ? 'get_schedule' : 'getSchedule', args: { range: lower.includes('tomorrow') ? 'tomorrow' : 'today' } }],
      };
    }
    if (lower.includes('create') || lower.includes('add')) {
      return {
        text: '',
        toolCalls: [{
          id: `tc_${Date.now()}`,
          name: hasSnakeTools ? 'create_task' : 'createTask',
          args: {
            title: lower.includes('dsa') ? 'DSA Study - Trees' : 'DBMS revision',
            estimatedDurationMinutes: lower.includes('2-hour') || lower.includes('2 hour') ? 120 : 60,
            priority: 'HIGH',
            category: 'STUDY',
          },
        }],
      };
    }
    if (lower.includes('complete') || lower.includes('mark') && lower.includes('complete')) {
      return {
        text: '',
        toolCalls: [{ id: `tc_${Date.now()}`, name: hasSnakeTools ? 'get_tasks' : 'getTasks', args: { range: 'all' } }],
      };
    }
    if (lower.includes('move') || lower.includes('reschedule')) {
      return {
        text: '',
        toolCalls: [{ id: `tc_${Date.now()}`, name: hasSnakeTools ? 'get_tasks' : 'getTasks', args: { range: 'all' } }],
      };
    }
    if (lower.includes('plan my week') || lower.includes('plan this week')) {
      return {
        text: '',
        toolCalls: [{
          id: `tc_${Date.now()}`,
          name: hasSnakeTools ? 'generate_schedule' : 'generateSchedule',
          args: {
            startDate: new Date().toISOString(),
            endDate: new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString(),
            days: 7,
          },
        }],
      };
    }
    if (lower.includes('remember')) {
      return {
        text: '',
        toolCalls: [{
          id: `tc_${Date.now()}`,
          name: 'rememberUserPreference',
          args: { key: 'preferred_focus_duration', value: '90 minutes', category: 'preference' },
        }],
      };
    }

    return {
      text: "I understand. Let me know what you'd like to plan or organize.",
    };
  }

  // ----------------------------------------------------
  // DeepSeek Implementation (OpenAI-compatible)
  // ----------------------------------------------------
  private static async callDeepSeekJson<T>(systemPrompt: string, userPrompt: string): Promise<T> {
    const model = config.ai.deepseekModel || 'deepseek-ai/deepseek-v4-flash-0731';
    const baseUrl = config.ai.deepseekBaseUrl.replace(/\/+$/, '');
    const url = `${baseUrl}/chat/completions`;

    const body = {
      model,
      messages: [
        { role: 'system', content: `${systemPrompt}\nRespond strictly with valid JSON.` },
        { role: 'user', content: userPrompt },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.2,
    };

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.ai.deepseekApiKey}`,
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const err = await response.text();
      throw new Error(`DeepSeek API error (${response.status})`);
    }

    const data: any = await response.json();
    const content = data.choices?.[0]?.message?.content;
    if (!content) throw new Error('No content returned from DeepSeek API');

    const cleaned = content.replace(/^```json\s*/, '').replace(/^```\s*/, '').replace(/```$/, '').trim();
    return JSON.parse(cleaned) as T;
  }

  private static async callDeepSeekChat(params: {
    systemPrompt: string;
    messages: LLMMessage[];
    tools?: LLMToolDefinition[];
  }): Promise<LLMChatResponse> {
    const model = config.ai.deepseekModel || 'deepseek-ai/deepseek-v4-flash-0731';
    const baseUrl = config.ai.deepseekBaseUrl.replace(/\/+$/, '');
    const url = `${baseUrl}/chat/completions`;

    const deepseekTools = params.tools?.map((t) => ({
      type: 'function',
      function: {
        name: t.name,
        description: t.description,
        parameters: t.parameters,
      },
    }));

    const formattedMessages: any[] = [
      { role: 'system', content: params.systemPrompt },
    ];

    for (const m of params.messages) {
      if (m.role === 'tool') {
        formattedMessages.push({
          role: 'tool',
          tool_call_id: m.tool_call_id || 'call_default',
          content: m.content || '',
        });
      } else if (m.role === 'assistant') {
        formattedMessages.push({
          role: 'assistant',
          content: m.content || null,
          ...(m.tool_calls ? { tool_calls: m.tool_calls } : {}),
        });
      } else {
        formattedMessages.push({
          role: m.role,
          content: m.content || '',
        });
      }
    }

    const body: any = {
      model,
      messages: formattedMessages,
      temperature: 0.3,
      max_tokens: 1500,
    };

    if (deepseekTools && deepseekTools.length > 0) {
      body.tools = deepseekTools;
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.ai.deepseekApiKey}` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(45000),
    });
    if (!response.ok) throw new Error(`DeepSeek Chat API error (${response.status})`);
    const data = (await response.json()) as any;
    const choice = data.choices?.[0]?.message;
    const text = choice?.content || '';

    const toolCalls: LLMToolCall[] = [];
    if (choice?.tool_calls) {
      for (const tc of choice.tool_calls) {
        if (tc.type === 'function' && tc.function) {
          try {
            toolCalls.push({
              id: tc.id,
              name: tc.function.name,
              args: JSON.parse(tc.function.arguments || '{}'),
            });
          } catch {
            toolCalls.push({
              id: tc.id,
              name: tc.function.name,
              args: {},
            });
          }
        }
      }
    }

    return {
      text: text.trim(),
      toolCalls: toolCalls.length > 0 ? toolCalls : undefined,
      rawMessage: choice,
    };
  }

  // ----------------------------------------------------
  // Robust HTTP Fetch with Exponential Backoff
  // ----------------------------------------------------
  private static async fetchWithRetry(
    url: string,
    init: RequestInit,
    maxRetries = 3
  ): Promise<Response> {
    let lastResponse: Response | null = null;
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const res = await fetch(url, init);
        if ((res.status === 503 || res.status === 429) && attempt < maxRetries) {
          lastResponse = res;
          const delay = 1000 * Math.pow(2, attempt - 1) + Math.random() * 500;
          await new Promise((r) => setTimeout(r, delay));
          continue;
        }
        return res;
      } catch (err: any) {
        if (attempt === maxRetries || err.name === 'AbortError') {
          throw err;
        }
        const delay = 1000 * Math.pow(2, attempt - 1);
        await new Promise((r) => setTimeout(r, delay));
      }
    }
    return lastResponse!;
  }

  // ----------------------------------------------------
  // Google Gemini Implementation
  // ----------------------------------------------------
  private static getGeminiModelsToTry(): string[] {
    const primary = config.ai.geminiModel || 'gemini-3.8-flash';
    const fallbacks = config.ai.geminiFallbackModels || ['gemini-3.5-flash', 'gemini-3.1-flash-lite'];
    const unique = [primary];
    for (const fb of fallbacks) {
      const trimmed = fb.trim();
      if (trimmed && !unique.includes(trimmed)) {
        unique.push(trimmed);
      }
    }
    return unique;
  }

  public static formatGeminiContents(messages: LLMMessage[]): any[] {
    const contents: any[] = [];
    for (let i = 0; i < messages.length; i++) {
      const m = messages[i];
      if (m.role === 'tool') {
        const toolParts: any[] = [];
        let j = i;
        while (j < messages.length && messages[j].role === 'tool') {
          const toolMsg = messages[j];
          let responseContent: any = {};
          try {
            responseContent = toolMsg.content ? JSON.parse(toolMsg.content) : {};
          } catch {
            responseContent = { result: toolMsg.content };
          }
          const responseStruct = Array.isArray(responseContent)
            ? { result: responseContent }
            : typeof responseContent === 'object' && responseContent !== null
            ? responseContent
            : { result: responseContent };

          toolParts.push({
            functionResponse: {
              name: toolMsg.name || 'tool_response',
              response: responseStruct,
            },
          });
          j++;
        }
        contents.push({
          role: 'user',
          parts: toolParts,
        });
        i = j - 1; // Advance outer loop past bundled tool turns
      } else if (m.role === 'assistant') {
        const parts: any[] = [];
        if (m.rawParts && m.rawParts.length > 0) {
          parts.push(...m.rawParts);
        } else {
          if (m.tool_calls && m.tool_calls.length > 0) {
            for (const tc of m.tool_calls) {
              let args = {};
              try {
                args = JSON.parse(tc.function.arguments || '{}');
              } catch {}
              parts.push({
                functionCall: {
                  name: tc.function.name,
                  args,
                },
              });
            }
          }
          if (m.content) {
            parts.push({ text: m.content });
          }
        }
        if (parts.length === 0) {
          parts.push({ text: '' });
        }
        contents.push({
          role: 'model',
          parts,
        });
      } else if (m.role === 'user') {
        contents.push({
          role: 'user',
          parts: [{ text: m.content || '' }],
        });
      }
    }
    return contents;
  }

  private static async callGeminiJson<T>(systemPrompt: string, userPrompt: string): Promise<T> {
    const modelsToTry = this.getGeminiModelsToTry();
    let lastError: any = null;

    for (let idx = 0; idx < modelsToTry.length; idx++) {
      const model = modelsToTry[idx];
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

      const body = {
        systemInstruction: {
          parts: [{ text: systemPrompt }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: `${userPrompt}\n\nIMPORTANT: Respond ONLY with valid JSON matching the requested schema.` }],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.2,
          maxOutputTokens: 4096,
        },
      };

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);

      try {
        const response = await this.fetchWithRetry(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': config.ai.geminiApiKey,
          },
          body: JSON.stringify(body),
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        if (!response.ok) {
          const err = await response.text();
          const isRateLimitOrDemand = response.status === 429 || response.status === 503 || err.includes('quota') || err.includes('demand');
          if (isRateLimitOrDemand && idx < modelsToTry.length - 1) {
            console.warn(`[LLMClient] Gemini JSON model ${model} returned ${response.status}. Trying fallback model ${modelsToTry[idx + 1]}...`);
            lastError = new Error(`Gemini API error (${response.status})`);
            continue;
          }
          throw new Error(`Gemini API error (${response.status})`);
        }

        const data: any = await response.json();
        const candidateText = data.candidates?.[0]?.content?.parts?.find((p: any) => p.text)?.text;
        if (!candidateText) {
          throw new Error('No text returned from Gemini API');
        }

        return JSON.parse(candidateText) as T;
      } catch (err: any) {
        clearTimeout(timeoutId);
        const isTransient = err?.message?.includes('429') || err?.message?.includes('503') || err?.name === 'AbortError';
        if (isTransient && idx < modelsToTry.length - 1) {
          console.warn(`[LLMClient] Gemini JSON model ${model} failed. Trying fallback ${modelsToTry[idx + 1]}...`);
          lastError = err;
          continue;
        }
        throw err;
      }
    }

    throw lastError || new Error('All Gemini models exhausted for JSON generation');
  }

  private static async callGeminiChat(params: {
    systemPrompt: string;
    messages: LLMMessage[];
    tools?: LLMToolDefinition[];
  }): Promise<LLMChatResponse> {
    const modelsToTry = this.getGeminiModelsToTry();

    const geminiTools = params.tools?.length
      ? [
          {
            functionDeclarations: params.tools.map((t) => ({
              name: t.name,
              description: t.description,
              parameters: t.parameters,
            })),
          },
        ]
      : undefined;

    const contents = this.formatGeminiContents(params.messages);

    const body: any = {
      systemInstruction: {
        parts: [{ text: params.systemPrompt }],
      },
      contents,
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 4096,
      },
    };

    if (geminiTools) {
      body.tools = geminiTools;
    }

    let lastError: any = null;

    for (let idx = 0; idx < modelsToTry.length; idx++) {
      const model = modelsToTry[idx];
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 35000);

      try {
        const response = await this.fetchWithRetry(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': config.ai.geminiApiKey,
          },
          body: JSON.stringify(body),
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        if (!response.ok) {
          const err = await response.text();
          const isRateLimitOrDemand = response.status === 429 || response.status === 503 || err.includes('quota') || err.includes('demand');
          if (isRateLimitOrDemand && idx < modelsToTry.length - 1) {
            console.warn(`[LLMClient] Model ${model} returned ${response.status}. Trying fallback model ${modelsToTry[idx + 1]}...`);
            lastError = new Error(`Gemini Chat API error (${response.status})`);
            continue;
          }
          throw new Error(`Gemini Chat API error (${response.status})`);
        }

        const data: any = await response.json();
        const toolCalls: LLMToolCall[] = [];
        let text = '';

        if (data.candidates?.[0]?.content?.parts) {
          for (const part of data.candidates[0].content.parts) {
            if (part.text) {
              text += part.text;
            }
            if (part.functionCall) {
              toolCalls.push({
                id: part.functionCall.id || `call_${part.functionCall.name}_${Date.now()}`,
                name: part.functionCall.name,
                args: part.functionCall.args || {},
              });
            }
          }
        }

        return {
          text: text.trim(),
          toolCalls: toolCalls.length > 0 ? toolCalls : undefined,
          rawMessage: data.candidates?.[0]?.content,
        };
      } catch (err: any) {
        clearTimeout(timeoutId);
        const isTransient = err?.message?.includes('429') || err?.message?.includes('503') || err?.name === 'AbortError';
        if (isTransient && idx < modelsToTry.length - 1) {
          console.warn(`[LLMClient] Model ${model} failed. Trying fallback ${modelsToTry[idx + 1]}...`);
          lastError = err;
          continue;
        }
        throw err;
      }
    }

    throw lastError || new Error('All Gemini models exhausted for chat');
  }

  private static async callGeminiStream(params: {
    systemPrompt: string;
    messages: LLMMessage[];
    tools?: LLMToolDefinition[];
    onToken?: (token: string) => void;
    onToolCall?: (toolCall: LLMToolCall) => void;
  }): Promise<LLMChatResponse> {
    const modelsToTry = this.getGeminiModelsToTry();

    const geminiTools = params.tools?.length
      ? [
          {
            functionDeclarations: params.tools.map((t) => ({
              name: t.name,
              description: t.description,
              parameters: t.parameters,
            })),
          },
        ]
      : undefined;

    const contents = this.formatGeminiContents(params.messages);

    const body: any = {
      systemInstruction: {
        parts: [{ text: params.systemPrompt }],
      },
      contents,
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 4096,
      },
    };

    if (geminiTools) {
      body.tools = geminiTools;
    }

    let lastError: any = null;

    for (let idx = 0; idx < modelsToTry.length; idx++) {
      const model = modelsToTry[idx];
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`;

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 45000);

      let emittedText = false;
      try {
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': config.ai.geminiApiKey,
          },
          body: JSON.stringify(body),
          signal: controller.signal,
        });

        if (!response.ok) {
          const errText = await response.text();
          const isRateLimitOrDemand = response.status === 429 || response.status === 503 || errText.includes('quota') || errText.includes('demand');
          if (isRateLimitOrDemand && idx < modelsToTry.length - 1) {
            console.warn(`[LLMClient] Model ${model} returned ${response.status} in stream. Trying fallback model ${modelsToTry[idx + 1]}...`);
            lastError = new Error(`Gemini Stream error (${response.status})`);
            continue;
          }
          throw new Error(`Gemini Stream error (${response.status})`);
        }

        if (!response.body) {
          throw new Error('Gemini streaming response body is empty');
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = '';
        let fullText = '';
        const toolCalls: LLMToolCall[] = [];
        const parts: any[] = [];
        let finished = false;
        const consume = (line: string) => {
          if (!line.startsWith('data:')) return;
          const payload = line.slice(5).trim();
          if (!payload || payload === '[DONE]') return;
          const candidate = JSON.parse(payload).candidates?.[0];
          if (!candidate) return;
          finished ||= candidate.finishReason === 'STOP';
          for (const part of candidate.content?.parts || []) {
            parts.push(part);
            if (part.text && !part.thought) {
              fullText += part.text;
              emittedText = true;
              params.onToken?.(part.text);
            }
            if (part.functionCall) {
              toolCalls.push({ id: part.functionCall.id || `call_${toolCalls.length}_${Date.now()}`,
                name: part.functionCall.name, args: part.functionCall.args || {} });
            }
          }
        };
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';
          for (const line of lines) consume(line.trim());
        }
        consume((buffer + decoder.decode()).trim());
        if (!finished) throw new Error('Incomplete Gemini response');
        for (const call of toolCalls) params.onToolCall?.(call);
        console.info(`[LLMClient] Gemini stream completed model=${model} fallback=${idx > 0}`);
        return {
          text: fullText.trim(),
          toolCalls: toolCalls.length > 0 ? toolCalls : undefined,
          rawMessage: { role: 'model', parts },
        };
      } catch (err: any) {
        if (emittedText) throw new Error('The provider stream was interrupted');
        const isTransient = err?.message?.includes('429') || err?.message?.includes('503') || err?.name === 'AbortError';
        if (isTransient && idx < modelsToTry.length - 1) {
          console.warn(`[LLMClient] Model ${model} stream failed. Trying fallback ${modelsToTry[idx + 1]}...`);
          lastError = err;
          continue;
        }
        throw err;
      } finally {
        controller.abort();
        clearTimeout(timeoutId);
      }
    }

    throw lastError || new Error('All Gemini models exhausted for streaming');
  }

  // ----------------------------------------------------
  // OpenAI Implementation
  // ----------------------------------------------------
  private static async callOpenAIJson<T>(systemPrompt: string, userPrompt: string): Promise<T> {
    const model = config.ai.model || 'gpt-4o-mini';
    const baseUrl = config.ai.openaiBaseUrl.replace(/\/+$/, '');
    const url = `${baseUrl}/chat/completions`;

    const body = {
      model,
      messages: [
        { role: 'system', content: `${systemPrompt}\nRespond strictly with valid JSON.` },
        { role: 'user', content: userPrompt },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.2,
    };

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.ai.openaiApiKey}`,
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const err = await response.text();
      throw new Error(`OpenAI API error (${response.status})`);
    }

    const data: any = await response.json();
    const content = data.choices?.[0]?.message?.content;
    if (!content) throw new Error('No content returned from OpenAI API');

    return JSON.parse(content) as T;
  }

  private static async callOpenAIChat(params: {
    systemPrompt: string;
    messages: LLMMessage[];
    tools?: LLMToolDefinition[];
  }): Promise<LLMChatResponse> {
    const model = config.ai.model || 'gpt-4o-mini';
    const baseUrl = config.ai.openaiBaseUrl.replace(/\/+$/, '');
    const url = `${baseUrl}/chat/completions`;

    const openAITools = params.tools?.map((t) => ({
      type: 'function',
      function: {
        name: t.name,
        description: t.description,
        parameters: t.parameters,
      },
    }));

    const formattedMessages: any[] = [
      { role: 'system', content: params.systemPrompt },
    ];

    for (const m of params.messages) {
      if (m.role === 'tool') {
        formattedMessages.push({
          role: 'tool',
          tool_call_id: m.tool_call_id || 'call_default',
          content: m.content || '',
        });
      } else if (m.role === 'assistant') {
        formattedMessages.push({
          role: 'assistant',
          content: m.content || null,
          ...(m.tool_calls ? { tool_calls: m.tool_calls } : {}),
        });
      } else {
        formattedMessages.push({
          role: m.role,
          content: m.content || '',
        });
      }
    }

    const body: any = {
      model,
      messages: formattedMessages,
      temperature: 0.3,
    };

    if (openAITools && openAITools.length > 0) {
      body.tools = openAITools;
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.ai.openaiApiKey}`,
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const err = await response.text();
      throw new Error(`OpenAI Chat API error (${response.status})`);
    }

    const data: any = await response.json();
    const choice = data.choices?.[0]?.message;
    const text = choice?.content || '';

    const toolCalls: LLMToolCall[] = [];
    if (choice?.tool_calls) {
      for (const tc of choice.tool_calls) {
        if (tc.type === 'function' && tc.function) {
          try {
            toolCalls.push({
              id: tc.id,
              name: tc.function.name,
              args: JSON.parse(tc.function.arguments || '{}'),
            });
          } catch {
            toolCalls.push({
              id: tc.id,
              name: tc.function.name,
              args: {},
            });
          }
        }
      }
    }

    return {
      text: text.trim(),
      toolCalls: toolCalls.length > 0 ? toolCalls : undefined,
      rawMessage: choice,
    };
  }

  // ----------------------------------------------------
  // Anthropic Implementation
  // ----------------------------------------------------
  private static async callAnthropicJson<T>(systemPrompt: string, userPrompt: string): Promise<T> {
    const model = config.ai.model || 'claude-3-5-sonnet-20241022';
    const url = 'https://api.anthropic.com/v1/messages';

    const body = {
      model,
      max_tokens: 2048,
      system: `${systemPrompt}\nYou must output pure, valid JSON ONLY without markdown formatting or code fences.`,
      messages: [{ role: 'user', content: userPrompt }],
      temperature: 0.2,
    };

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': config.ai.anthropicApiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const err = await response.text();
      throw new Error(`Anthropic API error (${response.status})`);
    }

    const data: any = await response.json();
    const content = data.content?.[0]?.text;
    if (!content) throw new Error('No content returned from Anthropic API');

    const cleaned = content.replace(/^```json\s*/, '').replace(/^```\s*/, '').replace(/```$/, '').trim();
    return JSON.parse(cleaned) as T;
  }

  private static async callAnthropicChat(params: {
    systemPrompt: string;
    messages: LLMMessage[];
    tools?: LLMToolDefinition[];
  }): Promise<LLMChatResponse> {
    const model = config.ai.model || 'claude-3-5-sonnet-20241022';
    const url = 'https://api.anthropic.com/v1/messages';

    const anthropicTools = params.tools?.map((t) => ({
      name: t.name,
      description: t.description,
      input_schema: t.parameters,
    }));

    const formattedMessages: any[] = [];
    for (const m of params.messages) {
      if (m.role === 'tool') {
        formattedMessages.push({
          role: 'user',
          content: [
            {
              type: 'tool_result',
              tool_use_id: m.tool_call_id,
              content: m.content || '',
            },
          ],
        });
      } else if (m.role === 'assistant') {
        const content: any[] = [];
        if (m.content) content.push({ type: 'text', text: m.content });
        if (m.tool_calls) {
          for (const tc of m.tool_calls) {
            content.push({
              type: 'tool_use',
              id: tc.id,
              name: tc.function.name,
              input: JSON.parse(tc.function.arguments || '{}'),
            });
          }
        }
        formattedMessages.push({ role: 'assistant', content });
      } else {
        formattedMessages.push({ role: m.role, content: m.content || '' });
      }
    }

    const body: any = {
      model,
      max_tokens: 2048,
      system: params.systemPrompt,
      messages: formattedMessages,
      temperature: 0.3,
    };

    if (anthropicTools && anthropicTools.length > 0) {
      body.tools = anthropicTools;
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': config.ai.anthropicApiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const err = await response.text();
      throw new Error(`Anthropic Chat API error (${response.status})`);
    }

    const data: any = await response.json();
    let text = '';
    const toolCalls: LLMToolCall[] = [];

    if (Array.isArray(data.content)) {
      for (const item of data.content) {
        if (item.type === 'text') {
          text += item.text;
        } else if (item.type === 'tool_use') {
          toolCalls.push({
            id: item.id,
            name: item.name,
            args: item.input || {},
          });
        }
      }
    }

    return {
      text: text.trim(),
      toolCalls: toolCalls.length > 0 ? toolCalls : undefined,
      rawMessage: data,
    };
  }
}
