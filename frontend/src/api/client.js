/**
 * Thin wrapper around fetch for talking to the backend API:
 * JSON in/out, bearer-token auth, query strings and uniform errors.
 */
const BASE_URL = import.meta.env.VITE_API_URL ?? '';

let authToken = null;
let unauthorizedHandler = null;

/** Error thrown for any non-2xx API response. */
export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

export const setAuthToken = (token) => {
  authToken = token;
};

/** Registers a callback invoked when the API rejects our token (401). */
export const onUnauthorized = (handler) => {
  unauthorizedHandler = handler;
};

const toQueryString = (query = {}) => {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') params.append(key, value);
  });
  const qs = params.toString();
  return qs ? `?${qs}` : '';
};

export async function apiRequest(path, { method = 'GET', body, query } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  let response;
  try {
    response = await fetch(`${BASE_URL}${path}${toQueryString(query)}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Could not reach the server. Please check your connection and try again.', 0);
  }

  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401 && unauthorizedHandler) unauthorizedHandler();
    throw new ApiError(data.error || 'Something went wrong', response.status, data.details);
  }
  return data;
}
