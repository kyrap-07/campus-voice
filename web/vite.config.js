import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' + outDir '../docs' lets GitHub Pages serve the built site directly
// from the /docs folder on main (no Actions artifacts, no sleeping backend).
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    outDir: '../docs',
    emptyOutDir: true,
  },
})
