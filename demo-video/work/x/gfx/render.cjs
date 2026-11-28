const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  const shot = async (file, out, vars = '') => { await p.goto('file://' + __dirname + '/' + file); await p.evaluate((v) => { document.documentElement.setAttribute('style', v); }, vars); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300); await p.screenshot({ path: __dirname + '/' + out }); };
  await shot('title.html', 'title.png');
  await shot('end.html', 'end.png');
  await shot('diagram.html', 'diagram0.png', '--c1:0;--c2:0;--c3:0;--b:0');
  await shot('diagram.html', 'diagram1.png', '--c1:1;--c2:0;--c3:0;--b:0');
  await shot('diagram.html', 'diagram2.png', '--c1:1;--c2:1;--c3:0;--b:0');
  await shot('diagram.html', 'diagram3.png', '--c1:1;--c2:1;--c3:1;--b:0');
  await shot('diagram.html', 'diagram4.png', '--c1:1;--c2:1;--c3:1;--b:1');
  await b.close();
})();
