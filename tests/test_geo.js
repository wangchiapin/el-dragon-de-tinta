// 限台灣開關：開關開／關、台灣／國外、付費／沒付費老師的連結、判斷不到國家、讀取失敗（網路全部是假的）
const T = require('./common');
const { ok, C, CID, M } = T;
const SID = 'setdragon001';
const SEED = { [C]: { classes: { [CID]: { owner: 'paid1', slot: 0, name: '班', showBoard: false, updatedAt: 1 }, classfree0001: { owner: 'free1', slot: 0, name: '班', showBoard: false, updatedAt: 1 } },
  shared_dragon: { [SID]: { owner: 'paid1', name: '範圍', builtin: ['food', 'animal'], custom: [], updatedAt: 1 }, setfree00001: { owner: 'free1', name: '範圍', builtin: ['food'], custom: [], updatedAt: 1 } }, class_scores: {} }, [M]: {} };

(async () => {
  const browser = await T.launch();
  // on：開關（true／false／'none' 沒有文件／'err' 讀不到）；cc：國家；geo2：第一個服務壞掉、第二個給的國家；tz：時區；pass：付費檢查 'err'＝斷線
  async function run(label, { qs = '', on = true, free = 0, used, cc = 'MX', geo2 = null, tz = 'America/Mexico_City', pass, delay = 0, want }, fn){
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: tz });
    const page = await ctx.newPage(), errors = [], calls = [];
    page.on('pageerror', e => errors.push(e.message));
    const json = (r, status, body) => r.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
    await page.route('**/*', async r => {
      const u = r.request().url();
      if(u.startsWith('http://localhost')) return r.continue();
      if(u.includes('/portalStatus/geo-dragon')){ calls.push('sw'); if(delay) await new Promise(f => setTimeout(f, delay)); return on === 'err' ? r.abort() : on === 'none' ? json(r, 404, {}) : json(r, 200, { fields: Object.assign({ on: { booleanValue: on } }, free === null ? {} : { free: { integerValue: String(free) } }) }); }
      if(u.includes('geojs.io')){ calls.push('geo1'); return cc ? json(r, 200, { country: cc }) : r.abort(); }
      if(u.includes('country.is')){ calls.push('geo2'); return geo2 ? json(r, 200, { country: geo2 }) : r.abort(); }
      if(u.includes('/abroad_ok/')){ const o = u.split('/abroad_ok/')[1].split('?')[0]; calls.push('pass:' + o); return pass === 'err' ? r.abort() : json(r, o === 'paid1' ? 404 : 403, {}); }
      if(/\.js(\?|$)/.test(u)) return r.fulfill({ status: 200, contentType: 'application/javascript', body: '' });
      return r.abort();
    });
    await page.addInitScript('window.__SEED=' + JSON.stringify(SEED) + ';'); await page.addInitScript(T.MOCK);
    if(used !== undefined) await page.addInitScript(n => { if(!localStorage.getItem('hg.free.dragon')) localStorage.setItem('hg.free.dragon', n); }, used);
    await page.goto(T.BASE + '/index.html' + qs);
    if(fn) await fn(page);
    else {
      if(want === 'play') await page.waitForSelector('#themeGrid button'); else await page.waitForSelector('#fatal');
      await page.waitForTimeout(150);
      const locked = !!(await page.$('#geoDm'));
      ok(locked === (want === 'lock'), label + ' → ' + (want === 'lock' ? '鎖住' : '可以玩'), calls);
      if(want === 'play'){ if(qs.includes('class=')) await page.fill('#nameInp', 'Ana'); await page.click('#startBtn'); await page.waitForTimeout(150); ok((await T.st(page)).state === 'play', label + '：真的能開始'); }
    }
    ok(errors.length === 0, label + '：沒有頁面錯誤', errors);
    await ctx.close(); return calls;
  }
  const c0 = await run('開關沒設定過、在國外', { on: 'none', want: 'play' });
  ok(c0.join() === 'sw', '開關沒開時不查國家', c0);
  await run('開關關、在國外', { on: false, want: 'play' });
  await run('開關讀不到、在國外', { on: 'err', want: 'play' });
  await run('開關開、在台灣', { cc: 'TW', want: 'play' });
  await run('開關開、在國外', { want: 'lock' });
  await run('國外＋?preview 不能繞過', { qs: '?preview', want: 'lock' });
  await run('第一個服務壞、第二個說台灣', { cc: null, geo2: 'TW', want: 'play' });
  await run('第一個服務壞、第二個說墨西哥', { cc: null, geo2: 'MX', tz: 'Asia/Taipei', want: 'lock' });
  await run('兩個服務都壞、台灣時區', { cc: null, tz: 'Asia/Taipei', want: 'play' });
  await run('兩個服務都壞、墨西哥時區', { cc: null, want: 'lock' });
  for(const [n, paid, free] of [['班級連結', '?class=' + CID, '?class=classfree0001'], ['練習範圍', '?d=' + SID, '?d=setfree00001'], ['練習連結 ?th=', '?th=food-animal&o=paid1', '?th=food-animal&o=free1'], ['老師自己開遊戲', '?o=paid1', '?o=free1']]){
    const c = await run('國外・付費老師的' + n, { qs: paid, want: 'play' }); ok(c.includes('pass:paid1'), n + '：查的是這位老師', c);
    await run('國外・沒付費老師的' + n, { qs: free, want: 'lock' });
    await run('台灣・沒付費老師的' + n, { qs: free, cc: 'TW', want: 'play' });
  }
  await run('國外・舊的 ?th= 連結（沒有老師代號）', { qs: '?th=food-animal', want: 'lock' });
  await run('國外・付費檢查斷線時不誤擋', { qs: '?d=' + SID, pass: 'err', want: 'play' });
  const lockTxt = p => T.txt(p, '#fatal'), count = p => p.evaluate(() => localStorage.getItem('hg.free.dragon'));
  const dm = async (p, n) => {
    ok(await p.$eval('#geoDm', a => a.href) === 'https://ig.me/m/cadadiaunosminutos_ben_chino', n + '：按鈕連到 IG 私訊');
    ok(await p.$eval('#geoDm', a => { const r = a.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2).closest('#geoDm') === a; }), n + '：按鈕按得到');
    ok(!/[\u4e00-\u9fff]/.test(await lockTxt(p)), n + '：沒有中文');
    const sz = await p.evaluate(() => [...document.querySelectorAll('#fatal [lang=en]')].every(e => parseFloat(getComputedStyle(e).fontSize) < parseFloat(getComputedStyle(e.previousElementSibling).fontSize)));
    ok(sz, n + '：英文比西文小');
  };
  await run('0 次的鎖定畫面', {}, async page => {
    await page.waitForSelector('#geoDm'); const t = await lockTxt(page);
    ok(t.includes('🔒') && t.includes('solo está disponible en Taiwán') && t.includes('only available in Taiwan') && t.includes('Escríbeme') && t.includes('Message me'), '限台灣：西文＋英文', t);
    await dm(page, '限台灣'); if(process.env.SHOT) await page.screenshot({ path: process.env.SHOT + '/lock_tw.png' });
  });
  await run('國外免費 2 次', { free: 2 }, async page => {
    await page.waitForSelector('#themeGrid button');
    await T.startPlay(page); ok(await count(page) === '1', '開始第 1 局記 1 次');
    await T.toResult(page); ok(!(await page.$('#geoDm')), '第 1 局玩完不鎖');
    await page.click('#againBtn'); await page.waitForTimeout(100); ok((await T.st(page)).state === 'play' && await count(page) === '2', '第 2 局照常開始');
    await T.toResult(page); ok(!(await page.$('#geoDm')) && await T.visible(page, '#res'), '最後一局看得到結算畫面');
    await page.click('#againBtn'); await page.waitForSelector('#geoDm'); const t = await lockTxt(page);
    ok((await T.st(page)).state !== 'play' && await count(page) === '2', '第 3 局不能開始，也不多記');
    ok(t.includes('Se acabaron tus partidas gratis') && t.includes("You've used all your free plays") && t.includes('¿Quieres seguir jugando? Escríbeme') && t.includes('Want to keep playing? Message me'), '次數用完：西文＋英文', t);
    await dm(page, '次數用完'); if(process.env.SHOT) await page.screenshot({ path: process.env.SHOT + '/lock_out.png' });
    await page.reload(); await page.waitForSelector('#geoDm'); ok(true, '重新整理還是鎖住');
  });
  await run('最後一局按主選單', { free: 1 }, async page => {
    await page.waitForSelector('#themeGrid button'); await T.startPlay(page); await T.toResult(page);
    await page.click('#toMenuBtn'); await page.waitForSelector('#geoDm'); ok(true, '回主選單時鎖住');
  });
  await run('後台沒填次數、用過 2 次', { free: null, used: 2, want: 'play' });
  await run('後台沒填次數、用過 3 次（預設 3）', { free: null, used: 3, want: 'lock' });
  await run('10 次玩滿', { free: 10, used: 10, want: 'lock' });
  await run('10 改成 20，再玩 10 次', { free: 20, used: 10 }, async page => {
    await page.waitForSelector('#themeGrid button');
    for(let i = 0; i < 10; i++){ await T.startPlay(page).catch(() => {}); await T.toResult(page); if(i < 9) await page.click('#toMenuBtn'); }
    ok(await count(page) === '20', '剛好可以再玩 10 局', await count(page)); await page.click('#toMenuBtn'); await page.waitForSelector('#geoDm'); ok(true, '第 21 局鎖住');
  });
  for(const [n, o] of [['台灣', { cc: 'TW' }], ['付費老師的連結', { qs: '?d=' + SID }], ['開關關著', { on: false }]])
    await run(n + '不限次數', Object.assign({ free: 1, used: 9 }, o), async page => {
      await page.waitForSelector('#themeGrid button'); await T.startPlay(page); await T.toResult(page); await page.click('#toMenuBtn'); await page.waitForTimeout(100);
      ok(!(await page.$('#geoDm')) && await count(page) === '9', n + '：不鎖、不記次數');
    });
  await run('檢查還沒好就按開始（國外）', { delay: 700 }, async page => {
    await page.waitForFunction(() => window.__dragon); await page.click('#startBtn');
    ok((await T.st(page)).state === 'menu', '先不開始'); await page.waitForSelector('#geoDm'); ok((await T.st(page)).state === 'menu', '查完是國外：鎖住、沒開始');
  });
  await run('檢查還沒好就按開始（台灣）', { delay: 700, cc: 'TW' }, async page => {
    await page.waitForFunction(() => window.__dragon); await page.click('#startBtn');
    await page.waitForFunction(() => window.__dragon.state.state === 'play', null, { timeout: 5000 }); ok(true, '查完自動開始');
  });
  T.finish(browser);
})();
