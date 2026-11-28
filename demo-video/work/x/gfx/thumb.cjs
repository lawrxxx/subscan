const { chromium } = require('playwright');
(async () => { const b = await chromium.launch();
for (const [dpr, out] of [[1, 'subscan-x-thumbnail.png'], [1.5, 'subscan-x-thumbnail-1920.png']]) {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: dpr });
  await p.goto('file://' + __dirname + '/thumb.html'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400);
  await p.screenshot({ path: __dirname + '/../../../' + out }); }
await b.close(); })();
