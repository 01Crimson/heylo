const BASE_URL = `${import.meta.env.VITE_API_BASE_URL ?? ''}/api/v1`;
const TIMEOUT_MS = 10_000;

interface ErrorBody {
  error: { code: string; message: string; request_id: string; fields?: Record<string, string> };
}

export class ApiError extends Error {
  readonly name = 'ApiError';
  constructor(
    message: string,
    readonly code: string,
    /** 0 when the server could not be reached at all. */
    readonly status: number,
    readonly fields: Record<string, string> = {},
    readonly requestId?: string,
  ) {
    super(message);
  }
}

function isErrorBody(value: unknown): value is ErrorBody {
  if (typeof value !== 'object' || value === null || !('error' in value)) return false;
  const { error } = value;
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    'message' in error &&
    typeof error.message === 'string'
  );
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** Statuses besides 2xx whose body is still a normal answer. */
  accept?: number[];
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, accept = [] } = options;
  let response: Response;
  try {
    response = await fetch(BASE_URL + path, {
      method,
      credentials: 'include',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new ApiError(
      'We can’t reach Heylo right now. Check your connection and try again.',
      'unreachable',
      0,
    );
  }

  const data: unknown = await response.json().catch(() => undefined);
  if (isErrorBody(data)) {
    const { message, code, fields, request_id } = data.error;
    throw new ApiError(message, code, response.status, fields, request_id);
  }
  if ((response.ok || accept.includes(response.status)) && data !== undefined) return data as T;
  if (response.status === 204) return undefined as T;

  // Not our error format, so a proxy answered on behalf of a server that is down.
  throw new ApiError('Heylo isn’t responding. Please try again.', 'bad_response', response.status);
}
