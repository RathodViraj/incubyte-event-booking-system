import type {
  ApiErrorDetail,
  ApiErrorResponse,
  ApiSuccessResponse,
} from '../types/api';
import { getAuthToken } from '../features/auth/authStorage';

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: number;
  public readonly details: ApiErrorDetail[];

  constructor(
    message: string,
    status: number,
    code: number,
    details: ApiErrorDetail[] = []
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

type UnauthorizedHandler = () => void;
type TokenRefreshHandler = () => Promise<string | null>;

let unauthorizedHandler: UnauthorizedHandler | null = null;
let tokenRefreshHandler: TokenRefreshHandler | null = null;
let activeRefreshPromise: Promise<string | null> | null = null;

export function setUnauthorizedHandler(
  handler: UnauthorizedHandler | null
): void {
  unauthorizedHandler = handler;
}

export function setTokenRefreshHandler(
  handler: TokenRefreshHandler | null
): void {
  tokenRefreshHandler = handler;
}

async function attemptTokenRefresh(): Promise<string | null> {
  if (!tokenRefreshHandler) {
    return null;
  }
  if (!activeRefreshPromise) {
    activeRefreshPromise = tokenRefreshHandler()
      .catch(() => null)
      .finally(() => {
        activeRefreshPromise = null;
      });
  }
  return activeRefreshPromise;
}

export function getApiBaseUrl(): string {
  const rawBaseUrl =
    import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:5000/api';
  return rawBaseUrl.replace(/\/+$/, '');
}

export function resolveAssetUrl(pathOrUrl: string): string {
  if (!pathOrUrl) {
    return '';
  }
  const trimmed = pathOrUrl.trim();
  if (
    /^https?:\/\//i.test(trimmed) ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('data:')
  ) {
    return trimmed;
  }
  if (trimmed.startsWith('//')) {
    return `https:${trimmed}`;
  }
  const baseUrl = getApiBaseUrl();
  const origin = baseUrl.replace(/\/api$/i, '');
  const normalized = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${origin}${normalized}`;
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  auth?: boolean;
  skipAuthRefresh?: boolean;
  signal?: AbortSignal;
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  return executeApiRequest<T>(path, options, false);
}

async function executeApiRequest<T>(
  path: string,
  options: ApiRequestOptions,
  hasRetriedAfterRefresh: boolean,
  overrideToken?: string
): Promise<T> {
  const {
    method = 'GET',
    body,
    headers = {},
    auth = true,
    skipAuthRefresh = false,
    signal,
  } = options;

  const isFormData =
    typeof FormData !== 'undefined' && body instanceof FormData;
  const requestHeaders = new Headers(headers);
  if (
    body !== undefined &&
    !isFormData &&
    !requestHeaders.has('Content-Type')
  ) {
    requestHeaders.set('Content-Type', 'application/json');
  }

  if (auth) {
    const token = overrideToken ?? getAuthToken();
    if (token) {
      requestHeaders.set('Authorization', `Bearer ${token}`);
    }
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${getApiBaseUrl()}${normalizedPath}`;

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: requestHeaders,
      body:
        body === undefined
          ? undefined
          : isFormData
            ? (body as FormData)
            : JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }
    throw new ApiClientError(
      'Unable to reach the server. Please check your connection and try again.',
      0,
      10004
    );
  }

  let parsedBody: ApiSuccessResponse<T> | ApiErrorResponse | null = null;
  try {
    parsedBody = (await response.json()) as
      ApiSuccessResponse<T> | ApiErrorResponse;
  } catch {
    parsedBody = null;
  }

  if (!response.ok) {
    if (
      response.status === 401 &&
      auth &&
      !skipAuthRefresh &&
      !hasRetriedAfterRefresh &&
      normalizedPath !== '/auth/refresh'
    ) {
      const refreshedToken = await attemptTokenRefresh();
      if (refreshedToken) {
        return executeApiRequest<T>(path, options, true, refreshedToken);
      }
    }

    if (response.status === 401 && auth && unauthorizedHandler) {
      unauthorizedHandler();
    }

    if (parsedBody && !parsedBody.success && parsedBody.error) {
      throw new ApiClientError(
        parsedBody.error.message || 'Request failed',
        response.status,
        parsedBody.error.code ?? response.status,
        parsedBody.error.details ?? []
      );
    }

    throw new ApiClientError(
      `Request failed with status ${response.status}`,
      response.status,
      response.status
    );
  }

  if (!parsedBody || !parsedBody.success) {
    throw new ApiClientError(
      'Unexpected response from server',
      response.status,
      10004
    );
  }

  return parsedBody.data;
}
