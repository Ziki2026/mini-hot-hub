import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // 仅开发生效：浏览器请求 /api/* 时由 Vite 转发到本地后端，规避跨域。
    // 生产环境不走该代理，前端通过 VITE_API_BASE_URL 直连后端（CORS 放行）。
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
});
