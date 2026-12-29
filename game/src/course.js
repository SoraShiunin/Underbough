// Course coordinates are metres. Positive z follows the grain downhill.
const ROUTE_END = 1100;
const TRACK_HALF = 5.3;
const CELL = 12;
const clamp = (v,lo,hi) => Math.min(hi,Math.max(lo,v));
const smooth = (lo,hi,v) => {const a=clamp((v-lo)/(hi-lo),0,1); return a*a*(3-2*a);};
function stream(seed) {
  let s=seed|0;
  return () => {s=(Math.imul(s,1664525)+1013904223)|0; return (s>>>0)/4294967296;};
}
function center(z) {return 10.7*Math.sin(z*.033+.28)+12*Math.sin(z*.018-1.6)+3.7*Math.sin(z*.061+.4);}
function slopeX(z) {return .3531*Math.cos(z*.033+.28)+.216*Math.cos(z*.018-1.6)+.2257*Math.cos(z*.061+.4);}
// Each shelf tips into a short steep runout. The base grade always descends,
// including the first approach, the recovery between drops and the finish.
function altitude(z) {
  const phase=z+13, period=155, cycle=Math.floor(phase/period), local=phase-cycle*period;
  const shelf=cycle+smooth(24,56,local);
  return -.235*z+.65*Math.sin(.047*z+.34)-6.5*shelf;
}
// Two open shelves bring the stream near the trail. Between them it drops
// deeper into the same ravine. Its banks meander separately from the trunk.
function creekOpening(z) {
  return Math.max(smooth(-12,10,z)*(1-smooth(78,106,z)),
    smooth(334,361,z)*(1-smooth(426,458,z)));
}
function creekEdges(z) {
  const opening=creekOpening(z);
  const inner=9.10+1.34*Math.sin(z*.082+.8)+.68*Math.cos(z*.035-.3)-1.48*opening
    +.22*Math.sin(z*.43+.9)+.12*Math.cos(z*.79);
  const width=3.45+.73*Math.sin(z*.087)+opening*(1.72+.65*Math.sin(z*.119-.7));
  return [inner,inner+width];
}
function terrainFloor(z,x) {
  const d=Math.abs(x), shoulder=-.72+.24*Math.sin(z*.17+.61*x);
  const upland=-1.75+.48*Math.sin(z*.042+x*.25);
  if(x<=0)return shoulder+(upland-shoulder)*smooth(5.35,15,d);
  const [a,b]=creekEdges(z),opening=creekOpening(z);
  const bed=-2.91+2.10*opening+.11*Math.cos(z*.095);
  if(d<a)return shoulder+(bed-shoulder)*smooth(5.25,a,d);
  if(d<=b)return bed;
  const bank=Math.max(upland,bed+.82+.31*Math.sin(z*.13));
  return bed+(bank-bed)*smooth(b,b+2.8,d);
}
// Fallen leaves settle into long crescents along a few sheltered trunk shoulders.
function leafBankWidth(z){
  const first=smooth(2,12,z)*(1-smooth(36,51,z));
  const rain=smooth(343,359,z)*(1-smooth(390,404,z));
  const ferns=smooth(743,752,z)*(1-smooth(767,778,z));
  return Math.max(first,rain*.78,ferns*.82)*(3.65+.54*Math.sin(z*.163+.6)+.28*Math.cos(z*.341));
}
function leafBankSide(z){return z<170?-1:1;}
function onLeafBank(z,x){
  const width=leafBankWidth(z),distance=5.32-x*leafBankSide(z);
  return width>.42&&distance>width*.2&&distance<width*.82;
}
function rainAt(z) {return smooth(298,368,z)*(1-smooth(695,785,z));}
const contacts = [
  [22,'leaf',-2.7,1.5],[53,'branch',1.8,2.1],[88,'leaf',.1,1.6],
  [154,'hole',-.6,2.15],[236,'branch',-1.8,2.1],[275,'leaf',2.55,1.65],
  [327,'puddle',.4,1.85],[374,'puddle',-2.7,1.3],[408,'branch',1.9,2.15],
  [469,'hole',2.2,1.95],[554,'puddle',-.85,1.6],[592,'branch',-1.7,2.2],
  [625,'puddle',2.3,1.45],[672,'hole',-1.9,2.15],[761,'leaf',2.55,1.65],
  [795,'branch',-.25,1.7],[845,'leaf',-2.3,1.3],[901,'hole',1.3,2.0],
  [984,'branch',-2.1,2.3],[1025,'leaf',1.15,1.9]
].map(([z,kind,x,r],i)=>({z,kind,x,r,i}));
function repeatTile(image, resolution) {
  const tile=document.createElement('canvas');tile.width=tile.height=resolution*2;
  const g=tile.getContext('2d');
  for(let y=0;y<2;y++)for(let x=0;x<2;x++)g.drawImage(image,x*resolution,y*resolution,resolution,resolution);
  return tile;
}
// The contact and the rendered crooked bough use one world-space centreline.
const BRANCH_Z=[-2.20,-.94,0,1.34,2.22];
const BRANCH_BAND=.48;
function branchZ(o,x){
  const u=clamp((x-o.x+o.r)/(2*o.r),0,1)*(BRANCH_Z.length-1);
  const i=Math.min(BRANCH_Z.length-2,Math.floor(u));
  return o.z+BRANCH_Z[i]+(BRANCH_Z[i+1]-BRANCH_Z[i])*(u-i);
}
function crossesBranch(o,oldZ,oldX,z,x){
  const dx=x-oldX,dz=z-oldZ;
  let lo=0,hi=1;
  if(Math.abs(dx)<1e-6){
    if(Math.abs(oldX-o.x)>o.r)return false;
  }else{
    const t0=(o.x-o.r-oldX)/dx,t1=(o.x+o.r-oldX)/dx;
    lo=Math.max(0,Math.min(t0,t1));hi=Math.min(1,Math.max(t0,t1));
    if(lo>hi)return false;
  }
  const separation=t=>oldZ+dz*t-branchZ(o,oldX+dx*t);
  let min=Math.min(separation(lo),separation(hi)),max=Math.max(separation(lo),separation(hi));
  if(Math.abs(dx)>1e-6){
    for(let i=1;i<BRANCH_Z.length-1;i++){
      const knot=o.x-o.r+2*o.r*i/(BRANCH_Z.length-1),t=(knot-oldX)/dx;
      if(t>lo&&t<hi){const d=separation(t);min=Math.min(min,d);max=Math.max(max,d);}
    }
  }
  return min<=BRANCH_BAND&&max>=-BRANCH_BAND;
}
function perchedBirdMaterial(bird){
  const c=document.createElement('canvas');c.width=190;c.height=146;
  const g=c.getContext('2d');
  const limb=(x,y,cx,cy,ex,ey,width,color)=>{
    g.strokeStyle=color;g.lineWidth=width;g.lineCap='round';g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(cx,cy,ex,ey);g.stroke();
  };
  limb(12,147,29,101,64,78,8,'#514631');limb(64,78,98,51,127,49,5,'#67583b');limb(127,49,150,46,171,38,2.8,'#81704d');
  limb(59,83,42,71,35,63,2.3,'#63563d');limb(83,63,78,48,79,34,2.1,'#716242');
  limb(19,128,40,90,67,76,1.8,'#a49563');limb(68,76,97,54,118,51,1.15,'#aea274');
  g.drawImage(bird,85,-2,78,55);return c;
}
function branchMaterial(wood){
  const c=document.createElement('canvas'),w=480,h=108;c.width=w;c.height=h;
  const g=c.getContext('2d'),rng=stream(61583);
  const mid=t=>83-11*t+3.1*Math.sin(8.7*t)+2.4*Math.cos(21*t);
  const r=t=>3.0+15.2*Math.pow(t,.67)+3.3*Math.pow(Math.sin(Math.PI*t),2);
  const line=(x,y,kx,ky,ex,ey,width)=>{
    g.lineWidth=width;g.lineCap='round';g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(kx,ky,ex,ey);g.stroke();
  };
  g.fillStyle=g.strokeStyle='#755439';
  g.beginPath();g.moveTo(2,mid(0));
  for(let i=0;i<=72;i++){const t=i/72;g.lineTo(2+462*t,mid(t)-r(t)*(1+.035*Math.sin(t*56)));}
  for(let i=72;i>=0;i--){const t=i/72;g.lineTo(2+462*t,mid(t)+r(t));}
  g.closePath();g.fill();
  for(const [x,y,kx,ky,ex,ey,thick] of [
    [262,73,272,62,281,55,7],[280,55,291,51,303,46,3.8],[303,46,315,38,327,39,1.9],
    [282,55,285,45,282,37,2],[374,69,385,68,398,59,5.5],[398,59,408,51,423,54,2.4],
    [116,89,129,89,146,101,2.2]]){
    line(x,y,kx,ky,ex,ey,thick);
  }
  g.globalCompositeOperation='source-atop';
  g.save();g.translate(0,h);g.rotate(-Math.PI/2);
  g.drawImage(wood,wood.width*.03,0,wood.width*.087,wood.height,0,0,h,w);
  g.restore();
  const grad=g.createLinearGradient(0,51,0,99);
  grad.addColorStop(0,'rgba(215,166,101,.15)');grad.addColorStop(.32,'rgba(193,149,89,.31)');
  grad.addColorStop(.63,'rgba(67,50,37,.09)');grad.addColorStop(1,'rgba(25,27,22,.55)');
  g.fillStyle=grad;g.fillRect(0,0,w,h);
  for(let i=0;i<80;i++){
    const t=rng(),x=2+462*t,y=mid(t)+(rng()*1.7-.85)*r(t),len=3+rng()*24;
    g.strokeStyle=i%4?'rgba(61,44,31,.31)':'rgba(218,175,114,.47)';
    line(x,y,x+len*.48,y+(rng()-.5)*2,x+len,y+(rng()-.5)*3,.45+rng()*.95);
  }
  g.globalCompositeOperation='source-over';
  const y=mid(1);
  g.fillStyle='#775439';g.beginPath();g.ellipse(463,y,5.1,18.1,-.13,0,Math.PI*2);g.fill();
  g.fillStyle='#bb9464';g.beginPath();g.ellipse(463.6,y-.35,3.65,15.2,-.13,0,Math.PI*2);g.fill();
  g.strokeStyle='rgba(100,67,44,.69)';line(462,y+7,466,y,461.6,y-7,.85);
  return c;
}
function creekBankMaterial(forestFloor){
  // The left and right halves meet the water at their common edge. A wet shingle
  // margin merges into the native forest floor further up each bank.
  const unit=192,w=2*unit,c=document.createElement('canvas');
  c.width=w;c.height=unit;const g=c.getContext('2d'),rng=stream(83001);
  g.drawImage(forestFloor,0,0,w,unit);
  const shaded=g.createLinearGradient(0,0,w,0);
  shaded.addColorStop(0,'rgba(40,48,30,0)');
  shaded.addColorStop(.26,'rgba(45,53,35,.17)');
  shaded.addColorStop(.41,'rgba(42,49,39,.63)');
  shaded.addColorStop(.5,'rgba(31,43,41,.86)');
  shaded.addColorStop(.60,'rgba(42,49,39,.62)');
  shaded.addColorStop(.76,'rgba(45,53,35,.13)');
  shaded.addColorStop(1,'rgba(40,48,30,0)');
  g.fillStyle=shaded;g.fillRect(0,0,w,unit);
  for(let i=0;i<1650;i++){
    const d=Math.pow(rng(),1.72)*.89;
    const px=unit+(rng()<.5?-d:d)*unit,py=rng()*unit;
    const rad=.42+2.35*Math.pow(rng(),2.3),angle=(rng()-.5)*1.8;
    const value=49+Math.floor(rng()*58);
    g.fillStyle='rgb('+value+','+(value+3)+','+(value-5)+')';
    g.beginPath();g.ellipse(px,py,rad,rad*(.44+rng()*.39),angle,0,2*Math.PI);g.fill();
    if(rad>1.3){g.fillStyle='rgba(197,194,163,.45)';g.fillRect(px-.35*rad,py-.38*rad,rad*.66,.5);}
  }
  const banks=document.createElement('canvas');banks.width=banks.height=w;
  const context=banks.getContext('2d');context.drawImage(c,0,0);context.drawImage(c,0,unit);
  return banks;
}
function waterMaterial(grove) {
  // A repeatable strip of broken reflected sky and pine, advected with the
  // current once per ground patch. Narrow riffles gather in shallow bands.
  const tile=document.createElement('canvas'),size=192;tile.width=tile.height=size;
  const g=tile.getContext('2d');
  if(grove)g.drawImage(grove,0,0,size,size);
  const sample=g.getImageData(0,0,size,size).data;
  const im=g.createImageData(size,size),tau=2*Math.PI;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x/size,v=y/size;
    const eddy=1.36*Math.sin(tau*(u+v))+.71*Math.cos(tau*(2*u-3*v));
    const wave=Math.cos(tau*(2*u+7*v)+eddy)+.61*Math.cos(tau*(5*u-11*v)+eddy*.71);
    const stripe=.5+.5*Math.cos(tau*(2*v+.15*Math.sin(tau*u)+.07*Math.cos(tau*3*u)));
    const refX=Math.floor(clamp(.08+.82*u+.055*Math.sin(tau*3*v+eddy)+wave*.015,0,.998)*size);
    const refY=Math.floor((.12+.55*Math.abs(Math.sin(v*Math.PI))+.09*Math.sin(tau*u+wave))*size);
    const l=sample[4*(refY*size+refX)+1];
    const sky=20+42*Math.pow(.5+.5*Math.cos(tau*(u-2*v)+eddy),2.7)+.30*l;
    const crest=Math.pow(Math.max(0,1-Math.abs(wave)*2.65),1.25);
    const chop=.54*Math.sin(tau*(17*u+13*v)+2.4*eddy)+.46*Math.cos(tau*(29*u-21*v)+eddy);
    const foam=crest*(20+131*Math.pow(stripe,2.4))*Math.max(0,.60+chop);
    const edge=smooth(0,.14,u)*(1-smooth(.87,1,u));
    const i=4*(y*size+x);
    im.data[i]=17+sky*.69+foam+(1-edge)*2;
    im.data[i+1]=35+sky*.94+foam*.99+(1-edge)*6;
    im.data[i+2]=36+sky+foam+(1-edge)*2;
    im.data[i+3]=255;
  }
  g.putImageData(im,0,0);return repeatTile(tile,size);
}
class RedwoodCourse {
  constructor(seed,images) {
    this.seed=seed;this.leaves=images['leaves.webp'];this.art=new ForestArt(seed,images);this.hero=new HeroArt(seed,images);
    this.wood=images['heartwood.webp'];
    this.floorTile=images['forest-floor.webp']?repeatTile(images['forest-floor.webp'],320):null;
    this.waterTile=waterMaterial(images['forest-dawn.webp']);
    this.streamBank=creekBankMaterial(images['forest-floor.webp']);this.bough=branchMaterial(this.wood);
    this.perchedBird=perchedBirdMaterial(this.art.birds[0]);
    this.wetWood=this.wetHeartwood(images['forest-dawn.webp']);
    this.waterReflection=this.reflectGrove(images['forest-dawn.webp']);
    this.splashFan=this.makeSplashFan();
    this.soakedLeaves=document.createElement('canvas');
    this.soakedLeaves.width=480;this.soakedLeaves.height=400;
    const wetLeafBrush=this.soakedLeaves.getContext('2d');
    wetLeafBrush.filter='saturate(.67) brightness(.53)';
    wetLeafBrush.drawImage(this.leaves,0,640,768,640,0,0,480,400);

    this.mixedWood=document.createElement('canvas');
    this.mixedWood.width=this.wood.width;this.mixedWood.height=this.wood.height;
    this.mixStep=-1;this.surfaceWood=this.wood;
    this.sectionCache=new Map();this.terrainRows=new Map();this.orderedItems=[];this.cells=new Map();this.lastCell=-Infinity;this.cameraSide=0;this.heading=0;this.bump=0;
    this.bits=[];this.skyTime=0;this.lastZ=null;this.fade=null;
    this.rainLines=[];const r=stream(seed+43);for(let n=0;n<65;n++)this.rainLines.push([r(),r(),.4+r()]);
  }
  wetHeartwood(grove){
    const c=document.createElement('canvas');c.width=this.wood.width;c.height=this.wood.height;
    const g=c.getContext('2d'),w=c.width,h=c.height,rng=stream(29263);
    g.drawImage(this.wood,0,0,w,h);
    g.fillStyle='rgba(12,21,26,.57)';g.fillRect(0,0,w,h);
    if(grove){
      g.save();g.globalAlpha=.16;g.filter='blur(8px) saturate(.55)';
      g.translate(0,h);g.scale(1,-1);g.drawImage(grove,0,0,w,h);g.restore();
    }
    const sheen=g.createLinearGradient(0,0,w,0);
    sheen.addColorStop(0,'rgba(91,129,137,0)');sheen.addColorStop(.24,'rgba(106,146,153,.22)');
    sheen.addColorStop(.47,'rgba(81,117,129,.03)');sheen.addColorStop(.73,'rgba(143,163,158,.19)');
    sheen.addColorStop(1,'rgba(111,147,153,.01)');g.fillStyle=sheen;g.fillRect(0,0,w,h);
    for(let i=0;i<94;i++){
      const x=(.12+rng()*.76)*w,y=rng()*h,rx=(.003+rng()*.022)*w;
      g.strokeStyle='rgba(161,187,190,'+(.055+rng()*.15)+')';g.lineWidth=.55+rng()*.95;
      g.beginPath();g.ellipse(x,y,rx,rx*.08,rng()*.23,Math.PI*.09,Math.PI*.88);g.stroke();
    }
    return c;
  }
  useWetWood(rain){
    const step=Math.round(rain*32);
    if(step===this.mixStep)return;
    this.mixStep=step;
    if(step===0){this.surfaceWood=this.wood;return;}
    if(step===32){this.surfaceWood=this.wetWood;return;}
    const g=this.mixedWood.getContext('2d');
    g.globalAlpha=1;g.drawImage(this.wood,0,0);
    g.globalAlpha=step/32;g.drawImage(this.wetWood,0,0);g.globalAlpha=1;
    this.surfaceWood=this.mixedWood;
  }
  reset() {this.cells.clear();this.terrainRows.clear();this.orderedItems.length=0;this.lastCell=-Infinity;this.lastZ=null;this.cameraSide=0;this.bump=0;this.bits.length=0;}
  cell(index) {
    const rng=stream((Math.imul(index+19,217645199)^this.seed)>>>0),items=[];
    const cellStart=index*CELL,groveIndex=Math.floor(index/7);
    const grove=stream((Math.imul(groveIndex+37,83492791)^this.seed)>>>0);
    const mainBank=grove()<.5?-1:1,groveCentre=groveIndex*7*CELL+(2.0+1.1*grove())*CELL;
    const rootOffset=10.4+grove()*2.5;
    const distance=Math.abs(cellStart+CELL*.5-groveCentre);
    const closeToGrove=1-smooth(7,31,distance);
    for(const side of [-1,1]){
      const clustered=side===mainBank;
      // Buttressed elders occupy the inner edge of one grove. A gap across
      // the ravine reveals the distant photographic canopy between groups.
      const nearChance=clustered?.46+.54*closeToGrove:.68-.55*closeToGrove;
      let rootX=side*(11+rng()*6),rootZ=cellStart+1+rng()*(CELL-2);
      if(rng()<nearChance){
        const elder=clustered&&Math.floor(groveCentre/CELL)===index;
        const height=elder?45+grove()*7:clustered?19+14*closeToGrove+8*rng():16+13*rng();
        const width=elder?21+grove()*3:height*(.33+.13*rng());
        rootX=side*(clustered?rootOffset+(1-closeToGrove)*(2+rng()*9)+(rng()-.5)*3:
          13+(1-closeToGrove)*3+rng()*9);
        rootZ=clamp(groveCentre+(rng()-.5)*9,cellStart+.9,cellStart+CELL-.9)*closeToGrove+
          rootZ*(1-closeToGrove);
        // Keep the full flared roots outside the lane, with more room before a decisive contact.
        const approach=(rootZ>39&&rootZ<59)||(rootZ>129&&rootZ<159);
        rootX=side*Math.max(Math.abs(rootX),TRACK_HALF+width*.33+(approach?3.15:1.05));
        items.push({z:rootZ,x:rootX,height,width,kind:'redwood',variant:Math.floor(rng()*12)});
      }
      const canopyChance=clustered?.62+.30*closeToGrove:.70-.31*closeToGrove;
      if(rng()<canopyChance){
        const h=14+rng()*15+(clustered?8*closeToGrove:0);
        const x=side*(20+rng()*15+(clustered?0:4)),z=cellStart+rng()*CELL;
        items.push({z,x,height:h,width:h*(.31+.12*rng()),kind:'redwood',variant:Math.floor(rng()*12)});
      }
      // A mature fern with smaller fronds and a companion rock makes a clump;
      // the second patch sits in the root shadow or follows the creek shoulder.
      const shoulder=side*(7.4+rng()*2.6);
      for(let patch=0;patch<2;patch++){
        const px=patch===0?shoulder:rootX-side*(2.5+rng()*2.6);
        const pz=patch===0?cellStart+1+rng()*(CELL-2):rootZ;
        const fullness=patch===0?1.18+rng()*.83:1.24+.56*closeToGrove;
        const count=patch===1&&!clustered&&closeToGrove>.65?2:3;
        for(let n=0;n<count;n++){
          const fern=n===0||rng()<.66;
          const size=(n===0?1.72+rng()*.65:.58+rng()*.92)*fullness;
          const width=fern?size*(1.55+rng()*.44):size*(1.3+rng()*.48);
          const height=fern?size*(.83+rng()*.34):size*(.44+rng()*.31);
          const x=side*Math.max(TRACK_HALF+width*.36+.16,Math.abs(px+(rng()-.5)*(patch===0?3.25:5.0)));
          const z=clamp(pz+(rng()-.5)*(patch===0?6.6:8.2),cellStart+.14,cellStart+CELL-.14);
          items.push({z,x,height,width,kind:fern?'fern':'rock',variant:Math.floor(rng()*15)});
        }
      }
    }
    for(let i=0;i<2;i++){
      const z=index*CELL+3.1+i*5.2,[a,b]=creekEdges(z);
      const x=a+(b-a)*((i?.64:.23)+(rng()-.5)*.24);
      items.push({z,x,height:.24+rng()*.53,width:.65+rng()*.91,kind:'rock',creekStone:true,variant:index+i});
    }
    if(index===2)items.push({z:30.3,x:-6.86,height:2.55,width:3.26,kind:'bird',variant:0,perch:true});
    else if(index!==1&&index%9===1)items.push({z:index*CELL+6,x:6.7,height:.46,width:.76,kind:'bird',variant:0});
    // Root sprites at the height of the terrain they occupy. Keep dry trunks out of the creek bed.
    for(const o of items){
      const [a,b]=creekEdges(o.z);
      const opening=creekOpening(o.z);
      if(o.kind==='redwood'&&o.x>a-1.6&&o.x<b+o.width*.32+1.6)o.x=b+2.1+o.width*(.08+.24*opening);
      if(o.kind==='fern'&&o.x>a-.8&&o.x<b+1.1){
        // Ferns root on the banks. Geometry in the channel remains open to the creek.
        const atInner=o.x<(a+b)*.5 && (opening<.6||o.width<1.6) && a>TRACK_HALF+o.width*.65+.65;
        o.x=atInner?Math.max(TRACK_HALF+o.width*.36+.16,a-.7-o.width*.26):b+.64+o.width*.37;
      }
      o.floor=terrainFloor(o.z,o.x)+(o.kind==='bird'&&!o.perch?1.5:0);
    }
    for(const o of contacts){
      const near=o.z-(o.kind==='hole'?3.5:o.kind==='puddle'?2.4:o.kind==='leaf'?1.7:BRANCH_Z[BRANCH_Z.length-1]+.25);
      if(Math.floor(near/CELL)===index)items.push({kind:'contact',z:near,ob:o});
    }
    items.sort((a,b)=>b.z-a.z);
    return items;
  }
  streamAround(z) {
    const near=Math.floor((z-14)/CELL),far=near+17;
    if(near===this.lastCell)return;
    for(const key of this.cells.keys())if(key<near||key>far)this.cells.delete(key);
    for(let i=near;i<=far;i++)if(!this.cells.has(i))this.cells.set(i,this.cell(i));
    this.orderedItems.length=0;
    for(let i=far;i>=near;i--)this.orderedItems.push(...this.cells.get(i));
    for(const zRow of this.terrainRows.keys())if(zRow<near*CELL-4||zRow>(far+1)*CELL)this.terrainRows.delete(zRow);
    this.lastCell=near;
  }
  burst(kind,s) {
    const rng=stream((s.z*193)|0), wet=kind==='puddle', leaf=kind==='leaf';
    const count=wet?28:leaf?19:7;
    const axis=Math.atan(slopeX(s.z)), normalX=Math.cos(axis), normalZ=-Math.sin(axis);
    const x=center(s.z)+normalX*s.x, z=s.z+normalZ*s.x;
    for(let i=0;i<count && this.bits.length<64;i++){
      const side=i%2===0?-1:1;
      // Fan leaves out from the two contact edges so the rolling stripe stays readable.
      const sheet=wet&&i<2;
      const offset=side*(sheet?.52:wet?.34+rng()*.26:leaf?.50+rng()*.35:rng()*.44);
      const forward=s.speed*(sheet?.90:wet?.35+rng()*.30:leaf?.13+rng()*.30:.18+rng()*.48);
      const lateral=side*(sheet?1.05:((wet?3.2:leaf?1.8:.6)+rng()*(wet?5.1:2.4)));
      const behind=leaf?-.38:.12;
      this.bits.push({kind,x:x+offset*normalX+Math.sin(axis)*behind,z:z+offset*normalZ+Math.cos(axis)*behind,
        y:altitude(s.z)+.095,vx:Math.sin(axis)*forward+normalX*lateral,
        vz:Math.cos(axis)*forward+normalZ*lateral,vy:sheet?.68:(wet?1.4:1)+rng()*(wet?4.7:3.3),age:0,
        fan:wet&&i<2?side:0, speed:s.speed, turn:rng()*Math.PI*2, spin:(rng()-.5)*8,variant:i%6,size:wet?.012+rng()*.035:leaf?.10+rng()*.10:.032+rng()*.05});
    }
  }
  scatter(g,dt) {
    for(let n=this.bits.length-1;n>=0;n--){
      const b=this.bits[n],wet=b.kind==='puddle',leaf=b.kind==='leaf';
      b.age+=dt;
      if(b.age>(b.fan?.34:wet?.86:1.35)){this.bits.splice(n,1);continue;}
      b.x+=b.vx*dt;b.z+=b.vz*dt;b.y+=b.vy*dt;b.vy-=(wet?12:5.7)*dt;
      const point=this.project(b.x,b.y,b.z);if(!point)continue;
      if(b.fan){
        const t=b.age/.34, width=(.60+1.23*Math.sin(Math.PI*t*.75))*point.k*clamp(b.speed/32,.45,1.15);
        const height=width*(.23+.14*Math.sin(Math.PI*t));
        g.save();g.translate(point.x,point.y);g.scale(b.fan,1);
        g.globalAlpha=Math.min(1,t*9)*(1-smooth(.39,1,t))*.90;
        g.drawImage(this.splashFan,0,-height,width,height);g.restore();continue;
      }
      const size=Math.max(.65,b.size*point.k);
      g.save();g.globalAlpha=Math.min(1,Math.max(0,((wet?.86:1.35)-b.age)*3));
      g.translate(point.x,point.y);g.rotate(b.turn+b.spin*b.age);
      if(leaf){
        const fold=.30+.70*Math.abs(Math.cos(b.age*6+b.turn));
        g.drawImage(this.leaves,b.variant*128,0,128,128,-size,-size*fold,2*size,2*size*fold);
      }else if(wet){
        // A translucent droplet has a dark refracted foot and a small lit rim.
        const stretch=1+Math.min(.6,Math.abs(b.vy)*.055);
        g.fillStyle='rgba(43,70,73,.53)';g.beginPath();
        g.moveTo(0,-size*stretch);g.bezierCurveTo(size*.62,-size*.30,size*.62,size*.42,0,size*.68);
        g.bezierCurveTo(-size*.80,size*.34,-size*.51,-size*.26,0,-size*stretch);g.fill();
        g.strokeStyle='rgba(233,246,236,.82)';g.lineWidth=Math.max(.75,size*.20);
        g.beginPath();g.moveTo(-size*.37,size*.14);g.quadraticCurveTo(-size*.50,-size*.26,-size*.12,-size*.68);g.stroke();
      }else{
        g.fillStyle='#846145';g.beginPath();g.moveTo(-size,0);g.lineTo(size*.62,-size*.19);g.lineTo(size,.04*size);g.lineTo(-size*.33,size*.15);g.closePath();g.fill();
        g.strokeStyle='rgba(200,165,117,.61)';g.lineWidth=Math.max(.45,size*.075);
        g.beginPath();g.moveTo(-size*.75,0);g.lineTo(size*.59,-size*.15);g.stroke();
      }
      g.restore();
    }
  }
  setup(w,h,s,dt,menu) {
    this.sectionCache.clear();this.w=w;this.h=h;this.focal=Math.max(h*.91,Math.min(w*.79,h*1.14));
    this.skyTime+=dt;
    const desired=s.x*.44+(menu?-1.35:0), heading=Math.atan(slopeX(s.z+4));
    const a=1-Math.exp(-dt*3.3);
    if(this.lastZ===null){this.heading=heading;this.cameraSide=desired;}
    this.heading+=(heading-this.heading)*(1-Math.exp(-dt*4.5));
    this.cameraSide+=(desired-this.cameraSide)*a;
    this.lastZ=s.z;this.bump*=Math.exp(-dt*9);
    // Measure the trail along the trunk. A Z-only offset moves the lens farther
    // from the ball whenever the course turns across the valley.
    const tangent=slopeX(s.z-2.6);
    const trailLength=5.64;
    const trailZ=s.z-trailLength/Math.hypot(1,tangent), normal=Math.atan(slopeX(trailZ));
    this.cz=trailZ-this.cameraSide*Math.sin(normal);
    this.cx=center(trailZ)+this.cameraSide*Math.cos(normal);
    this.cy=Math.max(altitude(s.z)+3.08,altitude(trailZ)+.40)+Math.min(s.hop*.19,.23)+this.bump*.12;
    // Look down the next grade. Anchor the resting sphere to a soft lower-screen band
    // so a steep lip, lateral drift or narrow window cannot crop its lower hemisphere.
    const ballNormal=Math.atan(slopeX(s.z));
    const dx=center(s.z)+s.x*Math.cos(ballNormal)-this.cx;
    const dz=s.z-s.x*Math.sin(ballNormal)-this.cz;
    const ballBearing=Math.atan2(dx,dz);
    const ballDistance=Math.hypot(dx,dz);
    // Keep the full silhouette within a six-percent side margin on narrow screens.
    // Wide views retain the usual delayed pan and lateral camera travel.
    const halfView=Math.atan(w*.44/this.focal);
    const ballAngle=Math.asin(Math.min(.96,.68/Math.max(.7,ballDistance)));
    const leash=Math.max(0,halfView-ballAngle);
    this.heading=ballBearing+clamp(this.heading-ballBearing,-leash,leash);
    this.cos=Math.cos(this.heading);this.sin=Math.sin(this.heading);
    const depth=Math.max(2,dx*this.sin+dz*this.cos);
    const grade=(altitude(s.z+24)-altitude(s.z))/24;
    const revealLanding=.027*smooth(0,1.05,s.hop);
    const framing=(menu?.73:.704)+clamp((grade+.29)*.052,-.015,.018)-revealLanding;
    this.horizon=h*framing+(altitude(s.z)+.68-this.cy)*this.focal/depth;
    this.streamAround(s.z);
  }
  project(x,y,z) {
    const dx=x-this.cx,dz=z-this.cz,depth=dz*this.cos+dx*this.sin;
    if(depth<=.45&&!this.fillNear)return null;
    const k=this.focal/Math.max(.45,depth);
    return {x:this.w*.5+(dx*this.cos-dz*this.sin)*k,y:this.horizon-(y-this.cy)*k,k,depth};
  }
  at(z,x,y=0){
    let row=this.sectionCache.get(z);
    if(!row){
      const slope=slopeX(z),normalX=1/Math.sqrt(1+slope*slope);
      row={x:center(z),y:altitude(z),normalX,normalZ:-slope*normalX};
      this.sectionCache.set(z,row);
    }
    return this.project(row.x+x*row.normalX,row.y+y,z+x*row.normalZ);
  }
  polygon(g,p,fill) {
    if(p.some(v=>!v))return;g.beginPath();g.moveTo(p[0].x,p[0].y);
    for(let i=1;i<p.length;i++)g.lineTo(p[i].x,p[i].y);g.closePath();g.fillStyle=fill;g.fill();
  }
  texturePatch(g,A,B,C,D,image,sourceX,sourceY,sourceWidth,sourceHeight){
    if(!A||!B||!C||!D)return;
    const xMin=Math.min(A.x,B.x,C.x,D.x),xMax=Math.max(A.x,B.x,C.x,D.x);
    const yMin=Math.min(A.y,B.y,C.y,D.y),yMax=Math.max(A.y,B.y,C.y,D.y);
    if(xMax<0||xMin>this.w||yMax<0||yMin>this.h)return;
    const triangle=(p,q,r,mx,my)=>{
      // Subpixel overlap removes the antialiasing line between adjacent affine cells.
      const cx=(p.x+q.x+r.x)/3,cy=(p.y+q.y+r.y)/3,bleed=.60;
      const ex=v=>v.x+Math.sign(v.x-cx)*bleed,ey=v=>v.y+Math.sign(v.y-cy)*bleed;
      g.save();g.beginPath();g.moveTo(ex(p),ey(p));g.lineTo(ex(q),ey(q));g.lineTo(ex(r),ey(r));g.closePath();g.clip();
      g.transform(mx.x,mx.y,my.x,my.y,D.x,D.y);
      const bx=Math.min(.2,bleed/Math.max(1,Math.hypot(mx.x,mx.y)));
      const by=Math.min(.25,bleed/Math.max(1,Math.hypot(my.x,my.y)));
      const ul=Math.min(sourceX,bx*sourceWidth),ur=Math.min(image.width-sourceX-sourceWidth,bx*sourceWidth);
      const vt=Math.min(sourceY,by*sourceHeight),vb=Math.min(image.height-sourceY-sourceHeight,by*sourceHeight);
      g.drawImage(image,sourceX-ul,sourceY-vt,sourceWidth+ul+ur,sourceHeight+vt+vb,
        -ul/sourceWidth,-vt/sourceHeight,1+(ul+ur)/sourceWidth,1+(vt+vb)/sourceHeight);
      g.restore();
    };
    triangle(A,B,D,{x:B.x-A.x,y:B.y-A.y},{x:A.x-D.x,y:A.y-D.y});
    triangle(D,C,B,{x:C.x-D.x,y:C.y-D.y},{x:B.x-C.x,y:B.y-C.y});
  }
  fastPatch(g,A,B,C,D,image,sx,sy,sw,sh,alpha=1){
    if(!A||!B||!C||!D)return;
    const minX=Math.min(A.x,B.x,C.x,D.x),maxX=Math.max(A.x,B.x,C.x,D.x);
    const minY=Math.min(A.y,B.y,C.y,D.y),maxY=Math.max(A.y,B.y,C.y,D.y);
    if(maxX<0||minX>this.w||maxY<0||minY>this.h||maxX-minX<.35||maxY-minY<.3)return;
    // Ground textures tolerate a single affine fit. Only clip a patch when
    // its actual silhouette deviates visibly from the corresponding parallelogram.
    const ux=(B.x-A.x+C.x-D.x)*.5,uy=(B.y-A.y+C.y-D.y)*.5;
    const vx=(A.x-D.x+B.x-C.x)*.5,vy=(A.y-D.y+B.y-C.y)*.5;
    const ex=(A.x+C.x-B.x-D.x)*.25,ey=(A.y+C.y-B.y-D.y)*.25;
    const det=ux*vy-uy*vx;
    if(Math.abs(det)<.24)return;
    g.save();
    if(Math.abs(ex)+Math.abs(ey)>.92){
      g.beginPath();g.moveTo(A.x,A.y);g.lineTo(B.x,B.y);g.lineTo(C.x,C.y);g.lineTo(D.x,D.y);g.closePath();g.clip();
    }
    if(alpha!==1)g.globalAlpha=alpha;
    g.transform(ux,uy,vx,vy,D.x+ex,D.y+ey);
    const du=Math.min(1,Math.abs((ex*vy-ey*vx)/det))+.002;
    const dv=Math.min(1,Math.abs((ux*ey-uy*ex)/det))+.009;
    g.drawImage(image,sx,sy,sw,sh,-du,-dv,1+2*du,1+2*dv);
    g.restore();
  }
  terrainRow(z){
    let row=this.terrainRows.get(z);
    if(row)return row;
    const [inner,outer]=creekEdges(z),sideProfiles=[
      [-5.18,-10.4,-24,-48,-72],
      [5.18,(5.18+inner)*.5,inner,outer,outer+3.1,outer+12,42,72]
    ];
    const dx=slopeX(z),nx=1/Math.sqrt(1+dx*dx),nz=-dx*nx;
    const originX=center(z),originY=altitude(z);
    row=sideProfiles.map(profile=>profile.map(lateral=>({
      lateral,x:originX+lateral*nx,y:originY+terrainFloor(z,lateral),z:z+lateral*nz
    })));
    this.terrainRows.set(z,row);return row;
  }
  ground(g,z,next){
    const dist=z-this.cz;
    if(dist>118)return;
    const near=this.terrainRow(z),far=this.terrainRow(next);
    for(let side=0;side<2;side++){
      const n=near[side],f=far[side];
      if(dist>90&&side===0)continue;
      let a=this.project(n[0].x,n[0].y,n[0].z),d=this.project(f[0].x,f[0].y,f[0].z);
      for(let j=1;j<n.length;j++){
        const point=n[j],end=f[j],b=this.project(point.x,point.y,point.z),c=this.project(end.x,end.y,end.z);
        const water=side===1&&j===3,mid=(n[j-1].lateral+point.lateral)*.5;
        const radius=Math.sqrt((dist+.5*(next-z))**2+(mid*.69)**2);
        const alpha=1-smooth(water?68:40,water?124:95,radius);
        if(alpha>.018){
          const bank=side===1&&(j===2||j===4);
          const tile=water?this.waterTile:bank?this.streamBank:this.floorTile,span=water?5.8:bank?4.7:8.8;
          const unit=tile.width*.5,x=n[j-1].lateral;
          const startX=water?0:bank?(j===2?0:unit):Math.abs(x)%span/span*unit,offset=water?this.skyTime*1.34:0;
          const startY=(((offset-next)%span)+span)%span/span*unit;
          const width=water||bank?unit:Math.min(1,Math.abs(point.lateral-x)/span)*unit;
          const height=Math.min(1,(next-z)/span)*unit;
          this.fastPatch(g,a,b,c,d,tile,startX,startY,width,height,alpha);
        }
        a=b;d=c;
      }
    }
  }
  strip(g,z,next,rain) {
    const A=this.at(z,-TRACK_HALF),B=this.at(z,TRACK_HALF),C=this.at(next,TRACK_HALF),D=this.at(next,-TRACK_HALF);
    if(!A||!B||!C||!D)return;
    const distance=z-this.cz,fog=smooth(39,180,distance);
    this.ground(g,z,next);
    if(distance<56){
      for(const side of [-1,1])this.polygon(g,[this.at(z,side*5.25),this.at(z,side*5.52,-1.05),this.at(next,side*5.52,-1.05),this.at(next,side*5.25)],'#523826');
    }
    if(z>=ROUTE_END+2){
      const ripple=.5+.5*Math.sin(z*1.25+this.skyTime*1.4);
      this.polygon(g,[A,B,C,D],ripple>.82?'#94aca0':ripple>.52?'#729587':'#608579');
      return;
    }
    const uv=((z%32)+32)%32/32*this.wood.height,count=Math.min(this.wood.height-uv,(next-z)*this.wood.height/32);
    if(count>.001){
      // Split the tread into affine triangles. Shared UVs keep wood fibres continuous around bends.
      const sy=Math.max(0,this.wood.height-uv-count);
      this.polygon(g,[A,B,C,D],rain>.45?'#3b3731':'#88663e');
      // Close to the camera the sides of the trunk lie at different depths.
      // Smaller patches approximate perspective without warping straight fibres.
      const cols=distance<10?4:distance<20?3:distance<32?2:1,texWidth=this.wood.width/cols;
      let a=A,d=D;
      for(let j=1;j<=cols;j++){
        const side=TRACK_HALF*(2*j/cols-1),b=j===cols?B:this.at(z,side),c=j===cols?C:this.at(next,side);
        if(b&&c&&a&&d){
          if(distance<17)this.texturePatch(g,a,b,c,d,this.surfaceWood,(j-1)*texWidth,sy,texWidth,count);
          else this.fastPatch(g,a,b,c,d,this.surfaceWood,(j-1)*texWidth,sy,texWidth,count);
        }
        a=b;d=c;
      }
      if(distance<61)this.paintLeafBank(g,z,next,rain,distance);
      if(fog>.01)this.polygon(g,[A,B,C,D],'rgba(152,165,143,'+fog*.7+')');
    }
  }
  paintLeafBank(g,z,next,rain,distance){
    const w0=leafBankWidth(z),w1=leafBankWidth(next);
    if(Math.max(w0,w1)<.18)return;
    const side=leafBankSide((z+next)*.5), wet=rain>.35;
    const image=wet?this.soakedLeaves:this.leaves,offset=wet?0:640;
    const iw=wet?this.soakedLeaves.width:768,ih=wet?this.soakedLeaves.height:640;
    const parts=distance<24?2:1,period=8;
    const v=((z%period)+period)%period/period;
    const span=Math.min(1-v,(next-z)/period),sy=offset+Math.max(0,1-v-span)*ih;
    const pos=(k,width,t)=>this.at(k,side*(5.32-width*t),.048+.205*Math.sin(Math.PI*t)*Math.min(1,width));
    for(let i=0;i<parts;i++){
      const lo=i/parts,hi=(i+1)/parts;
      this.fastPatch(g,pos(z,w0,lo),pos(z,w0,hi),pos(next,w1,hi),pos(next,w1,lo),
        image,iw*lo,sy,iw/parts,span*ih);
    }
  }
  flatOval(g,o,rx,rz,y,fill,dx=0,dz=0){
    const p=[];for(let i=0;i<32;i++){const a=i*Math.PI/16;p.push(this.at(o.z+dz+Math.sin(a)*rz,o.x+dx+Math.cos(a)*rx,y));}
    this.polygon(g,p,fill);
  }
  aperture(g,o){
    const lip=[],outer=[],shaft=[],sill=[];
    const distance=o.z-this.cz;
    if(distance>72){
      this.flatOval(g,o,o.r+.18,3.04,.031,'#755135');
      this.flatOval(g,o,o.r,2.93,.035,'#241f16');
      return;
    }
    const count=distance<22?34:distance<44?24:14;
    for(let i=0;i<count;i++){
      const a=i*Math.PI*2/count, rough=1+.035*Math.sin(a*7+.7*o.i)+.028*Math.cos(a*11);
      const dx=Math.cos(a)*o.r*rough, dz=Math.sin(a)*2.93*rough;
      lip.push(this.at(o.z+dz,o.x+dx,.015));
      outer.push(this.at(o.z+dz*1.1,o.x+dx*1.105,.065+.046*Math.cos(a*13)));
      shaft.push(this.at(o.z+dz*.75,o.x+dx*.79,-1.85));
      sill.push(this.at(o.z+dz*.47,o.x+dx*.54,-5.7));
    }
    if(lip.some(p=>!p)||shaft.some(p=>!p)||sill.some(p=>!p))return;
    this.polygon(g,outer,'#855838');
    for(let i=0;i<count;i++){
      const j=(i+1)%count;
      this.polygon(g,[outer[i],outer[j],lip[j],lip[i]],i%8<3?'#a16c43':'#71452c');
    }
    g.save();g.beginPath();g.moveTo(lip[0].x,lip[0].y);
    for(const p of lip)g.lineTo(p.x,p.y);g.closePath();g.clip();
    this.polygon(g,lip,'#10231d');
    const order=lip.map((_,i)=>i).sort((a,b)=>lip[b].depth-lip[a].depth);
    for(const i of order){
      const j=(i+1)%count;
      const brightness=Math.max(0,Math.sin(i/count*6.28+.58));
      const l=Math.round(40+brightness*36+(i%3)*3);
      this.polygon(g,[shaft[i],shaft[j],sill[j],sill[i]],'rgb('+Math.round(l*.49)+','+Math.round(l*.49)+','+Math.round(l*.37)+')');
      this.polygon(g,[lip[i],lip[j],shaft[j],shaft[i]],'rgb('+l+','+Math.round(l*.7)+','+Math.round(l*.47)+')');
      if(lip[i].depth<39){
        const sw=this.wood.width*.037,sh=this.wood.height*.38;
        const sx=this.wood.width*((i&1)?.91:.025),sy=this.wood.height*(.12+.09*(i%4));
        g.save();g.globalAlpha=.52;
        this.texturePatch(g,shaft[i],shaft[j],lip[j],lip[i],this.wood,sx,sy,sw,sh);
        g.restore();
      }
      if(i%3===0){
        const p=lip[i],q=shaft[i],v=lip[j],k=.22;
        this.polygon(g,[p,{x:p.x+(v.x-p.x)*k,y:p.y+(v.y-p.y)*k},q],brightness>.4?'#65472c':'#302a20');
      }
    }
    const top=Math.min(...lip.map(p=>p.y)),bottom=Math.max(...lip.map(p=>p.y));
    const depthShade=g.createLinearGradient(0,top,0,Math.max(top+1,bottom));
    depthShade.addColorStop(0,'rgba(22,27,19,.13)');depthShade.addColorStop(.68,'rgba(13,23,17,.62)');
    depthShade.addColorStop(1,'rgba(9,17,14,.86)');
    this.polygon(g,lip,depthShade);
    g.restore();
  }
  branch(g,o){
    const segments=o.z-this.cz>48?1:BRANCH_Z.length-1;
    for(let i=0;i<segments;i++){
      const t0=i/segments,t1=(i+1)/segments,x0=o.x+(2*t0-1)*o.r,x1=o.x+(2*t1-1)*o.r;
      const z0=branchZ(o,x0),z1=branchZ(o,x1);
      const base=t=>-.19+.066*t;
      const b0=base(t0),b1=base(t1);
      const A=this.at(z0,x0,b0),B=this.at(z1,x1,b1),C=this.at(z1,x1,b1+1.03),D=this.at(z0,x0,b0+1.03);
      this.polygon(g,[this.at(z0-.15,x0,.014),this.at(z1-.21,x1,.014),this.at(z1+.065,x1,.014),this.at(z0+.035,x0,.014)],'rgba(33,22,15,.36)');
      this.texturePatch(g,A,B,C,D,this.bough,2+462*t0,0,462*(t1-t0),this.bough.height);
    }
  }
  drift(g,o){
    // Dry leaves are baked into a transparent decal with soft folded shadows. Subdivide
    // near the ball so veins, stems, and the feathered margin follow the tread perspective.
    const cols=o.z-this.cz>35?1:3,rows=o.z-this.cz>35?1:3;
    const left=o.x-o.r*1.18,front=o.z-2.03,dx=2.36*o.r/cols,dz=4.06/rows;
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      const x=left+i*dx,z=front+j*dz,y=.043;
      this.texturePatch(g,this.at(z,x,y),this.at(z,x+dx,y),this.at(z+dz,x+dx,y),this.at(z+dz,x,y),
        this.leaves,768*i/cols,128+512*(rows-1-j)/rows,768/cols,512/rows);
    }
  }
  makeSplashFan(){
    const c=document.createElement('canvas');c.width=208;c.height=100;
    const g=c.getContext('2d'),rng=stream(48381);
    // Shallow sheets break into separated arcs and spray beads at the tips.
    const film=g.createLinearGradient(4,93,145,32);
    film.addColorStop(0,'rgba(143,178,180,.12)');
    film.addColorStop(.56,'rgba(206,227,218,.40)');
    film.addColorStop(1,'rgba(141,178,187,.04)');
    g.fillStyle=film;g.beginPath();g.moveTo(0,95);
    g.bezierCurveTo(43,76,71,42,137,32);g.bezierCurveTo(120,50,91,53,67,77);
    g.bezierCurveTo(54,88,31,96,0,98);g.fill();
    g.lineCap='round';
    for(let i=0;i<24;i++){
      const endX=54+rng()*128,endY=10+rng()*62;
      const startX=rng()*23,startY=91+rng()*8;
      const midX=endX*(.48+rng()*.16),midY=endY+(startY-endY)*(.08+rng()*.46);
      g.strokeStyle=i%4?'rgba(181,212,214,.42)':'rgba(242,245,226,.84)';
      g.lineWidth=i%4?.60+rng()*.85:1.05+rng()*1.20;
      const cut=.42+rng()*.4;
      const arc=t=>({x:(1-t)**2*startX+2*(1-t)*t*midX+t*t*endX,
                     y:(1-t)**2*startY+2*(1-t)*t*midY+t*t*endY});
      const a=arc(.09+rng()*.18),b=arc(cut),d=arc(.87+rng()*.13);
      g.beginPath();g.moveTo(a.x,a.y);g.quadraticCurveTo(midX,midY,b.x,b.y);g.stroke();
      g.beginPath();g.moveTo(d.x-3,d.y+1);g.lineTo(d.x,d.y);g.stroke();
      if(i%3===0){g.fillStyle='rgba(232,243,235,.81)';g.beginPath();g.ellipse(endX+2,endY-2,1.7,1.1,-.4,0,Math.PI*2);g.fill();}
    }
    // The thin water film perforates into flecks that catch the same sky light.
    for(let i=0;i<72;i++){
      const u=rng(),x=24+159*u,y=91-69*Math.pow(u,.74)+(rng()-.5)*(7+33*u);
      const r=.42+rng()*1.14;
      g.fillStyle=i%4?'rgba(181,214,222,.43)':'rgba(241,245,230,.86)';
      g.beginPath();g.ellipse(x,y,r*1.35,r,-.35,0,Math.PI*2);g.fill();
    }
    return c;
  }
  reflectGrove(grove){
    // Bake reflected overstory into shallow rippling bands. Only one small image survives.
    const texture=document.createElement('canvas');
    texture.width=320;texture.height=144;
    const g=texture.getContext('2d'), sw=grove.naturalWidth||grove.width,sh=grove.naturalHeight||grove.height;
    const w=texture.width,h=texture.height;
    g.fillStyle='#283e3a';g.fillRect(0,0,w,h);
    g.globalAlpha=.81;
    for(let y=0;y<h;y+=2){
      const offset=2*Math.sin(y*.16)+1.4*Math.cos(y*.83);
      const sy=sh*(.64-.46*y/h);
      g.drawImage(grove,sw*.19+offset,sy,sw*.55,Math.max(1,sh/h),0,y,w,2);
    }
    g.globalAlpha=1;g.fillStyle='rgba(40,66,74,.32)';g.fillRect(0,0,w,h);
    return texture;
  }
  puddle(g,o){
    const p=[],count=o.z-this.cz>28?16:32;
    for(let i=0;i<count;i++){
      const a=i*Math.PI*2/count,wobble=1+.1*Math.sin(5*a+o.i)+.07*Math.cos(3*a)+.035*Math.sin(11*a);
      p.push(this.at(o.z+Math.sin(a)*2.07*wobble,o.x+Math.cos(a)*o.r*wobble,.026));
    }
    if(p.some(v=>!v))return;
    g.save();g.beginPath();g.moveTo(p[0].x,p[0].y);for(const v of p)g.lineTo(v.x,v.y);g.closePath();g.clip();
    this.polygon(g,p,'rgba(28,42,39,.32)');
    const rx=o.r*1.25,rz=2.65;
    const frontL=this.at(o.z-rz,o.x-rx,.031),frontR=this.at(o.z-rz,o.x+rx,.031);
    const backR=this.at(o.z+rz,o.x+rx,.031),backL=this.at(o.z+rz,o.x-rx,.031);
    g.globalAlpha=.63;
    this.texturePatch(g,frontL,frontR,backR,backL,this.waterReflection,0,0,this.waterReflection.width,this.waterReflection.height);
    g.globalAlpha=1;
    const s=this.drawState;
    if(s&&Math.abs(s.z-o.z)<3.5&&Math.abs(s.x-o.x)<o.r+.85&&!s.fall){
      const point=this.at(s.z,s.x,-.62-s.hop);
      if(point){
        g.save();g.translate(point.x,point.y);g.scale(1,-.82);
        g.globalAlpha=.36;this.hero.ball(g,0,0,point.k*.66,s.rot,s.x/4.7,0);g.restore();
      }
    }
    // A few spreading rain rings pick up sky light while the grain beneath stays visible.
    for(let i=0;i<5;i++){
      const cx=o.x+o.r*.68*Math.sin(2.4*i+o.i),cz=o.z+1.41*Math.cos(3.43*i+o.i);
      const c=this.at(cz,cx,.043);if(!c)continue;
      const t=(this.skyTime*(1.15+.09*i)+i*.37)%1,wide=c.k*(.035+t*.27);
      g.lineWidth=Math.max(.6,c.k*.008);g.strokeStyle='rgba(208,227,217,'+(1-t)*.45+')';
      g.beginPath();g.ellipse(c.x,c.y,Math.max(.5,wide),Math.max(.22,wide*.2),-.04,0,2*Math.PI);g.stroke();
    }
    g.restore();
  }
  contactArt(g,o){
    if(o.kind==='hole')this.aperture(g,o);
    else if(o.kind==='branch')this.branch(g,o);
    else if(o.kind==='leaf')this.drift(g,o);
    else this.puddle(g,o);
  }
  sprite(g,o){
    if(o.kind==='contact'){this.contactArt(g,o.ob);return;}
    const p=this.at(o.z,o.x,o.floor);if(!p)return;
    const width=o.width*p.k,height=o.height*p.k;
    if(p.x+width*.5<0||p.x-width*.5>this.w||p.y<0||p.y-height>this.h)return;
    const opacity=o.kind==='redwood'?1-.47*smooth(38,112,p.depth)-.16*smooth(106,161,p.depth):1-.55*smooth(36,136,p.depth);
    if(o.creekStone&&p.depth<48){
      // A low V of white water splits around protruding rocks then rejoins downstream.
      const current=.76+.12*Math.sin(this.skyTime*3.2+o.z);
      const left=this.at(o.z+.18,o.x-o.width*.45,o.floor+.035);
      const right=this.at(o.z+.18,o.x+o.width*.45,o.floor+.035);
      const tail=this.at(o.z+current*o.width*1.6,o.x+.09,terrainFloor(o.z+current*o.width*1.6,o.x+.09)+.035);
      if(left&&right&&tail){
        g.strokeStyle='rgba(204,222,215,.64)';g.lineWidth=Math.max(.65,Math.min(2.5,p.k*.039));
        g.beginPath();g.moveTo(left.x,left.y);g.quadraticCurveTo(left.x,tail.y,tail.x,tail.y);
        g.moveTo(right.x,right.y);g.quadraticCurveTo(right.x,tail.y,tail.x,tail.y);g.stroke();
      }
    }
    if(o.perch){
      g.drawImage(this.perchedBird,p.x-width*.5,p.y-height,width,height);
    }else this.art.draw(g,o.kind,o.variant,p.x,p.y,width,height,opacity);
  }
  draw(g,w,h,s,dt,menu=false){
    this.setup(w,h,s,dt,menu);this.drawState=s;
    const wet=rainAt(s.z);this.useWetWood(wet);
    const interior=s.fall>0?Math.min(smooth(0,.14,s.fall),1-smooth(.83,1,s.fall)):0;
    if(interior<.999){
      this.art.backdrop(g,w,h,this.horizon+h*.22,this.skyTime,wet,center(s.z)*1.5+this.cameraSide);
      const objects=this.orderedItems;
      let i=0,far=Math.floor((this.cz+164)/8)*8;
      while(i<objects.length && objects[i].z>far)i++;
      while(far>this.cz+.12){
        const dist=far-this.cz;
        const span=dist>64 && far%8===0 ? 8 : dist>28 && far%4===0 ? 4 : dist>7 && far%2===0 ? 2 : 1;
        const z=far-span;
        this.fillNear=z<this.cz+3.6;this.strip(g,z,far,wet);this.fillNear=false;
        while(i<objects.length && objects[i].z>=z){this.sprite(g,objects[i++]);}
        far=z;
      }
      // Mist pools below the path in the valley. Keep the hero and near-ground contrast crisp.
      const haze=g.createLinearGradient(0,h*.23,0,h*.62);
      haze.addColorStop(0,'rgba(215,217,180,0)');haze.addColorStop(.4,'rgba(221,220,184,.08)');haze.addColorStop(1,'rgba(222,224,195,0)');
      g.fillStyle=haze;g.fillRect(0,h*.23,w,h*.4);
      const base=this.at(s.z,s.x,.014),ball=this.at(s.z,s.x,.68+s.hop);
      if(ball&&base){
        g.save();g.translate(base.x,base.y);g.scale(base.k,base.k*.27);
        const shade=g.createRadialGradient(0,0,.03,0,0,1.08);shade.addColorStop(0,'rgba(27,22,14,'+(.57/(1+s.hop))+')');shade.addColorStop(1,'rgba(30,26,18,0)');g.fillStyle=shade;g.beginPath();g.arc(0,0,1.08,0,Math.PI*2);g.fill();g.restore();
        if(!interior)this.hero.ball(g,ball.x,ball.y,ball.k*.66,s.rot,s.x/4.7,wet);
      }
      this.scatter(g,dt);
      if(wet>.03){
        g.lineWidth=1;g.strokeStyle='rgba(195,216,218,'+wet*.38+')';g.beginPath();
        for(const [x,y,v] of this.rainLines){const px=((x+this.skyTime*.075*v)%1)*w,py=((y+this.skyTime*.9*v)%1)*h;g.moveTo(px,py);g.lineTo(px-3*v,py-13*v);}g.stroke();
      }
    }
    if(interior>0){
      if(interior>=.999)this.hero.shaft(g,w,h,s.fall,this.skyTime,s.x/4.65,s.rot,false);
      else{
        if(!this.fade)this.fade=document.createElement('canvas');
        if(this.fade.width!==w||this.fade.height!==h){this.fade.width=w;this.fade.height=h;}
        this.hero.shaft(this.fade.getContext('2d'),w,h,s.fall,this.skyTime,s.x/4.65,s.rot,false);
        g.globalAlpha=interior;g.drawImage(this.fade,0,0);g.globalAlpha=1;
      }
      // Blend camera poses, compositing one fully opaque ceramic sphere over both environments.
      const floating=this.hero.shaftPose(w,h,s.fall,s.x/4.65);
      const outside=this.at(s.z,s.x,.68+s.hop);
      const t=outside?interior:1;
      const bx=t*floating.x+(1-t)*(outside?.x||0);
      const by=t*floating.y+(1-t)*(outside?.y||0);
      const br=t*floating.radius+(1-t)*(outside?.k||0)*.66;
      this.hero.ball(g,bx,by,br,s.rot,s.x/4.65,wet*(1-t)+.55*t);
    }
  }
}
