/**
 * Renewing the backend's short access token with the refresh token.
 *
 * A dashboard page makes many calls at once, and each refresh token works only once. So calls
 * with the same refresh token share one renewal, and its answer is kept for a short while for
 * calls that left the browser before the new cookies arrived.
 */
const BACKEND_URL = (process.env.BACKEND_URL || "http://127.0.0.1:8000/api").replace(/\/+$/, "")

const RENEW_BEFORE_MS = 2 * 60 * 1000
const KEEP_MS = 60 * 1000

/** @type {Map<string, Promise<{access: string, refresh: string} | null>>} */
const renewals = new Map()

/** When the token runs out, in ms; 0 when it can't be read. */
export function expiresAt(token) {
  try {
    const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"))
    return Number(payload.exp) * 1000 || 0
  } catch {
    return 0
  }
}

export function isFresh(token, now = Date.now()) {
  return Boolean(token) && expiresAt(token) - now > RENEW_BEFORE_MS
}

/** New tokens, or null when the session has ended or the backend can't be reached. */
export function renewSession(refresh) {
  if (!refresh) return Promise.resolve(null)
  const running = renewals.get(refresh)
  if (running) return running
  const renewal = requestTokens(refresh)
  renewals.set(refresh, renewal)
  renewal.then((tokens) => {
    if (!tokens) renewals.delete(refresh) // may have been the network: let the next call try
    else setTimeout(() => renewals.delete(refresh), KEEP_MS).unref?.()
  })
  return renewal
}

async function requestTokens(refresh) {
  try {
    const response = await fetch(`${BACKEND_URL}/token/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh }),
      cache: "no-store",
    })
    if (!response.ok) return null
    const data = await response.json()
    return data.access ? { access: data.access, refresh: data.refresh || refresh } : null
  } catch {
    return null
  }
}
