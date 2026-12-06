import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The API and Socket.io run on port 4000 (or API_PORT if set); the dev server forwards those paths to it
const API_URL = 'http://localhost:' + (process.env.API_PORT || '4000')

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': API_URL,
      '/uploads': API_URL,
      '/socket.io': { target: API_URL, ws: true },
    },
  },
})
