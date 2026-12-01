import { API_BASE_URL } from '../../config';

const SERVER_UNREACHABLE = "Can't reach the server. Check that the backend is running.";

// An error response from the API: the server's message plus any per-field problems.
export class ApiError extends Error {
  readonly status: number;
  readonly errors: string[];

  constructor(status: number, message: string, errors: string[] = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
  }
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  // Sent as JSON. A File or Blob (an upload) is sent as it is, labelled with its own type.
  body?: unknown;
  // Set by the login/register/logout calls: a 401 there means bad credentials, not an expired session.
  skipRefresh?: boolean;
};

let sessionExpiredHandler: () => void = () => {};

// The auth feature registers what happens when a session can't be renewed (it logs the user out).
export const onSessionExpired = (handler: () => void) => {
  sessionExpiredHandler = handler;
};

// When several requests find an expired access token at once, they share one refresh call.
let refreshInFlight: Promise<boolean> | null = null;

const refreshSession = (): Promise<boolean> => {
  refreshInFlight ??= fetch(`${API_BASE_URL}/auth/refresh`, { method: 'POST', credentials: 'include' })
    .then((res) => res.ok)
    .catch(() => false)
    .finally(() => {
      refreshInFlight = null;
    });
  return refreshInFlight;
};

// The request body and the Content-Type that describes it.
function encodeBody(body: unknown): Pick<RequestInit, 'headers' | 'body'> {
  if (body === undefined) return {};
  if (body instanceof Blob) return { headers: { 'Content-Type': body.type || 'application/octet-stream' }, body };
  return { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
}

// Every API call goes through here. Resolves with the response's `data` field.
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, skipRefresh = false } = options;

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, { method, credentials: 'include', ...encodeBody(body) });
  } catch {
    throw new ApiError(0, SERVER_UNREACHABLE);
  }

  // The access token expired: get a new one with the refresh token, then try once more.
  if (res.status === 401 && !skipRefresh) {
    if (await refreshSession()) {
      return apiRequest<T>(path, { ...options, skipRefresh: true });
    }
    sessionExpiredHandler();
  }

  const json = await res.json().catch(() => null);
  if (!res.ok) {
    // No JSON body means the request never reached our API (for example the backend is down).
    if (!json) throw new ApiError(res.status, SERVER_UNREACHABLE);
    throw new ApiError(res.status, json.message ?? 'Something went wrong', json.errors ?? []);
  }
  return json.data as T;
}
