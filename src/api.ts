const TOKEN_KEY = 'wms-token'
const TIMEOUT_MS = 15000

// sessionStorage: the login survives a reload but not closing the tab.
export const tokenStore = {
  get: () => sessionStorage.getItem(TOKEN_KEY),
  set: (token: string) => sessionStorage.setItem(TOKEN_KEY, token),
  clear: () => sessionStorage.removeItem(TOKEN_KEY),
}

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

let onUnauthorized = () => {}
export const setUnauthorizedHandler = (handler: () => void) => {
  onUnauthorized = handler
}

/** Turns a DRF error body into one readable sentence. */
function errorMessage(body: unknown, status: number): string {
  if (body && typeof body === 'object') {
    const parts = Object.entries(body).map(([field, value]) => {
      const text = Array.isArray(value) ? value.join(' ') : String(value)
      return field === 'detail' || field === 'non_field_errors' ? text : `${field.replace(/_/g, ' ')}: ${text}`
    })
    if (parts.length) return parts.join(' ')
  }
  return `The request failed (HTTP ${status}).`
}

export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = tokenStore.get()
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (token) headers.Authorization = `Token ${token}`
  if (options.body !== undefined) headers['Content-Type'] = 'application/json'

  let response: Response
  try {
    response = await fetch(`${__API_BASE_URL__}/api${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: 'no-store',
    })
  } catch {
    // The server may or may not have received a write, so we do not claim it failed.
    throw new ApiError(
      options.method && options.method !== 'GET'
        ? 'No response from the server. Check the current state before trying again.'
        : 'Cannot reach the server.',
      0,
    )
  }

  const body: unknown = response.status === 204 ? undefined : await response.json().catch(() => undefined)
  if (!response.ok) {
    // Ignore a late 401 that belongs to an earlier session.
    if (response.status === 401 && token && token === tokenStore.get()) onUnauthorized()
    throw new ApiError(errorMessage(body, response.status), response.status)
  }
  return body as T
}
