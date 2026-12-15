// Generated from openapi.json by `npm run generate:api`. Do not edit.

import type { ApiPath } from './types.ts';

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = 'ApiError';
  }
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, string>;
  signal?: AbortSignal;
}

export async function apiRequest<TResponse>(
  path: ApiPath,
  options: ApiRequestOptions = {},
): Promise<TResponse> {
  const { body, method = 'GET', query, signal } = options;
  const queryString = query ? `?${new URLSearchParams(query)}` : '';
  const response = await fetch(`/api${path}${queryString}`, {
    method,
    credentials: 'same-origin',
    signal,
    headers:
      body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    try {
      const payload = (await response.json()) as { message?: string | string[] };
      if (payload.message) {
        message = Array.isArray(payload.message)
          ? payload.message.join(', ')
          : payload.message;
      }
    } catch {
      // Non-JSON error responses keep the generic message.
    }
    throw new ApiError(response.status, message);
  }

  if (response.status === 204) {
    return undefined as TResponse;
  }
  return (await response.json()) as TResponse;
}

export const api = {
  get: <TResponse>(path: ApiPath, query?: Record<string, string>) =>
    apiRequest<TResponse>(path, { query }),
  post: <TResponse, TBody = unknown>(path: ApiPath, body?: TBody) =>
    apiRequest<TResponse>(path, { method: 'POST', body }),
  patch: <TResponse, TBody = unknown>(path: ApiPath, body?: TBody) =>
    apiRequest<TResponse>(path, { method: 'PATCH', body }),
  delete: <TResponse>(path: ApiPath) =>
    apiRequest<TResponse>(path, { method: 'DELETE' }),
};
