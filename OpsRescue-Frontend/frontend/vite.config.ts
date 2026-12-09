import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), '');
    const backendTarget = env.VITE_DEV_API_PROXY_TARGET || 'https://localhost:7269';

    return {
    plugins: [react()],
    server: {
        host: '0.0.0.0',
        port: 5173,
        strictPort: true,
        allowedHosts: ['host.docker.internal'],
        proxy: {
            '/api': {
                target: backendTarget,
                changeOrigin: true,
                secure: false,
            },
            '/hubs': {
                target: backendTarget,
                changeOrigin: true,
                secure: false,
                ws: true,
            },
        },
    },
    };
});
