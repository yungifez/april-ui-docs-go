import fs from 'node:fs/promises';
import path from 'node:path';
import MarkdownIt from 'markdown-it';
import { createHighlighter, bundledLanguages } from 'shiki';

const source = JSON.parse(await fs.readFile('resources/content/reference.json', 'utf8'));
const markdown = new MarkdownIt({ html: true, linkify: true });
const highlighter = await createHighlighter({ themes: ['github-light', 'github-dark'], langs: [] });
const codes = {};
const highlights = {};
const metadata = [];

// Go templates have no raw blocks, so print literal delimiters as strings.
function literal(html) {
    return html.replaceAll('{{', '{{"{{"}}');
}
function renderBody(body, defines) {
    const html = markdown.render(body);
    let last = 0;
    let template = '';
    for (const match of html.matchAll(/<div data-reference-block="([^"]+)"><\/div>/g)) {
        template += literal(html.slice(last, match.index));
        const name = match[1];
        const block = source.blocks[name];
        if (block.kind === 'preview') {
            const preview = JSON.stringify(block.name);
            template += `{{template "docs.preview" (dict "Name" ${preview} "Preview" (render ${JSON.stringify(`previews.${block.name}`)} $))}}`;
        } else if (block.kind === 'code') {
            template += `{{template "docs.code-block" ${JSON.stringify(name)}}}`;
        } else if (block.kind === 'callout') {
            const define = `page.callout-${defines.length + 1}`;
            defines.push(`{{define ${JSON.stringify(define)}}}${renderBody(block.body, defines)}{{end}}`);
            template += `{{template "april::alert" (dict "Description" (render ${JSON.stringify(define)} $) "Attrs" (dict "class" "my-2"))}}`;
        }
        last = match.index + match[0].length;
    }
    return template + literal(html.slice(last));
}
for (const file of (await fs.readdir('resources/views/previews')).sort()) {
    if (!file.endsWith('.html')) continue;
    codes[file.slice(0, -5)] = { code: await fs.readFile(path.join('resources/views/previews', file), 'utf8'), language: 'go-html-template', title: 'Component Code' };
}
for (const [name, block] of Object.entries(source.blocks)) {
    if (block.kind === 'code') codes[name] = block;
}
for (const [name, record] of Object.entries(codes)) {
    let language = ({ 'go-html-template':'jinja', shell:'bash', sh:'bash', js:'javascript' })[record.language] || record.language || 'text';
    if (language !== 'text') {
        if (bundledLanguages[language]) await highlighter.loadLanguage(language);
        else language = 'text';
    }
    highlights[name] = {};
    for (const [mode, theme] of [['light', 'github-light'], ['dark', 'github-dark']]) {
        highlights[name][mode] = highlighter.codeToHtml(record.code, { lang: language, theme })
            .replace(/<pre[^>]*>/, '<pre>')
            .replace('<code>', '<code class="torchlight">');
    }
}
for (const old of await fs.readdir('resources/views/pages')) {
    if (old.endsWith('.html')) await fs.rm(path.join('resources/views/pages', old));
}
for (const page of source.pages) {
    const viewName = page.slug ? page.slug.replaceAll('/', '-') : 'introduction';
    const defines = [];
    const content = renderBody(page.body, defines);
    const template = `{{template "layout" .}}\n\n{{define "content"}}\n${content}\n{{end}}\n${defines.map(define => `\n${define}\n`).join('')}`;
    await fs.writeFile(`resources/views/pages/${viewName}.html`, template);
    metadata.push({ slug: page.slug, title: page.title, description: page.description, view: `pages.${viewName}` });
}
await fs.writeFile('resources/content/pages.json', JSON.stringify(metadata, null, 2) + '\n');
await fs.writeFile('resources/content/code.json', JSON.stringify(codes) + '\n');
await fs.writeFile('resources/content/highlights.json', JSON.stringify(highlights) + '\n');
await fs.writeFile('public/docs-search.json', JSON.stringify(metadata.map(page => ({ title:page.title, description:page.description, url:'/docs/0.1.0/' + page.slug, search:page.title+' '+page.description }))) + '\n');
highlighter.dispose();
console.log(`Built ${metadata.length} documentation pages and ${Object.keys(codes).length} code examples.`);
