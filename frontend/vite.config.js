import { defineConfig } from 'vite';

const backend = process.env.QPDS_PROXY_TARGET || 'http://127.0.0.1:8080';
const proxy = { '/api': backend, '/health': backend };

// Vite and Flask expose the same origin-relative API paths in development.
// The relative build base also works under the repository's Pages subpath.
export default defineConfig({
    base: './',
    server: { proxy },
    preview: { proxy },
});
