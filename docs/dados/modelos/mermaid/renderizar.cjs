const { chromium } = require('../../../emmas_librarian/node_modules/playwright');
const fs = require('fs'), path = require('path');
const dir = process.argv[2], out = process.argv[3];
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1000, height: 900 }, deviceScaleFactor: 3 });
  await page.setContent('<html><body style="margin:0;background:white"><div id="box"></div><script src="https://cdn.jsdelivr.net/npm/mermaid@11.4.1/dist/mermaid.min.js"></script></body></html>');
  await page.waitForFunction(() => window.mermaid, null, { timeout: 30000 });
  for (const name of ['full', 'routed', 'decided']) {
    const code = fs.readFileSync(path.join(dir, name + '.mmd'), 'utf8');
    const svg = await page.evaluate(async (code) => {
      mermaid.initialize({ startOnLoad: false, theme: 'neutral', themeVariables: { noteBkgColor: '#f6f6f6', noteTextColor: '#191919', noteBorderColor: '#b0b0b0' }, securityLevel: 'strict', sequence: { mirrorActors: false, useMaxWidth: false, messageFontSize: 13, actorFontSize: 13, noteFontSize: 12 } });
      const r = await mermaid.render('d' + Math.random().toString(36).slice(2), code);
      document.getElementById('box').innerHTML = r.svg;
      return r.svg;
    }, code);
    fs.writeFileSync(path.join(out, 'mermaid_' + name + '.svg'), svg);
    await page.locator('#box svg').screenshot({ path: path.join(out, 'mermaid_' + name + '.png') });
    console.log('ok', name);
  }
  await browser.close();
})().catch(e => { console.error(e.message); process.exit(1); });
