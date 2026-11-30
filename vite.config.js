import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// GitHub Pages serves the site at https://meiou9sei.github.io/time-tracker/ , so every asset path needs this prefix.
// (In dev the app is therefore at http://localhost:5173/time-tracker/ — your saved data is unaffected.)
export default defineConfig({
  plugins: [react()],
  base: '/time-tracker/',
})
