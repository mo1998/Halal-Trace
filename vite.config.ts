import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    return {
      server: {
        port: 3000,
        host: '0.0.0.0',
        proxy: {
          '/api': {
            target: 'http://localhost:8000',
            changeOrigin: true,
            secure: false,
          },
          '/analyze': {
            target: 'http://localhost:8000',
            changeOrigin: true,
            secure: false,
          },
          '/analyze-document': {
            target: 'http://localhost:8000',
            changeOrigin: true,
            secure: false,
          },
          '/predict-supply-chain-risk': {
            target: 'http://localhost:8000',
            changeOrigin: true,
            secure: false,
          },
          '/audit-logs': {
            target: 'http://localhost:8000',
            changeOrigin: true,
            secure: false,
          },
          '/health': {
            target: 'http://localhost:8000',
            changeOrigin: true,
            secure: false,
          },
          '/register': {
            target: 'http://localhost:8000',
            changeOrigin: true,
            secure: false,
          },
          '/token': {
            target: 'http://localhost:8000',
            changeOrigin: true,
            secure: false,
          },
          '/users': {
            target: 'http://localhost:8000',
            changeOrigin: true,
            secure: false,
          },
          '/analysis-history': {
            target: 'http://localhost:8000',
            changeOrigin: true,
            secure: false,
          },
        },
      },
      plugins: [react()],
      define: {
        'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY),
        'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY)
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});
