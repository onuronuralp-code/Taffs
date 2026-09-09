import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    server: {
      proxy: {
        '/api': {
          target: env.VITE_PROXY_TARGET || 'https://dental-clinic-frontend-iota.vercel.app',
          changeOrigin: true,
          secure: true,
        }
      }
    }
  };
});
