/**
 * Frontend API Client
 * - SWR fetcher + typed mutation helpers
 * - JWT token management (localStorage)
 * - Response envelope unwrapping: { success, data } → data
 */

// ==================== Token Management ====================

const TOKEN_KEY = "jangbigo-token"

export function getToken(): string | null {
  if (typeof window === "undefined") return null
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token)
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY)
}

// ==================== Error Class ====================

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string
  ) {
    super(message)
    this.name = "ApiError"
  }
}

// ==================== Core Request ====================

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getToken()
  const headers: HeadersInit = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers as Record<string, string> | undefined),
  }

  const res = await fetch(url, { ...options, headers })
  const json = await res.json()

  if (!res.ok || !json.success) {
    if (res.status === 401) {
      clearToken()
    }
    throw new ApiError(
      json.error?.message || "요청 처리 중 오류가 발생했습니다",
      res.status,
      json.error?.code
    )
  }

  return json.data as T
}

// ==================== SWR Fetcher ====================

export const apiFetcher = <T>(url: string): Promise<T> => request<T>(url)

// ==================== Typed Helpers ====================

export function apiGet<T>(url: string): Promise<T> {
  return request<T>(url)
}

export function apiPost<T>(url: string, body?: unknown): Promise<T> {
  return request<T>(url, {
    method: "POST",
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
}

export function apiPut<T>(url: string, body?: unknown): Promise<T> {
  return request<T>(url, {
    method: "PUT",
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
}

export function apiDelete<T>(url: string): Promise<T> {
  return request<T>(url, { method: "DELETE" })
}
