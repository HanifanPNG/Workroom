import { createContext } from 'react'
import type { User } from '../api/client'

export interface AuthContextValue {
  user: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<User>
  register: (name: string, email: string, password: string, confirmation: string) => Promise<User>
  logout: () => Promise<void>
  refreshUser: () => Promise<User>
  isAuthenticated: boolean
}

// Nilai awal null membantu mendeteksi hook yang dipakai di luar AuthProvider.
export const AuthContext = createContext<AuthContextValue | null>(null)
