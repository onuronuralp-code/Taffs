import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    server: {
      proxy: {
        '/api': {
          target: env.BACKEND_API_URL || 'https://xxx.railway.app',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api/, ''),
          configure: (proxy, options) => {
            proxy.on('proxyReq', (proxyReq, req, res) => {
              const apiKey = env.BACKEND_API_URL ? (env.BACKEND_API_KEY || '') : 'KLİNİK2026!xyz';
              if (apiKey) {
                // Encode non-ASCII characters (like İ) to prevent Node crash
                proxyReq.setHeader('x-api-key', encodeURIComponent(apiKey));
              }
            });
          }
        }
      }
    }
  }
});
