import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Im Heimnetz erreichbar, z.B. vom iPad
  server: { host: true },
})
