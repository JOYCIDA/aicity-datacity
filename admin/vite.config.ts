import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Port 5174 : AiCity Pro garde le 5173. Le backend doit l'autoriser (CORS_ORIGINS).
export default defineConfig({
  plugins: [react()],
  server: { port: 5174, strictPort: true },
});
