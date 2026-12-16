#!/usr/bin/env node
/* Rendered accessibility check for the handout site (WCAG 2.1 AA).

   tools/audit.py checks the Markdown; this checks what students actually get:
   every built page, in light and dark mode, at desktop (1280 px) and phone
   (375 px) widths, with axe-core. It also checks reflow at 320 px (WCAG 1.4.10).

   One-time setup, outside the repository:
     mkdir -p ~/a11y && cd ~/a11y && npm init -y >/dev/null &&
     PUPPETEER_SKIP_DOWNLOAD=1 npm i axe-core puppeteer-core
   Run from the repository root:
     jekyll build -d /tmp/site-out
     NODE_PATH=~/a11y/node_modules CHROME=/usr/bin/google-chrome node tools/a11y.js /tmp/site-out
   Exit status 1 if any page has a violation. */
'use strict';
const fs = require('fs');
const path = require('path');
const http = require('http');
const puppeteer = require('puppeteer-core');
const axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

const root = path.resolve(process.argv[2] || '_site');
const pages = [];
(function walk(dir) {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (f.endsWith('.html')) pages.push('/' + path.relative(root, p).replace(/index\.html$/, ''));
  }
})(root);

const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  let p = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (p.endsWith(path.sep) || p === root) p = path.join(p, 'index.html');
  fs.readFile(p, (e, data) => {
    if (e) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' });
    res.end(data);
  });
}).listen(0);

(async () => {
  const base = 'http://localhost:' + server.address().port;
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  let failures = 0;
  for (const url of pages.sort()) {
    for (const scheme of ['light', 'dark']) for (const width of [1280, 375]) {
      const page = await browser.newPage();
      await page.setViewport({ width, height: 900 });
      await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: scheme }]);
      await page.goto(base + url, { waitUntil: 'load' });
      await page.evaluate(axeSrc);
      const r = await page.evaluate(() => axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] } }));
      for (const v of r.violations) {
        failures++;
        console.log(`FAIL ${url} [${scheme} ${width}px] ${v.id}: ${v.help}`);
        for (const n of v.nodes.slice(0, 3)) console.log('     ' + n.target.join(' '));
      }
      await page.close();
    }
    const page = await browser.newPage();
    await page.setViewport({ width: 320, height: 800 });
    await page.goto(base + url, { waitUntil: 'load' });
    const w = await page.evaluate(() => document.documentElement.scrollWidth);
    if (w > 321) { failures++; console.log(`FAIL ${url} [320px] page scrolls sideways (${w}px wide): WCAG 1.4.10 reflow`); }
    await page.close();
  }
  await browser.close();
  server.close();
  console.log(failures ? `\n${failures} problem(s) on ${pages.length} pages` : `\nNo violations on ${pages.length} pages`);
  process.exit(failures ? 1 : 0);
})();
