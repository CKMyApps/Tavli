// In-memory Durable Object storage adapter for the repository's real worker.
// No network deployment, persistent storage or Cloudflare credentials.
import { pathToFileURL } from 'node:url';
import { resolve, extname, sep } from 'node:path';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';

export async function makeWorker(root) {
  const { default: worker, Room } = await import(pathToFileURL(resolve(root, 'worker/index.mjs')));
  const rooms = new Map();
  const env = { ROOMS: {
    idFromName: name => name,
    get(name) {
      if (!rooms.has(name)) {
        let committed = new Map(), tail = Promise.resolve();
        const storage = { transaction(fn) {
          const job = tail.then(async () => {
            const draft = structuredClone(committed);
            const result = await fn({
              get: async key => structuredClone(draft.get(key)),
              put: async (key, value) => { draft.set(key, structuredClone(value)); }
            });
            committed = draft;
            return result;
          });
          tail = job.catch(() => {});
          return job;
        }};
        rooms.set(name, new Room({ storage }));
      }
      return rooms.get(name);
    }
  }};
  return request => worker.fetch(request, env);
}

const types = {'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript',
  '.css':'text/css','.webmanifest':'application/manifest+json','.png':'image/png',
  '.jpg':'image/jpeg','.ico':'image/x-icon'};

export async function serveLocal(root) {
  const dispatch = await makeWorker(root);
  let origin;
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, origin);
      if (url.pathname.startsWith('/api/')) {
        const chunks = [];
        for await (const chunk of req) chunks.push(chunk);
        const body = Buffer.concat(chunks);
        const response = await dispatch(new Request(url, {
          method: req.method, headers: req.headers,
          ...(body.length ? {body} : {})
        }));
        res.writeHead(response.status, Object.fromEntries(response.headers));
        return res.end(Buffer.from(await response.arrayBuffer()));
      }
      if (url.pathname === '/config.mjs') {
        // Override only the HTTP response; the checked-out config remains untouched.
        res.writeHead(200, {'Content-Type':'text/javascript','Cache-Control':'no-store'});
        return res.end(`export const API = ${JSON.stringify(origin)};\n`);
      }
      const file = resolve(root, '.' + (url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname)));
      if (!file.startsWith(resolve(root) + sep)) { res.writeHead(403); return res.end(); }
      const data = await readFile(file);
      res.writeHead(200, {'Content-Type':types[extname(file)]||'application/octet-stream','Cache-Control':'no-store'});
      res.end(data);
    } catch (e) { res.writeHead(e.code === 'ENOENT' ? 404 : 500); res.end(); }
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  origin = 'http://127.0.0.1:' + server.address().port;
  return { url: origin+'/', api: origin, close: () => new Promise(resolve => { server.close(resolve); server.closeAllConnections?.(); }) };
}
