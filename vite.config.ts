import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { meetBotApi } from './meetbot-api.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), meetBotApi()],
})
