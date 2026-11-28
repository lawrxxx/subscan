// Records real subscan footage from the live site at 1920×1080 using Chrome's own
// frame stream (crisp, unlike compressed video capture). A drawn cursor follows
// the real mouse. Demo state: the demo wallet's real balances and its two real past
// mainnet transactions (the app re-verifies them on Celo), plus saved recipients/plans.
const { chromium } = require('playwright');
const fs = require('fs');
const { execFileSync } = require('child_process');
const BASE = 'https://subscan-rosy.vercel.app';
const OUT = __dirname;
const only = process.argv[2];
const addr = JSON.parse(fs.readFileSync(OUT + '/demo-addresses.json', 'utf8'));
const WALLET = '0xCf1242929b1ABFC9264c7B6f7Ff87a8403C2B187'; // subscan's demo wallet
const ADA = '0x044d4b5C1a7B247d9C03e192e88c91d260f669c8';    // demo recipient of the real past transfer
const T = new Date().toISOString();
const seed = {
  version: 2, settings: { payGasInUsdt: false },
  autopilot: { wallet: WALLET, enabled: false, limits: { USDT: '20', cNGN: '30000' } },
  recipients: [
    { id: 'r_ada', name: 'Ada', address: ADA, createdAt: '2026-11-20T09:00:00.000Z', confirmedAt: '2026-11-20T09:00:00.000Z', destination: 'celo_wallet', tokens: ['USDT', 'cNGN'] },
    { id: 'r_mum', name: 'Mum', address: addr.mum, createdAt: '2026-11-22T09:00:00.000Z', confirmedAt: '2026-11-22T09:00:00.000Z', destination: 'minipay', tokens: ['USDT'] },
  ],
  schedules: [
    { id: 'sch_ada', recipientId: 'r_ada', token: 'cNGN', amount: '5000', frequency: 'monthly', firstDate: '2026-12-01', txLimit: '5000', status: 'active', createdAt: T, updatedAt: T },
    { id: 'sch_mum', recipientId: 'r_mum', token: 'USDT', amount: '25', frequency: 'weekly', firstDate: '2026-12-04', txLimit: '25', status: 'active', createdAt: T, updatedAt: T },
  ],
  rules: [
    { id: 'rule_min', name: 'Keep 10,000 cNGN ready', kind: 'keep_min', token: 'cNGN', amount: '10000', fromToken: 'USDT', maxAmount: '20', status: 'active', createdAt: T, updatedAt: T },
    { id: 'rule_cap', name: 'cNGN transfer limit', kind: 'transfer_cap', token: 'cNGN', amount: '20000', status: 'active', createdAt: T, updatedAt: T },
  ],
  templates: [{ id: 'tpl_mum', name: 'Send Mum 25 USD₮', recipientId: 'r_mum', token: 'USDT', amount: '25', createdAt: T, updatedAt: T }],
  alerts: [{ id: 'alr_usdt', token: 'USDT', below: '20', status: 'active', createdAt: T, updatedAt: T }],
  // Real Celo mainnet transactions by the demo wallet. Saved as "processing": the app checks them on Celo before showing completed.
  activity: [
    { id: 'act_conv', kind: 'conversion', status: 'processing', createdAt: '2026-11-28T08:48:27.000Z', updatedAt: '2026-11-28T08:48:27.000Z', key: 'demo:conv', token: 'USDT', toToken: 'cNGN', amount: '1.007711', toAmount: '1450', fee: '0.000201', rfqId: 'rfq_hwCZY0Vs98BbP71o', txHash: '0x3ef86b6685b4c667cbc74f10b9619ae5f53e16c47cdd9ca5f32e98ab7dbe646a', note: 'Converted through Textile FX' },
    { id: 'act_ada', kind: 'transfer', status: 'processing', createdAt: '2026-11-28T08:44:32.000Z', updatedAt: '2026-11-28T08:44:32.000Z', key: 'demo:ada', token: 'USDT', amount: '0.1', recipient: ADA, recipientName: 'Ada', txHash: '0x712e5aea80baee0d9bacbec58aed28e3e75964d0ad65f761ab80f806f3a77009' },
  ],
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let clipStart = 0; const marks = {};
const mark = (clip, name) => { (marks[clip] ??= {})[name] = +((Date.now() / 1000 - clipStart).toFixed(2)); };
let pos = { x: 1300, y: 760 };
async function glide(page, x, y, ms = 1100) {
  const from = { ...pos }, n = Math.max(20, Math.round(ms / 16));
  for (let i = 1; i <= n; i++) {
    const t = i / n, e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    pos = { x: from.x + (x - from.x) * e, y: from.y + (y - from.y) * e };
    await page.mouse.move(pos.x, pos.y);
    await sleep(16);
  }
}
async function to(page, locator, ms, dx = 0, dy = 0) {
  const b = await locator.boundingBox();
  if (!b) throw new Error('no box for ' + locator);
  await glide(page, b.x + b.width / 2 + dx, b.y + b.height / 2 + dy, ms);
}
async function click(page, locator, ms = 1000) {
  await to(page, locator, ms);
  await sleep(180);
  await page.mouse.down(); await sleep(90); await page.mouse.up();
}

async function record(page, cdp, name, fn) {
  const dir = `${OUT}/frames/${name}`;
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const frames = [];
  const onFrame = async (f) => {
    const i = frames.length;
    frames.push(f.metadata.timestamp);
    fs.writeFileSync(`${dir}/${String(i).padStart(5, '0')}.jpg`, Buffer.from(f.data, 'base64'));
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  };
  cdp.on('Page.screencastFrame', onFrame);
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 3072, maxHeight: 1728, everyNthFrame: 1 });
  // Nudge a repaint so the first frame arrives immediately.
  await page.mouse.move(pos.x + 0.5, pos.y); await page.mouse.move(pos.x, pos.y);
  const start = Date.now() / 1000; clipStart = start;
  await fn();
  const end = Date.now() / 1000;
  await cdp.send('Page.stopScreencast');
  cdp.off('Page.screencastFrame', onFrame);
  // Constant-frame-rate clip from the variable-rate frames.
  const lines = [];
  for (let i = 0; i < frames.length; i++) {
    const next = i + 1 < frames.length ? frames[i + 1] : end;
    lines.push(`file '${dir}/${String(i).padStart(5, '0')}.jpg'`, `duration ${Math.max(0.001, next - frames[i]).toFixed(4)}`);
  }
  lines.push(`file '${dir}/${String(frames.length - 1).padStart(5, '0')}.jpg'`);
  fs.writeFileSync(`${dir}/list.txt`, lines.join('\n'));
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', `${dir}/list.txt`, '-vf', 'scale=3072:1728:flags=lanczos,fps=30,format=yuv420p', '-c:v', 'libx264', '-crf', '12', '-preset', 'medium', `${OUT}/clips/${name}.mp4`]);
  console.log(`${name}: ${frames.length} frames, ${(end - start).toFixed(1)} s`);
}

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1536, height: 864 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(({ seed, wallet }) => {
    if (!localStorage.getItem('demo-seeded')) { localStorage.setItem('subscan:v1', JSON.stringify(seed)); localStorage.setItem('demo-seeded', '1'); }
    // The demo wallet as the connected everyday wallet (read-only: no signing in this recording).
    window.ethereum = { isMetaMask: true, on() {}, removeListener() {}, async request({ method, params }) {
      if (method === 'eth_accounts' || method === 'eth_requestAccounts') return [wallet];
      if (method === 'eth_chainId') return '0xa4ec';
      const r = await fetch('https://forno.celo.org', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
      return (await r.json()).result;
    } };
    const css = document.createElement('style');
    css.textContent = `html{scrollbar-width:none}::-webkit-scrollbar{display:none}
      #democursor{position:fixed;left:0;top:0;width:26px;height:26px;pointer-events:none;z-index:2147483647;transform:translate(-100px,-100px);transition:none}
      #democursor .ring{position:absolute;left:-14px;top:-14px;width:28px;height:28px;border-radius:50%;border:2px solid rgba(23,63,50,.55);opacity:0;transform:scale(.4)}
      #democursor.down .ring{animation:dc .45s ease-out}
      @keyframes dc{0%{opacity:.9;transform:scale(.4)}100%{opacity:0;transform:scale(1.4)}}`;
    const mount = () => {
      document.head.appendChild(css);
      const c = document.createElement('div'); c.id = 'democursor';
      c.innerHTML = '<div class="ring"></div><svg width="26" height="26" viewBox="0 0 26 26"><path d="M3 2 L3 21 L8.2 16.4 L11.6 24 L15 22.5 L11.7 15 L18.5 15 Z" fill="#1f2421" stroke="#fffdf8" stroke-width="1.6" stroke-linejoin="round"/></svg>';
      document.body.appendChild(c);
      addEventListener('mousemove', (e) => { c.style.transform = `translate(${e.clientX - 3}px, ${e.clientY - 2}px)`; }, true);
      addEventListener('mousedown', () => { c.classList.remove('down'); void c.offsetWidth; c.classList.add('down'); }, true);
    };
    if (document.readyState === 'loading') addEventListener('DOMContentLoaded', mount); else mount();
  }, { seed, wallet: WALLET });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));

  // Warm up: let the app verify the seeded transactions on Celo and check the alert.
  await page.goto(BASE + '/'); await sleep(14000);
  const st = await page.evaluate(() => JSON.parse(localStorage.getItem('subscan:v1')));
  console.log('verified:', st.activity.map((a) => `${a.id}=${a.status}${a.verifiedAt ? ' (checked on Celo)' : ''}`).join(', '), '| alert:', st.alerts[0].triggeredAt ? `triggered at ${st.alerts[0].triggeredBalance}` : 'not triggered');
  if (st.activity.some((a) => a.status !== 'completed' || !a.verifiedAt)) throw new Error('seeded transactions not verified, refusing to record');

  const main = (sel) => page.locator('main').locator(sel);
  if (only === 'thumb') {
    await page.goto(BASE + '/history/act_conv'); await page.getByText('Receipt', { exact: true }).waitFor(); await sleep(1200);
    await page.evaluate(() => { const c = document.getElementById('democursor'); if (c) c.style.display = 'none'; });
    await page.screenshot({ path: OUT + '/gfx/receipt-shot.png' });
  }
  if (!only || only === 'home') {
    await page.goto(BASE + '/'); await page.getByText('my money').waitFor(); await sleep(2500);
    pos = { x: 1400, y: 820 }; await page.mouse.move(pos.x, pos.y);
    await record(page, cdp, 'home', async () => {
      await sleep(2200);
      await to(page, main('text=US dollars').first(), 1600, 30, 10); await sleep(2600);
      await to(page, main('text=Naira').first(), 900, 30, 10); await sleep(1800);
      await to(page, page.getByRole('heading', { name: 'upcoming transfers' }), 1500, 80, 40); await sleep(2400);
      await to(page, page.getByRole('heading', { name: 'balance alerts' }), 1300, 80, 40); await sleep(2200);
      await to(page, page.getByRole('heading', { name: 'active money rules' }), 1200, 80, 40); await sleep(3000);
    });
  }
  if (!only || only === 'convert') {
    await page.goto(BASE + '/money'); await page.getByText(/Indicative rate \(not a quote\)/).waitFor({ timeout: 20000 }); await sleep(1500);
    pos = { x: 1250, y: 700 }; await page.mouse.move(pos.x, pos.y);
    await record(page, cdp, 'convert', async () => {
      await sleep(1600);
      await to(page, page.getByRole('button', { name: 'everyday wallet', exact: true }), 1300); await sleep(1200);
      await click(page, page.getByRole('button', { name: 'Dollars → naira' }), 1100); await sleep(700);
      await click(page, page.getByLabel(/Amount to convert/), 1000); await sleep(400);
      await page.keyboard.type('10', { delay: 260 }); mark('convert', 'typed'); await sleep(1400);
      await to(page, page.getByText(/Indicative rate \(not a quote\)/), 1200, -120, 0); await sleep(2600);
      await to(page, page.getByRole('button', { name: 'Get a quote' }), 1300); mark('convert', 'quoteHover'); await sleep(3000);
    });
  }
  if (!only || only === 'receipt') {
    await page.goto(BASE + '/history'); await sleep(2000);
    pos = { x: 1200, y: 420 }; await page.mouse.move(pos.x, pos.y);
    await record(page, cdp, 'receipt', async () => {
      await sleep(1200);
      await click(page, main('a[href="/history/act_conv"]'), 1300);
      await page.getByText('Receipt', { exact: true }).waitFor(); mark('receipt', 'shown'); await sleep(2400);
      await to(page, main('text=Rate').first().or(main('text=Received').first()), 1200, 120, 0); await sleep(1800);
      await page.evaluate(() => window.scrollTo({ top: 330, behavior: 'smooth' })); await sleep(1800);
      await to(page, page.getByRole('link', { name: 'Open on Celoscan' }), 1300); await sleep(2600);
    });
  }
  if (!only || only === 'send') {
    await page.goto(BASE + '/transfers/new'); await sleep(2000);
    pos = { x: 1150, y: 700 }; await page.mouse.move(pos.x, pos.y);
    await record(page, cdp, 'send', async () => {
      await sleep(1400);
      mark('send', 'list'); await click(page, page.getByRole('button', { name: /someone new/ }), 1200); mark('send', 'destinations'); await sleep(2200);
      await click(page, page.getByRole('button', { name: /^Quidax/ }), 1200); mark('send', 'instructions'); await sleep(3200);
      await click(page, page.getByLabel('Recipient name'), 1100); await page.keyboard.type('Tunde', { delay: 150 }); await sleep(600);
      mark('send', 'address'); await click(page, page.getByLabel(/deposit address/), 1000); await sleep(300);
      await page.keyboard.insertText(addr.tunde); await sleep(1600);
      await click(page, page.getByRole('button', { name: 'Continue' }), 1100); mark('send', 'confirm'); await sleep(3600);
      await click(page, page.getByRole('checkbox'), 1100); mark('send', 'checked'); await sleep(700);
      await click(page, page.getByRole('button', { name: 'Save recipient' }), 900); mark('send', 'amount'); await sleep(1700);
      await click(page, page.getByLabel(/^Amount/), 1000); await page.keyboard.type('20', { delay: 220 }); await sleep(900);
      mark('send', 'amountTyped'); await click(page, page.getByRole('button', { name: 'Next' }), 1000); mark('send', 'when'); await sleep(1300);
      await click(page, page.getByRole('button', { name: 'Every week' }), 1000); await sleep(900);
      mark('send', 'reviewClick'); await click(page, page.getByRole('button', { name: 'Review' }), 1000); mark('send', 'summary'); await sleep(4200);
    });
  }
  fs.writeFileSync(OUT + '/marks.json', JSON.stringify(Object.assign(fs.existsSync(OUT + '/marks.json') ? JSON.parse(fs.readFileSync(OUT + '/marks.json', 'utf8')) : {}, marks), null, 2));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
