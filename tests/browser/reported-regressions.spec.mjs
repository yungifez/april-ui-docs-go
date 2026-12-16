import { test, expect } from '@playwright/test';

test('dropdown opens its main menu and submenu and closes on selection', async ({page}) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/previews/dropdown-menu-demo');
    await page.getByRole('button', {name:'Open', exact:true}).click();
    await expect(page.getByRole('menuitem', {name:/^Profile/})).toBeVisible();
    await page.locator('[x-ref="subTrigger"]').hover();
    await expect(page.getByRole('menuitem', {name:'Email', exact:true})).toBeVisible();
    await page.getByRole('menuitem', {name:'Email', exact:true}).click();
    await expect(page.getByRole('menu')).toBeHidden();
    expect(errors).toEqual([]);
});

test('editor has styled controls and stores formatted content', async ({page}) => {
    await page.goto('/previews/editor-demo');
    const root = page.locator('[data-slot="editor"]').first();
    const bold = root.getByRole('button', {name:'bold', exact:true});
    await expect(bold).toHaveAttribute('data-slot', 'button');
    expect((await bold.boundingBox()).height).toBe(36);
    const editor = root.locator('[contenteditable="true"]');
    await editor.fill('Formatted message');
    await editor.press('ControlOrMeta+a');
    await bold.click();
    await expect(root.locator('input[name="message"]')).toHaveValue('<p><strong>Formatted message</strong></p>');
    await expect(editor.locator('strong')).toHaveText('Formatted message');
});

test('accordion item IDs are unique and point to their own regions', async ({page}) => {
    await page.goto('/previews/accordion-demo');
    const buttons = page.locator('[data-slot="accordion-trigger"]');
    await expect(buttons).toHaveCount(3);
    const ids = [];
    for (const button of await buttons.all()) {
        ids.push(await button.getAttribute('id'));
        await button.click();
        await expect(button).toHaveAttribute('aria-expanded','true');
        const target = await button.getAttribute('aria-controls');
        await expect(page.locator(`[id="${target}"]`)).toBeVisible();
    }
    expect(new Set(ids).size).toBe(3);
});

test('docs title identifies the Go library', async ({page}) => {
    await page.goto('/docs/0.1.0/components/dropdown-menu');
    await expect(page).toHaveTitle('Dropdown Menu | April UI Go');
    await expect(page.locator('header').getByText('April UI Go', {exact:true})).toBeVisible();
});
