// Actual Chromium UI automation. Two fresh browser contexts, no personal profile.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { serveLocal } from './local-worker.mjs';
export async function makeBrowser(root,{liveUrl,api}) {
  const server = liveUrl ? null : await serveLocal(root);
  const url = liveUrl || server.url;
  api = liveUrl ? api : server.api;
  let browser;
  try {
    browser=await chromium.launch({
      headless:process.env.TAVLI_HEADFUL!=='1',
      ...(process.env.TAVLI_CHROMIUM ? {executablePath:process.env.TAVLI_CHROMIUM} : {})
    });
  }catch(e){await server?.close();throw e;}
  const origin=new URL(url).origin, apiOrigin=new URL(api).origin;
  async function client() {
    const context = await browser.newContext({serviceWorkers:'block',viewport:{width:1100,height:850}});
    // Only the explicitly selected site and room API. Never use a user's profile.
    await context.route('**/*',route=>{
      const u=new URL(route.request().url());
      return ((u.origin===origin&&!u.pathname.startsWith('/api/'))||
        (u.origin===apiOrigin&&u.pathname.startsWith('/api/room'))) ? route.continue() : route.abort();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    const calls=[], errors=[], records=new WeakMap();
    const isRoom = r=>{const u=new URL(r.url());return u.origin===apiOrigin&&u.pathname.startsWith('/api/room');};
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{
      if(!isRoom(r))return;
      const record={path:new URL(r.url()).pathname,method:r.method(),headers:null,body:r.postDataJSON()};
      calls.push(record);records.set(r,record);
      r.allHeaders().then(h=>record.headers=h).catch(()=>{record.headers={};});
    });
    page.on('response',async r=>{
      const record=records.get(r.request());if(!record)return;
      record.status=r.status();
      try{record.json=await r.json();}catch{record.failed=true;}
    });
    page.on('requestfailed',r=>{const rec=records.get(r);if(rec)rec.failed=true;});
    const byId=id=>page.locator('#'+id);
    const ready=async()=>{
      await page.locator('#app button').first().waitFor();
      const src=await page.locator('script[type="module"][src]').first().getAttribute('src');
      if(!src||!/(?:^|\/)app\.mjs\?v=015$/.test(src))throw Error('Published page is not the expected app.mjs?v=015 build.');
    };
    return {calls,errors,
      goto:async url=>{const r=await page.goto(url,{waitUntil:'domcontentloaded'});if(!r?.ok())throw Error('Site navigation failed');await ready();},
      reload:async()=>{await page.reload({waitUntil:'domcontentloaded'});await ready();},
      url:()=>page.url(),
      exists:async id=>await byId(id).count()>0,
      disabled:id=>byId(id).isDisabled(),
      value:id=>byId(id).inputValue(),
      fill:(id,value)=>byId(id).fill(value),
      text:async id=>await byId(id).count()?await byId(id).textContent():'',
      click:id=>byId(id).click(),
      point:point=>page.locator(`[data-point="${point}"]`).press('Enter'),
      html:()=>page.locator('#app').innerHTML(),
      storage:key=>page.evaluate(k=>localStorage.getItem(k),key),
      setOffline:value=>context.setOffline(value),
      // Clipboard permissions vary by browser; invite validity is tested via input.
      clipboard:null,
      close:()=>context.close()
    };
  }
  return {url,api,client,pump:()=>new Promise(r=>setTimeout(r,150)),
    async close(){try{await browser.close();}finally{await server?.close();}}
  };
}
