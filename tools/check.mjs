// 本地自检：静态服务 → 无头 Chrome → 全流程交互 + 验收项截图 + 报错收集
import puppeteer from 'puppeteer-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'shots');
fs.mkdirSync(outDir, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const server = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(req.url.split('?')[0] === '/' ? '/index.html' : req.url.split('?')[0]));
  if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end('404'); return; }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`;

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist', '--use-angle=metal']
});
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 });
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ok = (name, cond, extra = '') => console.log(`${cond ? 'PASS' : 'FAIL'} · ${name}${extra ? ' · ' + extra : ''}`);

await page.evaluateOnNewDocument(() => {
  const orig = window.requestAnimationFrame;
  let first = true;
  window.requestAnimationFrame = cb => orig(t => { if (first) { window.__firstFrame = performance.now(); first = false; } cb(t); });
});
await page.goto(url, { waitUntil: 'load' });
console.log('脚本完成(ms):', await page.evaluate(() => Math.round(performance.now())), '首帧(ms):', await page.evaluate(() => Math.round(window.__firstFrame || 0)));
await sleep(1000);
await page.screenshot({ path: path.join(outDir, '01-initial.png') });

// A2 边界：极小幅度
await page.$eval('#nl-input', e => { e.value = '美联储降息 5 个基点'; });
await page.click('#btn-parse');
await page.click('#btn-run');
await page.waitForFunction(() => document.querySelector('#phase').innerText.includes('传导完成'), { timeout: 40000 });
const small = await page.$$eval('.mrow', els => els.map(e => e.querySelector('.m-val').innerText));
ok('A2 极小幅度下所有市场有数值', small.every(v => v !== '—'), small.join(' '));

// 未识别输入
await page.$eval('#nl-input', e => { e.value = '今天天气不错'; });
await page.click('#btn-parse');
await sleep(150);
ok('未识别输入禁用运行', await page.$eval('#btn-run', e => e.disabled));

// 识别卡：推断标记
await page.$eval('#nl-input', e => { e.value = '降息'; });
await page.click('#btn-parse');
await sleep(150);
const tags = await page.$$eval('#parse-card .tag-def', els => els.length);
ok('C1 推断字段有默认标记', tags >= 2, `${tags} 个`);
await page.screenshot({ path: path.join(outDir, '02-parsed.png') });

// 换算说明
await page.$eval('#nl-input', e => { e.value = '油价上涨10美元'; });
await page.click('#btn-parse');
await sleep(150);
ok('C1 幅度换算说明', (await page.$eval('#parse-card', e => e.innerText)).includes('折算'));

// 完整运行：降息 25bp
await page.$eval('#nl-input', e => { e.value = '美联储降息 25 个基点'; });
await page.click('#btn-parse');
await page.click('#btn-run');
await sleep(1300);
await page.screenshot({ path: path.join(outDir, '03-shockwave.png') });
await sleep(1800);
await page.screenshot({ path: path.join(outDir, '04-running.png') });
await page.waitForFunction(() => document.querySelector('#phase').innerText.includes('传导完成'), { timeout: 40000 });
await sleep(400);
await page.screenshot({ path: path.join(outDir, '05-done.png') });
ok('URL hash 写入情景', (await page.evaluate(() => location.hash)).includes('type=rate'));

// 下钻
await page.click('.mrow[data-id="ny"]');
await sleep(1000);
await page.screenshot({ path: path.join(outDir, '06-market.png') });
const rows = await page.$$('#detail .d-row');
await rows[0].click();
await sleep(400);
const rows2 = await page.$$('#detail .d-row');
await rows2[2].click();
await sleep(400);
await page.screenshot({ path: path.join(outDir, '08-stock.png') });
const detailText = await page.$eval('#detail', e => e.innerText);
ok('C2 个股贡献表含强度与敏感度数字', /强度[\s\S]*敏感度/.test(detailText) && /-1\.00/.test(detailText));

// 油价：渠道错层
await page.click('.preset[data-id="oil-up-15"]');
await sleep(3200);
await page.screenshot({ path: path.join(outDir, '09-oil-channels.png') });
await page.screenshot({ path: path.join(outDir, '09b-oil-zoom.png'), clip: { x: 380, y: 240, width: 680, height: 520 } });

// 强度调节（不重建几何）
await page.$eval('#strength', e => { e.value = '1.6'; e.dispatchEvent(new Event('input', { bubbles: true })); });
await sleep(600);
ok('强度调节后仍正常运行', (await page.$$eval('.mrow', els => els.length)) === 14);

// 图例隔离
await page.click('#legend .lg-row[data-ch="rates"]');
await sleep(500);
await page.screenshot({ path: path.join(outDir, '10-isolate.png') });
await page.click('#legend .lg-row[data-ch="rates"]');

// 排序 + 对比
await page.click('#sort button[data-v="abs"]');
await page.click('.preset[data-id="tariff-up-10"]');
await page.waitForFunction(() => document.querySelector('#phase').innerText.includes('传导完成'), { timeout: 40000 });
await page.$eval('#cmp', e => { e.checked = true; e.dispatchEvent(new Event('change', { bubbles: true })); });
await sleep(400);
const cmpText = await page.$eval('#market-list', e => e.innerText);
ok('C8 对比上次显示', cmpText.includes('上次'));
await page.screenshot({ path: path.join(outDir, '11-compare.png') });

// 速度 + 键盘
await page.click('#speed button[data-v="2"]');
const tBefore = await page.evaluate(() => parseFloat(document.querySelector('#time').innerText));
await page.keyboard.press('r');
await sleep(500);
const tAfter = await page.evaluate(() => parseFloat(document.querySelector('#time').innerText));
ok('键盘 R 回放生效', tAfter < tBefore, `${tBefore}s → ${tAfter}s`);
await page.keyboard.press('Escape');
await sleep(200);

// 参数表
await page.click('#btn-params');
await sleep(300);
await page.screenshot({ path: path.join(outDir, '12-params.png') });
ok('C12 参数表弹窗', await page.$eval('#modal', e => !e.classList.contains('hidden')));
await page.keyboard.press('Escape');
await sleep(200);

// 截图导出（不报错即可）
const shotErr = await page.evaluate(() => {
  try { document.querySelector('#btn-shot').click(); return null; } catch (e) { return String(e); }
});
ok('C9 导出截图不报错', !shotErr, shotErr || '');

// 悬停信息框（取一个当前可见的节点，精确移动到其屏幕位置）
const target = await page.evaluate(() => {
  const { globe, nodeLayer } = window.__app;
  for (const [id, n] of nodeLayer.nodes) {
    const p = globe.project(n.vec);
    if (p.visible && p.x > 320 && p.x < 1000 && p.y > 260 && p.y < 760) return { id, x: p.x, y: p.y };
  }
  return null;
});
await page.mouse.move(target.x - 4, target.y - 4);
await sleep(60);
await page.mouse.move(target.x, target.y);
await sleep(150);
const ttText = await page.$eval('#tooltip', e => e.classList.contains('hidden') ? '' : e.innerText);
ok('悬停信息框', ttText.length > 0, `${target.id} · ${ttText.replace(/\n+/g, ' | ')}`);
await page.screenshot({ path: path.join(outDir, '12b-hover.png') });

// 清除
await page.click('#btn-clear');
await sleep(400);
ok('C11 清除情景', await page.$eval('#phase', e => e.innerText.includes('选择情景')));
await page.screenshot({ path: path.join(outDir, '13-cleared.png') });

console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close();
server.close();
