import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/',
  plugins: [react()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'react-vendor',
              test: /node_modules\/(react|react-dom|react-router)/
            },
            {
              name: 'lucide-icons',
              test: /node_modules\/lucide-react/
            },
            {
              name: 'purify',
              test: /node_modules\/dompurify/
            },
            {
              name: 'themes',
              test: /\/src\/themes\//
            }
          ]
        }
      }
    }
  },
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: 'http://localhost:4000',
        changeOrigin: true
      },
      '/uploads': {
        target: 'http://localhost:4000',
        changeOrigin: true
      },
      '/branding': {
        target: 'http://localhost:4000',
        changeOrigin: true
      }
    }
  }
});
