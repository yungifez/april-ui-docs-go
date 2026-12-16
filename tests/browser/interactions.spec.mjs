import { test, expect } from '@playwright/test';

async function preview(page, name) {
    await page.goto(`/previews/${name}-demo`);
    await page.waitForFunction(() => window.Alpine?.version);
    return page.locator('[data-preview]');
}

test('collapsible opens and closes its content', async ({page}) => {
    const root = await preview(page, 'collapsible');
    const trigger = root.getByRole('button', {name:'Toggle details'});
    await trigger.click();
    await expect(root.locator('[data-slot="collapsible-trigger"]')).toHaveAttribute('aria-expanded','true');
    await expect(root.locator('[data-slot="collapsible-content"]')).toBeVisible();
    await trigger.click();
    await expect(root.locator('[data-slot="collapsible-content"]')).toBeHidden();
});

test('tabs respond to arrow keys', async ({page}) => {
    const root = await preview(page,'tabs');
    await root.getByRole('tab',{name:'Account',exact:true}).focus();
    await page.keyboard.press('ArrowRight');
    await expect(root.getByRole('tab',{name:'Password',exact:true})).toHaveAttribute('aria-selected','true');
    await expect(root.getByRole('tabpanel',{name:'Password',exact:true})).toBeVisible();
});

test('select updates its submitted value', async ({page}) => {
    const root=await preview(page,'select');
    await root.getByRole('combobox').click();
    await root.getByRole('option',{name:'Banana',exact:true}).click();
    await expect(root.locator('input[type="hidden"]')).toHaveValue('banana');
    await expect(root.getByRole('combobox')).toContainText('Banana');
});

test('combobox filters and selects options', async ({page}) => {
    const root=await preview(page,'combobox');
    await root.getByRole('button',{name:/Select a framework/}).click();
    await page.getByRole('combobox').fill('Alpine');
    await page.getByRole('option',{name:'Alpine.js',exact:true}).click();
    await expect(root.locator('input[name="framework"]')).toHaveValue('alpine');
});

test('command filters its results', async ({page}) => {
    const root=await preview(page,'command');
    await root.getByRole('combobox').fill('Calendar');
    await expect(root.getByRole('option',{name:'Calendar',exact:true})).toBeVisible();
    await expect(root.getByRole('option',{name:'Search Emoji',exact:true})).toBeHidden();
});

test('context menu opens on right-click and dismisses', async ({page}) => {
    const root=await preview(page,'context-menu');
    await root.getByText('Right-click this area',{exact:true}).click({button:'right'});
    await expect(page.getByRole('menuitem',{name:'Copy',exact:true})).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menuitem',{name:'Copy',exact:true})).toBeHidden();
});

for(const name of ['dialog','sheet','alert-dialog']) {
    test(`${name} opens and dismisses`, async ({page}) => {
        const root=await preview(page,name);
        await root.getByRole('button',{name:name==='alert-dialog'?'Delete account':'Edit Profile',exact:true}).click();
        const overlay=page.getByRole(name==='alert-dialog'?'alertdialog':'dialog');
        await expect(overlay).toBeVisible();
        await expect(overlay).toHaveAccessibleName(name==='alert-dialog'?'Are you absolutely sure?':'Edit profile');
        if(name==='alert-dialog') await overlay.getByRole('button',{name:'Cancel',exact:true}).click();
        else await page.keyboard.press('Escape');
        await expect(overlay).toBeHidden();
    });
}

test('popover opens and dismisses', async ({page}) => {
    const root=await preview(page,'popover');
    await root.getByRole('button',{name:'Open popover',exact:true}).click();
    const content=page.locator('[data-slot="popover-content"]');
    await expect(content).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(content).toBeHidden();
});

test('calendar navigates and selects a date', async ({page}) => {
    const root=await preview(page,'calendar');
    const caption=root.locator('[data-slot="calendar-caption"]');
    const before=await caption.innerText();
    await root.getByRole('button',{name:'Next month',exact:true}).click();
    await expect(caption).not.toHaveText(before);
    const day=root.locator('[role="gridcell"]:not([data-outside]):not([disabled])').first();
    await day.click();
    await expect(day).toHaveAttribute('aria-selected','true');
});

test('date picker updates its submitted value', async ({page}) => {
    const root=await preview(page,'date-picker');
    await root.getByRole('button',{name:'Pick a date',exact:true}).click();
    await page.locator('[role="gridcell"]:not([data-outside]):not([disabled])').first().click();
    await expect(root.locator('input[type="hidden"]')).not.toHaveValue('');
});

test('data table paginates, searches, sorts, and selects', async ({page}) => {
    const root=await preview(page,'data-table');
    await expect(root.locator('tbody tr[data-slot="data-table-row"]')).toHaveCount(3);
    await root.getByRole('button',{name:'Next page'}).click();
    await expect(root.locator('tbody')).toContainText('William Kim');
    await root.getByRole('searchbox',{name:'Search rows'}).fill('Olivia');
    await expect(root.locator('tbody tr[data-slot="data-table-row"]')).toHaveCount(1);
    await expect(root.locator('tbody')).toContainText('Olivia Martin');
    await root.getByRole('button',{name:/^Name/}).click();
    await expect(root.locator('th').filter({hasText:'Name'})).toHaveAttribute('aria-sort','ascending');
    await root.getByRole('checkbox',{name:'Select visible rows'}).check();
    await expect(root.locator('tbody tr[data-slot="data-table-row"]')).toHaveAttribute('data-state','selected');
});

test('switch and carousel update their state', async ({page}) => {
    let root=await preview(page,'switch');
    await root.getByRole('switch').click();
    await expect(root.locator('input[type="checkbox"]')).toBeChecked();
    root=await preview(page,'carousel');
    const track=root.locator('[data-slot="carousel-track"]').first();
    const before=await track.evaluate(e=>getComputedStyle(e).transform);
    await root.getByRole('button',{name:'Next slide',exact:true}).first().click();
    await expect(track).not.toHaveCSS('transform',before);
});

test('sidebar collapses and expands', async ({page}) => {
    const root=await preview(page,'sidebar');
    const sidebar=root.locator('[data-slot="sidebar"][data-state]').first();
    await root.locator('[data-slot="sidebar-trigger"]').first().click();
    await expect(sidebar).toHaveAttribute('data-state','collapsed');
    await root.locator('[data-slot="sidebar-trigger"]').first().click();
    await expect(sidebar).toHaveAttribute('data-state','expanded');
});

test('copy button copies the exact rendered source', async ({page,context}) => {
    await context.grantPermissions(['clipboard-read','clipboard-write']);
    await page.goto('/docs/0.1.0/components/button');
    const preview=page.locator('[data-preview]').first();
    const button=preview.getByRole('button',{name:'Copy',exact:true});
    const source=await button.getAttribute('value');
    await button.click();
    expect(await page.evaluate(()=>navigator.clipboard.readText())).toBe(source);
});

test('docs fit mobile and desktop in both themes', async ({page}) => {
    await page.goto('/docs/0.1.0/components/button');
    for(const [width,height] of [[1440,1000],[390,844]]) {
        await page.setViewportSize({width,height});
        for(const theme of ['light','dark']) {
            await page.locator('html').evaluate((el,theme)=>el.classList.toggle('dark',theme==='dark'),theme);
            expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
        }
    }
});

test('documentation search opens and navigates to a result', async ({page}) => {
    await page.goto('/');
    await page.getByRole('button',{name:'Open Search',exact:true}).click();
    const dialog=page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('combobox').fill('Calendar');
    await dialog.getByRole('option',{name:/Calendar/}).first().click();
    await expect(page).toHaveURL(/\/docs\/0\.1\.0\/components\/calendar\/?$/);
});

test('theme selection persists after navigation', async ({page}) => {
    await page.goto('/');
    await page.getByRole('button',{name:'open theme selection',exact:true}).click();
    await page.getByRole('menuitem',{name:'Select dark theme',exact:true}).click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.goto('/docs/0.1.0/components/card');
    await expect(page.locator('html')).toHaveClass(/dark/);
});

test('mobile menu links to Go documentation and original examples', async ({page}) => {
    await page.setViewportSize({width:390,height:844});
    await page.goto('/');
    await page.getByRole('button',{name:'Open Menu',exact:true}).click();
    const menu=page.getByRole('dialog');
    await expect(menu).toBeVisible();
    await expect(menu.getByRole('link',{name:'Examples',exact:true})).toHaveAttribute('href','https://aprilui.dev/examples');
    await menu.getByRole('link',{name:'Components',exact:true}).click();
    await expect(page).toHaveURL(/\/docs\/0\.1\.0\/components\/accordion\/?$/);
});
