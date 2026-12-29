'use strict';
// A single private, offline browser for any subset of the journal. Nothing
// listens on a port. The authoring command owns all paths and file writes.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const search=[__dirname,path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules')];
const {chromium}=require(require.resolve('playwright',{paths:search}));
const sharp=require(require.resolve('sharp',{paths:search}));

async function run(){
  const args=['--mute-audio','--disable-background-networking','--enable-gpu'];
  if(process.platform==='win32')args.push('--use-angle=d3d11');
  const browser=await chromium.launch({channel:'chrome',headless:true,args});
  try{
    const body=fs.readFileSync(0);
    const page=await browser.newPage({offline:true,serviceWorkers:'block',deviceScaleFactor:1,
      viewport:{width:1440,height:810}});
    page.setDefaultTimeout(75000);
    const errors=[];
    page.on('pageerror',e=>errors.push(String(e)));
    page.on('console',m=>{if(m.type()==='error'||/Underbough:/.test(m.text()))errors.push(m.text())});
    await page.addInitScript(()=>{
      let seed=137;
      Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
      const random=crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues=a=>a instanceof Uint32Array&&a.length===1?a.fill(137):random(a);
    });
    const url='https://underbough.invalid/';
    await page.route('**/*',r=>r.request().url()===url?
      r.fulfill({status:200,body,contentType:'text/html; charset=utf-8'}):r.abort());
    await page.goto(url);
    await page.locator('#open-freecam').click();
    const images=[];
    for(const id of process.argv.slice(2).map(Number)){
      await page.evaluate(id=>{
        const el=document.getElementById('fc-biome');
        if(+el.value!==id){el.value=id;el.dispatchEvent(new Event('change'))}
      },id);
      await page.waitForFunction(id=>window.frameCamera?.ready&&window.frameCamera.id===id,id);
      const image=await page.evaluate(async()=>{
        const f=window.frameCamera;
        const d=f.view.device,pass=d.renderPass;
        if(!pass)throw Error('Use a WebGL2-capable Chrome for journal pictures');
        f.scale=1;f.slow=0;f.rescale(1);
        f.freeze(true);f.clean(true);f.ball(false);f.journalView();
        for(let i=0;i<5;i++){
          f.still=null;f.draw(0,0);
          if(pass.preparingRegions)await pass.preparingRegions;
          if(pass.loading)await pass.loading;
          if(pass.home===f.id||!pass.regions)break;
        }
        pass.history=null;f.still=null;f.draw(0,0);
        const jpeg=f.world.toDataURL('image/jpeg',.974).split(',')[1];
        if(d.gl.getError()||!jpeg||f.world.width!==1440||f.world.height!==810)
          throw Error('Could not render a full-size journal view');
        return jpeg;
      });
      if(errors.length)throw Error(errors.join('\n'));
      const input=Buffer.from(image,'base64');
      if((await sharp(input).stats()).entropy<1)throw Error('Empty frame for biome '+id);
      const webp=await sharp(input).resize(624,351).webp({quality:79,effort:5}).toBuffer();
      images.push(webp.toString('base64'));
    }
    process.stdout.write(JSON.stringify(images));
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e.message);process.exitCode=1});
