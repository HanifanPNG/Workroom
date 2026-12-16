import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    // Alias ini mengikuti konvensi shadcn: "@/..." menunjuk ke folder src.
    alias: {
      '@': new URL('./src', import.meta.url).pathname,
    },
  },
})
