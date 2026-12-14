import { api, apiRequest, ApiError } from './generated/client.ts';
import type { ApiPath } from './generated/types.ts';

export { ApiError, apiRequest };
export type { ApiPath };

export const apiClient = {
  get: <TResponse>(path: ApiPath) => api.get<TResponse>(path),
  post: <TResponse, TBody = unknown>(path: ApiPath, body?: TBody) =>
    api.post<TResponse, TBody>(path, body),
  patch: <TResponse, TBody = unknown>(path: ApiPath, body?: TBody) =>
    api.patch<TResponse, TBody>(path, body),
  delete: <TResponse>(path: ApiPath) => api.delete<TResponse>(path),
};
