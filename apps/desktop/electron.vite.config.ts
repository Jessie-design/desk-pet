import { resolve } from 'path'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()]
  },
  preload: {
    plugins: [externalizeDepsPlugin()]
  },
  renderer: {
    resolve: {
      alias: {
        '@desk-pet/shared': resolve(__dirname, '../../packages/shared/src/index.ts'),
        '@shared': resolve(__dirname, '../../packages/shared/src')
      }
    },
    plugins: [react()],
    build: {
      rollupOptions: {
        input: {
          pet: resolve(__dirname, 'src/renderer/pet/index.html'),
          manager: resolve(__dirname, 'src/renderer/manager/index.html')
        }
      }
    }
  }
})
