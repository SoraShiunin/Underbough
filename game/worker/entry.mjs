import {handleRooms} from './rooms.mjs';
export default {
  async fetch(request,env) {
    const url=new URL(request.url);
    // Keep the game, room API and browser saves on the host running this fork.
    if(url.pathname.startsWith('/api/multi/'))return handleRooms(request,env);
    if(url.pathname==='/'||url.pathname==='/index.html'){
      if(request.method!=='GET'&&request.method!=='HEAD')
        return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
      if(!env.ASSETS)return new Response('Client assets unavailable',{status:503});
      // The room code stays in the browser URL, outside the asset cache key.
      const payload=await env.ASSETS.fetch(new Request(new URL('/underbough.bin',url),{method:request.method}));
      if(!payload.ok)return payload;
      const page=new Response(payload.body,payload);
      page.headers.set('Content-Type','text/html; charset=utf-8');
      page.headers.delete('Content-Disposition');
      page.headers.set('Cache-Control','no-cache');
      return page;
    }
    if(env.ASSETS&&/^\/media\/[0-9a-f]{32}\.(?:webp|jpg|mp3)$/.test(url.pathname)){
      const asset=await env.ASSETS.fetch(request);
      if(!asset.ok)return asset;
      const response=new Response(asset.body,asset);
      response.headers.set('Cache-Control','public, max-age=31536000, immutable');
      return response;
    }
    if(env.ASSETS)return env.ASSETS.fetch(request);
    return new Response('Not found',{status:404});
  }
};
