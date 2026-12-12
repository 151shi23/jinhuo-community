/* 皮肤专项验证（v1.2.0 无假图包）：确认缺失皮肤贴图走 onerror→染色回落，角色不空白不乱 */
const { chromium } = require('playwright');
const BASE = 'http://localhost:5000';
const RUN = 'jiling-run';
const exec = '/root/.cache/ms-playwright/chromium-1161/chrome-linux/chrome';
const EMAIL = 'game-dev-test@example.com', PASS = (process.env.E2E_PASSWORD || '');
let pass=0, fail=0;
const ok = (n,c,d) => { (c?pass++:fail++); console.log((c?'PASS ':'FAIL ')+n+(d?'  | '+String(d).slice(0,220):'')); };
const sleep = ms => new Promise(r=>setTimeout(r,ms));
(async () => {
  const r = await fetch(BASE+'/api/auth/login-password',{method:'POST',headers:{'Content-Type':'application/json','sec-fetch-site':'same-origin'},body:JSON.stringify({email:EMAIL,password:PASS})});
  const tok = ((await r.json()).user||{}).token;
  const browser = await chromium.launch({ executablePath: exec });
  const ctx = await browser.newContext({ viewport:{width:900,height:900}, isMobile:true, hasTouch:true });
  await ctx.addInitScript((t)=>{ try{window.localStorage.setItem('user',JSON.stringify({id:37,email:'x',nickname:'skincheck',token:t}));}catch(e){} try{window.localStorage.setItem('token',t);}catch(e){} }, tok);
  const page = await ctx.newPage();
  const netFail = [];
  page.on('requestfailed', req => { const u=req.url(); if(u.includes('/assets/')&&/\.png/.test(u)) netFail.push((req.failure()?.errorText||'?')+' >> '+u.split('/assets/')[1]); });
  await page.goto(BASE+'/games/'+RUN+'/play',{waitUntil:'load',timeout:120000});
  const frame = await (async()=>{ for(let i=0;i<100;i++){ await sleep(800); const f=page.frames().find(x=>x!==page.mainFrame()); if(f)return f; } return null; })();
  ok('iframe 就绪', !!frame);
  let st=null; for(let i=0;i<80;i++){ await sleep(800); try{st=await frame.evaluate(()=>window.__jilingState&&window.__jilingState());}catch(e){} if(st&&st.state==='menu')break; }
  ok('到主菜单', !!st&&st.state==='menu', JSON.stringify(st));

  // 1) img onload/onerror 是否触发（candy 素材缺失场景）
  const imgProbe = await frame.evaluate(() => new Promise(res => {
    const im = new Image();
    let got = null;
    im.onload = () => { got='onload'; res(got); };
    im.onerror = () => { got='onerror'; res(got); };
    im.src = 'candy_run.png'; // 相对 assets 目录
    setTimeout(() => res(got || 'timeout-no-event'), 4000);
  }));
  ok('candy_run.png img 事件触发', imgProbe === 'onerror', '结果=' + imgProbe + '（onerror→应走染色回落）');

  // 2) 读 SKINS 各皮肤 sprite 是否有素材
  const skinState = await frame.evaluate(() => {
    const out = {};
    try { out.skins = (typeof SKINS!=='undefined'?SKINS:[]).map(s=>({id:s.id, hasSprite: !!(s.sprite && SKIN_KEYS.some(k=>s.sprite[k]))})); } catch(e){ out.skinsErr=e.message; }
    return out;
  });
  const noArt = (skinState.skins||[]).filter(s=>!s.hasSprite).map(s=>s.id);
  ok('6 套无素材皮肤（candy/forest/ocean/lava/shadow/gold）确认无独立贴图 → 走染色回落', 
    ['candy','forest','ocean','lava','shadow','gold'].every(x=>noArt.includes(x)), '无素材集=' + JSON.stringify(noArt));

  // 3) 列出网络层失败（应只剩 404-class onerror 触发，无空白）
  await sleep(1000);
  console.log('  skin 相关失败请求(' + netFail.length + '):', JSON.stringify(netFail.slice(0,8)));
  ok('皮肤资源失败均为不存在的 6 套(预期)', netFail.every(f=>/candy|forest|ocean|lava|shadow|gold/.test(f)), JSON.stringify(netFail.slice(0,3)));

  // 4) 切到 candy 皮肤，读 SKIN_CACHE（应被染色构建，非空）
  await frame.evaluate(() => { try { if (typeof trySetSkin==='function') trySetSkin(SKINS.findIndex(s=>s.id==='candy')); } catch(e){} });
  await sleep(600);
  const cache = await frame.evaluate(() => {
    const out={}; try{ for(const k of SKIN_KEYS){ out[k]=!!(SKIN_CACHE&&SKIN_CACHE[k]); } }catch(e){ out.err=e.message; }
    try { out.skinIdx = G && G.skinIdx; } catch(e){}
    return out;
  });
  ok('切 candy 后 SKIN_CACHE 各帧已构建(染色回落生效)', ['run','run2','slide','idle'].every(k=>cache[k]), JSON.stringify(cache));
  await browser.close();
  console.log(`\n=== 皮肤专项验证：${pass}/${pass+fail} 通过 ===`);
  process.exit(fail?1:0);
})().catch(e=>{ console.error('FATAL', e.message); process.exit(1); });