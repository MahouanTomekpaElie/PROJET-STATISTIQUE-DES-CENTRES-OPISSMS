
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'


export default defineConfig({


  base: '/stat/',
   plugins: [
    react(),
    tailwindcss(),
  ],
 
  server: {
    proxy: {
      // toutes les requêtes commençant par /api seront redirigées vers ton backend
      '/api': {
        target: 'https://opisms.com/stat/backend/api/', // adapte le port à celui de ton backend PHP
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
})
