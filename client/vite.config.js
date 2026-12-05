import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The API and Socket.io run on port 4000; the dev server forwards those paths to it
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:4000',
      '/uploads': 'http://localhost:4000',
      '/socket.io': { target: 'http://localhost:4000', ws: true },
    },
  },
})
