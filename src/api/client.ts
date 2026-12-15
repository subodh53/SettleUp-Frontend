import { api, apiRequest, ApiError } from './generated/client.ts';
import type { ApiPath } from './generated/types.ts';

export { ApiError, apiRequest };
export type { ApiPath };

export const apiClient = {
  get: <TResponse>(path: ApiPath, query?: Record<string, string>) =>
    api.get<TResponse>(path, query),
  getById: <TResponse>(
    template: ApiPath,
    id: string,
    query?: Record<string, string>,
  ) =>
    api.get<TResponse>(
      template.replace('{id}', encodeURIComponent(id)) as ApiPath,
      query,
    ),
  post: <TResponse, TBody = unknown>(path: ApiPath, body?: TBody) =>
    api.post<TResponse, TBody>(path, body),
  patch: <TResponse, TBody = unknown>(path: ApiPath, body?: TBody) =>
    api.patch<TResponse, TBody>(path, body),
  delete: <TResponse>(path: ApiPath) => api.delete<TResponse>(path),
};
