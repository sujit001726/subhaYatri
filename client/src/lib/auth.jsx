// Signed-in user, shared with every page through React context.
// useAuth() returns { user, isLoading, login, register, logout, refresh }.

import { createContext, useContext, useEffect, useState } from 'react'
import { api } from './api.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [isLoading, setIsLoading] = useState(true)

  async function refresh() {
    try {
      const data = await api('/auth/me')
      setUser(data.user)
    } catch {
      setUser(null)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    refresh()
  }, [])

  async function login(email, password) {
    const data = await api('/auth/login', { method: 'POST', body: { email, password } })
    await refresh()
    return data.user
  }

  // Local testing only: signs in a seeded demo account ('admin', 'traveller', 'business' or 'guide')
  async function demoLogin(account) {
    const data = await api('/auth/demo-login', { method: 'POST', body: { account } })
    await refresh()
    return data.user
  }

  async function register(form) {
    const data = await api('/auth/register', { method: 'POST', body: form })
    await refresh()
    return data.user
  }

  async function logout() {
    await api('/auth/logout', { method: 'POST' })
    setUser(null)
  }

  const value = { user, isLoading, login, demoLogin, register, logout, refresh }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}

// True when a business account has this service approved ('trekking' | 'tours' | 'hotel')
export function hasService(user, service) {
  if (!user || !user.company) {
    return false
  }
  for (const item of user.company.services) {
    if (item.service === service && item.status === 'approved') {
      return true
    }
  }
  return false
}
