/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { useCallback, useEffect, useState } from 'react'

/** The nodeBook site. The canvas is a part of it, except during development. */
export const SITE: string = import.meta.env.DEV ? 'http://localhost:3080' : window.location.origin
export const GUIDE = `${SITE}/s/canvas-guide`
export const LOGIN = `${SITE}/login?redirectBackTo=/canvas`

/** `unknown`: the site can't be reached or hasn't answered yet */
export type Session = { state: 'unknown' } | { state: 'guest' } | { state: 'user'; name: string }

async function fetchSession(): Promise<Session> {
  try {
    const response = await fetch('/api/private/me', { headers: { Accept: 'application/json' } })
    if (response.status === 401 || response.status === 403) return { state: 'guest' }
    if (!response.ok) return { state: 'unknown' }
    const user = (await response.json()) as { username?: string | null; displayName?: string }
    return user.username
      ? { state: 'user', name: user.displayName ?? user.username }
      : { state: 'guest' }
  } catch {
    return { state: 'unknown' }
  }
}

/** Who is logged in at nodeBook. Checked again when the person comes back, for example from the login in another tab. */
export function useSession(): Session {
  const [session, setSession] = useState<Session>({ state: 'unknown' })
  const check = useCallback(() => {
    if (document.visibilityState === 'visible') void fetchSession().then(setSession)
  }, [])
  useEffect(() => {
    check()
    document.addEventListener('visibilitychange', check)
    window.addEventListener('pageshow', check)
    return () => {
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('pageshow', check)
    }
  }, [check])
  return session
}
