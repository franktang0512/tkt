import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base: './' 讓打包後的網站放在任何路徑（例如 GitHub Pages 的 /repo-name/）都能運作
export default defineConfig({
  plugins: [react()],
  base: './',
})
