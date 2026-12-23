import { readFileSync, readdirSync } from 'node:fs';
import { defineConfig } from 'vite';

const backend = process.env.QPDS_PROXY_TARGET || 'http://127.0.0.1:8080';
const proxy = { '/api': backend, '/health': backend };
const fonts = new URL('./assets/fonts/', import.meta.url);

// Vite and Flask expose the same origin-relative API paths in development.
// The relative build base also works under the repository's Pages subpath.
export default defineConfig({
    base: './',
    // The Pages build only copies assets referenced in the module graph.
    // Include the OFL notices with the self-hosted fonts as well.
    plugins: [{
        name: 'font-licenses',
        apply: 'build',
        generateBundle() {
            for (const file of readdirSync(fonts).filter(name => name.endsWith('-license.txt'))) {
                this.emitFile({
                    type: 'asset',
                    fileName: `assets/fonts/${file}`,
                    source: readFileSync(new URL(file, fonts)),
                });
            }
        },
    }],
    server: { proxy },
    preview: { proxy },
});
