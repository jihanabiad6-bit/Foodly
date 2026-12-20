import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';
import fs from 'fs';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    host: true,
    port: process.env.FOODLY_HTTPS === '1' ? 5175 : 5173,
    strictPort: process.env.FOODLY_HTTPS === '1',
    https: process.env.FOODLY_HTTPS === '1'
      ? {pfx: fs.readFileSync(path.resolve(__dirname, '.foodly-https', 'local.pfx')), passphrase: ''}
      : undefined,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
      '/uploads': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
});
