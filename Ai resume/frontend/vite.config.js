import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

// https://vitejs.dev/config/
export default defineConfig({
  base: '/',
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    strictPort: true, // Guarantees Vite will NEVER automatically switch to 5174
    host: '127.0.0.1', // Binds cleanly to 127.0.0.1 / localhost
    open: false,
    cors: true,
  },
  preview: {
    port: 5173,
    strictPort: true,
  },
});
