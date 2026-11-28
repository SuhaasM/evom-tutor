import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react'
import { loginUser, registerUser, TOKEN_KEY } from '../services/api'

const AuthContext = createContext(null)

function readStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

function readStoredUser() {
  try {
    const raw = localStorage.getItem('evom_user')
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function persistSession(token, user) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
    if (user) localStorage.setItem('evom_user', JSON.stringify(user))
    else localStorage.removeItem('evom_user')
  } catch {
    /* ignore */
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => readStoredToken())
  const [user, setUser] = useState(() => readStoredUser())

  useEffect(() => {
    const onUnauthorized = () => {
      setToken(null)
      setUser(null)
      persistSession(null, null)
    }
    window.addEventListener('evom:unauthorized', onUnauthorized)
    return () => window.removeEventListener('evom:unauthorized', onUnauthorized)
  }, [])

  const login = useCallback(async (credentials) => {
    const data = await loginUser(credentials)
    const nextToken = data?.token ?? data?.accessToken ?? data?.jwt ?? null
    const nextUser =
      data?.user ??
      (data?.userId || data?.email
        ? {
            id: data.userId ?? null,
            email: data.email ?? credentials?.email ?? null,
            name: data.name ?? null,
          }
        : readStoredUser())
    setToken(nextToken)
    setUser(nextUser)
    persistSession(nextToken, nextUser)
    return data
  }, [])

  const register = useCallback(async (userData) => {
    const data = await registerUser(userData)
    const nextToken = data?.token ?? data?.accessToken ?? data?.jwt ?? null
    const nextUser =
      data?.user ??
      (data?.userId || data?.email || userData?.email
        ? {
            id: data.userId ?? null,
            email: data.email ?? userData?.email ?? null,
            name: data.name ?? userData?.name ?? null,
          }
        : null)
    if (nextToken) {
      setToken(nextToken)
      setUser(nextUser)
      persistSession(nextToken, nextUser)
    }
    return data
  }, [])

  const logout = useCallback(() => {
    setToken(null)
    setUser(null)
    persistSession(null, null)
  }, [])

  const value = useMemo(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(token),
      login,
      register,
      logout,
    }),
    [user, token, login, register, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider')
  return ctx
}

export default AuthContext
