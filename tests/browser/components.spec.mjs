import { test, expect } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
const pages = JSON.parse(readFileSync(new URL('../../resources/content/pages.json', import.meta.url), 'utf8'));
for (const record of pages) {
    test(`documentation: ${record.title}`, async ({ page }) => {
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        const response = await page.goto(`/docs/0.1.0/${record.slug}`, { waitUntil:'domcontentloaded' });
        expect(response.status()).toBe(200);
        await expect(page.getByRole('heading', { level:1, name:record.title, exact:true })).toBeVisible();
        await page.waitForFunction(() => window.Alpine?.version);
        await page.waitForTimeout(100);
        expect(errors).toEqual([]);
        expect(await page.locator('script[src*="/editor.js"]').count()).toBe(record.slug === 'components/editor' ? 1 : 0);
    });
}
for (const file of readdirSync(new URL('../../resources/views/previews/', import.meta.url)).filter(name => name.endsWith('.html'))) {
    const name = file.slice(0,-5);
    test(`reference example: ${name}`, async ({ page }) => {
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        const response = await page.goto(`/previews/${name}`, { waitUntil:'domcontentloaded' });
        expect(response.status()).toBe(200);
        await expect(page.locator('[data-preview]')).toBeVisible();
        await page.waitForFunction(() => window.Alpine?.version);
        await page.waitForTimeout(100);
        expect(errors).toEqual([]);
    });
}
