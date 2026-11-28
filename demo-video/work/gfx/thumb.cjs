const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
await p.goto('file://' + __dirname + '/thumb.html'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400);
await p.screenshot({ path: __dirname + '/../../subscan-thumbnail.png' });
const p2 = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 }); await p2.goto('file://' + __dirname + '/thumb.html'); await p2.evaluate(() => document.fonts.ready); await p2.waitForTimeout(400);
await p2.screenshot({ path: __dirname + '/../../subscan-thumbnail-1920.png' }); await b.close(); })();
