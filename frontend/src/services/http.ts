import { API_BASE } from '@/constants/config'

export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(`${status}: ${message}`)
    this.name = 'ApiError'
    this.status = status
  }
}

// Read FastAPI's {"detail": "..."} error message if there is one
async function readErrorDetail(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json()
    if (body && typeof body === 'object' && 'detail' in body) {
      const detail = (body as { detail: unknown }).detail
      return typeof detail === 'string' ? detail : JSON.stringify(detail)
    }
  } catch {
    // body was not JSON
  }
  return response.statusText
}

export async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, options)
  if (!response.ok) {
    throw new ApiError(response.status, await readErrorDetail(response))
  }
  return response.json() as Promise<T>
}

export function jsonBody(data: unknown): RequestInit {
  return {
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  }
}