/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { useEffect, useState } from 'react'

/**
 * Reads the secret of an email link from the part after the hash sign of the current URL.
 *
 * @return The secret, an empty string if there is none or undefined while it is still unknown.
 */
export const useEmailLinkToken = (): string | undefined => {
  const [token, setToken] = useState<string>()

  useEffect(() => {
    const readToken = () => setToken(window.location.hash.slice(1))
    readToken()
    window.addEventListener('hashchange', readToken)
    return () => window.removeEventListener('hashchange', readToken)
  }, [])

  return token
}
