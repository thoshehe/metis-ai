import { ApiResponse } from '../types';

const API_BASE_URL = '/api/v1';

class ApiClient {
  private getHeaders(): HeadersInit {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    const token = localStorage.getItem('zeitplan_access_token');
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
  }

  public async request<T>(
    endpoint: string,
    options: RequestInit = {},
    _mockFallback?: T
  ): Promise<T> {
    const url = endpoint.startsWith('http') ? endpoint : `${API_BASE_URL}${endpoint}`;
    try {
      const response = await fetch(url, {
        ...options,
        headers: {
          ...this.getHeaders(),
          ...options.headers,
        },
      });

      if (response.status === 401 && !endpoint.includes('/auth/')) {
        const refreshToken = localStorage.getItem('zeitplan_refresh_token');
        if (refreshToken) {
          try {
            const refreshRes = await fetch(`${API_BASE_URL}/auth/refresh`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ refreshToken }),
            });
            if (refreshRes.ok) {
              const refreshJson = await refreshRes.json();
              if (localStorage.getItem('zeitplan_refresh_token') !== refreshToken) throw new Error('Session changed');
              if (refreshJson.data?.tokens) {
                localStorage.setItem('zeitplan_access_token', refreshJson.data.tokens.accessToken);
                localStorage.setItem('zeitplan_refresh_token', refreshJson.data.tokens.refreshToken);
                const retryResponse = await fetch(url, {
                  ...options,
                  headers: {
                    ...this.getHeaders(),
                    ...options.headers,
                  },
                });
                if (retryResponse.ok) {
                  const retryJson: ApiResponse<T> = await retryResponse.json();
                  return retryJson.data !== undefined ? retryJson.data : (retryJson as unknown as T);
                }
              }
            }
          } catch {
            // refresh failed
          }
        }
        if (localStorage.getItem('zeitplan_refresh_token') !== refreshToken) throw new Error('Session changed');
        localStorage.removeItem('zeitplan_access_token');
        localStorage.removeItem('zeitplan_refresh_token');
      }

      if (!response.ok) {
        let errJson: any = null;
        try {
          errJson = await response.json();
        } catch {
          // ignore
        }
        const errorMsg =
          (typeof errJson?.error === 'object' && errJson?.error?.message) ||
          (typeof errJson?.error === 'string' && errJson.error) ||
          errJson?.message ||
          `Request failed with status ${response.status}`;
        throw new Error(errorMsg);
      }

      const json: ApiResponse<T> = await response.json();
      if (json.data !== undefined) {
        return json.data;
      }
      return json as unknown as T;
    } catch (err: unknown) {
      console.warn(`[API] fetch to ${endpoint} failed:`, err);
      throw err;
    }
  }

  public get<T>(endpoint: string, _mockFallback?: T): Promise<T> {
    return this.request<T>(endpoint, { method: 'GET' }, _mockFallback);
  }

  public post<T>(endpoint: string, body?: unknown, _mockFallback?: T): Promise<T> {
    return this.request<T>(
      endpoint,
      {
        method: 'POST',
        body: body ? JSON.stringify(body) : undefined,
      },
      _mockFallback
    );
  }

  public put<T>(endpoint: string, body?: unknown, _mockFallback?: T): Promise<T> {
    return this.request<T>(
      endpoint,
      {
        method: 'PUT',
        body: body ? JSON.stringify(body) : undefined,
      },
      _mockFallback
    );
  }

  public patch<T>(endpoint: string, body?: unknown, _mockFallback?: T): Promise<T> {
    return this.request<T>(
      endpoint,
      {
        method: 'PATCH',
        body: body ? JSON.stringify(body) : undefined,
      },
      _mockFallback
    );
  }

  public delete<T>(endpoint: string, _mockFallback?: T): Promise<T> {
    return this.request<T>(endpoint, { method: 'DELETE' }, _mockFallback);
  }

  public async stream(
    endpoint: string,
    body: unknown,
    callbacks: {
      onStatus?: (status: string) => void;
      onToken?: (token: string) => void;
      onActionCard?: (actionCard: any) => void;
      onArtifact?: (artifact: any) => void;
      onDone?: (data: any) => void;
      onError?: (error: Error) => void;
    }
  ): Promise<void> {
    const url = endpoint.startsWith('http') ? endpoint : `${API_BASE_URL}${endpoint}`;
    const token = localStorage.getItem('zeitplan_access_token');
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      let errorMsg = `Stream request failed (${response.status})`;
      try {
        const errJson = await response.json();
        errorMsg = errJson.message || errJson.error?.message || errorMsg;
      } catch {}
      const err = new Error(errorMsg);
      callbacks.onError?.(err);
      throw err;
    }

    if (!response.body) {
      throw new Error('Response body is empty');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let completed = false;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split('\n\n');
      buffer = parts.pop() || '';

      for (const part of parts) {
        const lines = part.split('\n');
        let eventType = 'message';
        let dataStr = '';

        for (const line of lines) {
          if (line.startsWith('event:')) {
            eventType = line.slice(6).trim();
          } else if (line.startsWith('data:')) {
            dataStr = line.slice(5).trim();
          }
        }

        if (!dataStr) continue;

        try {
          const parsed = JSON.parse(dataStr);
          if (eventType === 'status') {
            callbacks.onStatus?.(parsed.status);
          } else if (eventType === 'token') {
            callbacks.onToken?.(parsed.token);
          } else if (eventType === 'actionCard') {
            callbacks.onActionCard?.(parsed.actionCard);
          } else if (eventType === 'artifact') {
            callbacks.onArtifact?.(parsed.artifact);
          } else if (eventType === 'done') {
            completed = true;
            callbacks.onDone?.(parsed);
          } else if (eventType === 'error') {
            callbacks.onError?.(new Error(parsed.error || 'Server stream error'));
          }
        } catch {
          // Ignore partial parse
        }
      }
    }
    if (!completed) throw new Error('Connection closed before acknowledgment.');
  }
}

export const api = new ApiClient();
