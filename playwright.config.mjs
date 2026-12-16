import { randomBytes } from 'node:crypto';
import { defineConfig } from '@playwright/test';

export default defineConfig({
    testDir: './tests/browser',
    workers: 1,
    use: { baseURL: 'http://127.0.0.1:8788', browserName: 'chromium' },
    webServer: {
        command: 'go run . serve --host 127.0.0.1 --port 8788',
        url: 'http://127.0.0.1:8788',
        reuseExistingServer: true,
        timeout: 180000,
        env: {
            APP_DEBUG: 'false',
            APP_URL: 'http://127.0.0.1:8788',
            APP_KEY: process.env.APP_KEY || `base64:${randomBytes(32).toString('base64')}`,
        },
    },
});
