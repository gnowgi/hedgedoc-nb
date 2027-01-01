import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// The canvas is served by nodeBook itself at /canvas, so that it can see who is logged in.
// `yarn dev:canvas` expects a nodeBook at http://localhost:3080 (docker-compose.local.yml).
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/canvas/' : '/',
  plugins: [react()],
  publicDir: false,
  server: {
    port: 1420,
    strictPort: true,
    proxy: { '/api': 'http://localhost:3080' }
  },
  resolve: {
    alias: {
      'readline-sync': path.resolve(__dirname, 'src/readline-sync-shim.ts')
    }
  },
  build: {
    target: ['es2022', 'firefox115', 'safari16'],
    outDir: 'dist-canvas',
    rollupOptions: { input: path.resolve(__dirname, 'canvas.html') }
  }
}))
