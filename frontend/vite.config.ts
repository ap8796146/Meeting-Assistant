import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    // "@/..." means "src/..."
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    port: 8080, // npm run dev → http://localhost:8080 (same address as the Docker build)
    strictPort: true, // fail clearly instead of silently moving to another port
    // Forward /api/... to FastAPI on port 8000 (avoids CORS problems)
    proxy: { '/api': 'http://127.0.0.1:8000' },
  },
})
