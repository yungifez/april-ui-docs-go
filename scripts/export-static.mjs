import fs from 'node:fs/promises';
import path from 'node:path';
const origin = process.env.EXPORT_ORIGIN || 'http://127.0.0.1:8788';
const base = (process.env.EXPORT_BASE || '').replace(/\/$/, '');
if (base && (!base.startsWith('/') || base.includes('..'))) throw new Error('EXPORT_BASE must be an absolute URL path');
const output = 'site';
await fs.rm(output, {recursive:true, force:true});
await fs.mkdir(output, {recursive:true});
const pages = JSON.parse(await fs.readFile('resources/content/pages.json','utf8'));
const codes = JSON.parse(await fs.readFile('resources/content/code.json','utf8'));
const routes = new Set(['/', '/docs', '/docs/0.1.0', '/installation', ...pages.map(p=>`/docs/0.1.0/${p.slug}`.replace(/\/$/,'')), ...Object.keys(codes).filter(n=>!n.startsWith('block-')&&!n.startsWith('installation-')).map(n=>`/previews/${n}`)]);
for (const route of routes) {
    const response = await fetch(origin+route);
    if (!response.ok) throw new Error(`${route}: HTTP ${response.status}`);
    let html = await response.text();
    html = html.replace(/\b(href|src|data-docs-search-endpoint|data-doc-search-url)="([^"]*)"/g, (attribute,attr,value) => {
        // Production vendor_asset() emits an absolute URL with a cache query.
        // Resolve it before adding the GitHub Pages repository prefix.
        const url = new URL(value, origin);
        if (url.origin !== new URL(origin).origin || (!value.startsWith('/') && !value.startsWith(origin))) return attribute;
        const isPage = routes.has(url.pathname.replace(/\/$/, '') || '/');
        const pathname = url.pathname + (isPage && !url.pathname.endsWith('/') ? '/' : '');
        return `${attr}="${base}${pathname}${url.search}${url.hash}"`;
    });
    if (html.includes(`src="${origin}/vendor/`) || html.includes(`href="${origin}/vendor/`)) {
        throw new Error(`${route}: exported assets still point to the render server`);
    }
    const directory = path.join(output, route);
    await fs.mkdir(directory,{recursive:true});
    await fs.writeFile(path.join(directory,'index.html'),html);
}
await fs.mkdir(`${output}/vendor`,{recursive:true});
await fs.cp('public',`${output}/vendor/docs`,{recursive:true});
await fs.cp('../april-ui-go/dist',`${output}/vendor/april`,{recursive:true});
const search = JSON.parse(await fs.readFile('public/docs-search.json','utf8'));
for(const item of search) item.url=base+item.url.replace(/\/$/,'')+'/';
await fs.writeFile(`${output}/vendor/docs/docs-search.json`,JSON.stringify(search));
await fs.writeFile(`${output}/.nojekyll`,'');
console.log(`Exported ${routes.size} routes to ${output}/ with base ${base || '/'}`);
