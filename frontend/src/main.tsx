import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { AuthProvider } from './auth/AuthContext'

const root = document.getElementById('root')

if (!root) {
  throw new Error('Elemen #root tidak ditemukan')
}

createRoot(root).render(
  <StrictMode>
    {/* AuthProvider membuat data login tersedia untuk seluruh aplikasi. */}
    <AuthProvider>
      <App />
    </AuthProvider>
  </StrictMode>,
)
