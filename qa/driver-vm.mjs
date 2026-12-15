// Runs unmodified app.mjs in two independent VM module contexts.
// Minimal DOM/event/storage shims support this exact UI; not a real browser.
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { makeWorker } from './local-worker.mjs';

const SITE = 'https://tavli-test.invalid/';
const flush = () => new Promise(resolve => setImmediate(resolve));
const attr = (tag, name) => tag.match(new RegExp('\\b'+name+'="([^"]*)"'))?.[1];

export async function makeVM(root) {
  if (!vm.SourceTextModule) throw Error('Run Node with --experimental-vm-modules for VM mode.');
  const {API} = await import(pathToFileURL(resolve(root, 'config.mjs')));
  if (!API) throw Error('API is not configured in source.');
  const dispatch = await makeWorker(root);
  const clients = [];
  let clock = Date.now();
  async function client() {
    const storage = new Map(), calls = [], errors = [];
    let current, offline = false, href = SITE;
    const ap = new URL(API);
    const localStorage = {
      getItem: k => storage.get(String(k)) ?? null,
      setItem: (k,v) => storage.set(String(k),String(v)),
      removeItem: k => storage.delete(String(k)),
    };
    async function navigate(url) {
      href = new URL(url, href).href;
      let html = '', elements = new Map(), points = new Map(), interval;
      const listeners = new Map(), windowListeners = new Map();
      const makeElement = () => ({value:'', disabled:false, textContent:'', dataset:{}, select(){}});
      const app = { get innerHTML() {return html;}, set innerHTML(v) {
        html = v; elements = new Map(); points = new Map();
        for (const tag of v.match(/<[^>]+>/g)||[]) {
          const id = attr(tag, 'id'), point = attr(tag, 'data-point');
          if (id !== undefined) elements.set(id,makeElement());
          if (point !== undefined) points.set(Number(point), {...makeElement(),dataset:{point}});
        }
      }};
      const document = {
        querySelector: s => s === '#app' ? app : null,
        getElementById: id => elements.get(id)||null,
        querySelectorAll: s => s === '[data-point]' ? [...points.values()] : [],
        documentElement:{lang:'en'}, body:{className:''}, hidden:false,
        addEventListener: (n,f) => listeners.set(n,f)
      };
      const location = {get href(){return href;}};
      const history = {replaceState(_a,_b,url){href=new URL(url,href).href;}};
      const window = {addEventListener:(n,f)=>windowListeners.set(n,f)};
      const clipboard = {text:'',writeText: async t => {clipboard.text=t;}};
      const timers = new Set();
      const old = current;
      if (old) for (const t of old.timers) clearTimeout(t);
      const sandbox = vm.createContext({
        document, window, location, history, localStorage, navigator:{clipboard},
        URL, AbortController, console, confirm:()=>true,
        Date:class extends Date { static now(){return clock;} },
        setTimeout:(f,ms)=>{const t=setTimeout(f,ms);t.unref();timers.add(t);return t;},
        clearTimeout:t=>{timers.delete(t);clearTimeout(t);},
        setInterval:f=>{interval=f;return 1;},
        fetch:async (url,options={})=>{
          const u=new URL(url); if(u.origin!==ap.origin||!u.pathname.startsWith('/api/room')) throw Error('Unexpected network URL');
          const record={path:u.pathname,method:options.method||'GET',
            headers:Object.fromEntries(new Headers(options.headers)), body:options.body?JSON.parse(options.body):null};
          calls.push(record);
          if(offline){record.failed=true;throw Error('Test connection offline');}
          try {
            const response=await dispatch(new Request(url,options));
            record.status=response.status;record.json=await response.clone().json();return response;
          } catch(e){record.failed=true;throw e;}
        }
      });
      const modules = new Map();
      async function moduleFor(identifier) {
        if (modules.has(identifier)) return modules.get(identifier);
        const url = new URL(identifier);
        const code = await readFile(fileURLToPath(url), 'utf8');
        const m = new vm.SourceTextModule(code,{context:sandbox,identifier});
        modules.set(identifier,m);
        return m;
      }
      const entry = await moduleFor(pathToFileURL(resolve(root,'app.mjs')).href);
      await entry.link((specifier, referencing)=>moduleFor(new URL(specifier,referencing.identifier).href));
      await entry.evaluate();
      current={app,elements:()=>elements,points:()=>points,interval:()=>interval,windowListeners,timers,clipboard};
      await flush();
    }
    const c = {
      calls,errors,
      goto:navigate,reload:()=>navigate(href),url:()=>href,
      exists:async id=>current.elements().has(id),
      disabled:async id=>{const e=current.elements().get(id);if(!e)throw Error('No element '+id);return e.disabled;},
      value:async id=>current.elements().get(id)?.value,
      fill:async(id,value)=>{const e=current.elements().get(id);if(!e)throw Error('No input '+id);e.value=value;},
      text:async id=>current.elements().get(id)?.textContent||'',
      click:async id=>{
        const e=current.elements().get(id);if(!e||e.disabled)throw Error('Unavailable button '+id);
        try {if(e.onclick)await e.onclick();else if(id==='join')current.elements().get('joinForm').onsubmit({preventDefault(){}});else throw Error('No handler '+id);}
        catch(err){errors.push(err.message);throw err;} await flush();
      },
      point:async p=>{const e=current.points().get(p);if(!e)throw Error('No board point');await e.onclick();await flush();},
      html:async()=>current.app.innerHTML,
      storage:async key=>localStorage.getItem(key),
      setOffline:async value=>{offline=value;if(!value)current.windowListeners.get('online')?.();},
      clipboard:async()=>current.clipboard.text,
      tick:async()=>{try{await current?.interval()?.();}catch(e){errors.push(e.message);throw e;}await flush();},
      close:async()=>{if(current)for(const t of current.timers)clearTimeout(t);}
    };
    clients.push(c);return c;
  }
  return {url:SITE,api:API,client,
    async pump(){clock+=1500;await Promise.all(clients.map(c=>c.tick()));},
    async close(){await Promise.all(clients.map(c=>c.close()));}
  };
}
