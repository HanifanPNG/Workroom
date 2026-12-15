import { createContext } from 'react'

// Nilai awal null membantu mendeteksi hook yang dipakai di luar AuthProvider.
export const AuthContext = createContext(null)
