// Run after "python -B build-multi.py --sites". All requests stay in memory.
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import worker from '../worker/entry.mjs';

const root=new URL('../dist/client/',import.meta.url);
assert.ok(!existsSync(new URL('index.html',root)),'A static index would bypass domain routing');
const body=readFileSync(new URL('underbough.bin',root));
assert.ok(body.includes('underbough.biomes.v3'));
for(const origin of ['https://games.example','http://127.0.0.1:8787']){
  let reads=0;
  const env={ASSETS:{async fetch(req){
    reads++;
    const path=new URL(req.url).pathname;
    if(/^\/media\/[0-9a-f]{32}\.(?:webp|jpg|mp3)$/.test(path))
      return new Response(readFileSync(new URL(path.slice(1),root)));
    assert.equal(req.url,origin+'/underbough.bin');
    return new Response(req.method==='HEAD'?null:body,{headers:{'Content-Type':'application/octet-stream'}});
  }}};
  const request=(path,method='GET')=>worker.fetch(new Request(origin+path,{method}),env);
  assert.equal((await request('/','POST')).status,405);
  assert.equal((await request('/api/multi/rooms')).status,503,'No database configured');
  assert.equal(reads,0);
  const home=await request('/?room=example&biome=3');
  assert.equal(home.status,200);
  assert.equal(home.headers.get('Location'),null);
  assert.match(home.headers.get('Content-Type'),/^text\/html/);
  assert.ok(body.equals(Buffer.from(await home.arrayBuffer())));
  const head=await request('/index.html','HEAD');
  assert.equal(head.status,200);
  assert.equal(head.body,null);
  assert.equal(reads,2);
  const assets=[...new Set(body.toString('utf8').match(/\/media\/[0-9a-f]{32}\.(?:webp|jpg|mp3)/g))];
  assert.ok(assets.length);
  for(const path of assets){
    const res=await request(path);
    assert.match(res.headers.get('Cache-Control'),/immutable/);
    const bytes=await res.arrayBuffer();
    const hex=Buffer.from(await crypto.subtle.digest('SHA-256',bytes)).toString('hex');
    assert.equal(hex.slice(0,32),path.split('/').pop().split('.')[0]);
  }
}
console.log('Verified local and custom origins, room routing and client query handling.');
