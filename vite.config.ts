import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig(({ command, isPreview }) => ({
  // GitHub Pages serves the site from /Packs-Website/. The dev server stays at the root.
  base: command === 'build' || isPreview ? '/Packs-Website/' : '/',
  plugins: [react(), tailwindcss()],
}))
