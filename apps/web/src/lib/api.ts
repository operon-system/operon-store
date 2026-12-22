import { STORE_API_URL, SUPABASE_ANON_KEY, supabase } from "./supabase"

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const { data } = await supabase.auth.getSession()
  const accessToken = data.session?.access_token

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(SUPABASE_ANON_KEY ? { apikey: SUPABASE_ANON_KEY } : {}),
    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    ...((options.headers as Record<string, string>) ?? {}),
  }

  const res = await fetch(`${STORE_API_URL}${path}`, {
    ...options,
    headers,
  })
  const text = await res.text()
  let parsed: unknown = null
  try {
    parsed = text ? JSON.parse(text) : null
  } catch {
    throw new Error(text || `Lỗi kết nối (${res.status})`)
  }
  if (!res.ok) {
    const errMsg =
      (parsed as { error?: string; message?: string })?.error ||
      (parsed as { error?: string; message?: string })?.message ||
      `Yêu cầu thất bại (${res.status})`
    throw new Error(errMsg)
  }
  return parsed as T
}
