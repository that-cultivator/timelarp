import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';

// `npm run dev:https` serves the same app over HTTPS with a self-signed
// certificate so phones on the local network get a secure context for the
// camera (Chrome Android blocks getUserMedia on plain http://<LAN-IP>).
export default defineConfig(({ mode }) => {
  const https = mode === 'https';
  return {
    plugins: [react(), ...(https ? [basicSsl()] : [])],
    server: {
      port: 5173,
      host: true,
      ...(https ? { https: {} } : {}),
    },
  };
});
