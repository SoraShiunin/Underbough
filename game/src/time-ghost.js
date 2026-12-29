// A solo time trial keeps one *visual* trace beside its best splits. Nothing
// here reads input, advances physics, builds terrain or talks to another rider.
// At 16 Hz a 33 s run takes ~4.2 KB; the hard ceiling is 23,048 ASCII path
// characters. The last sample belongs to the exact finish, not the next tick.
const GHOST_HZ=16, GHOST_MAX_FRAMES=180*GHOST_HZ+1, GHOST_SHAFT=255;
function ghostStamp(record,limit,layers,path){
  // Detect stale/mixed saves and accidental damage; this is not authentication.
  const text=JSON.stringify([1,record.seed,record.edition,record.time,limit,layers])+path;
  return UBlood.stamp(text);
}
// Scratch buffers are shared by all reads. A retained replay owns a copy,
// so loading another record cannot change a paused ghost.
const UGhostWire=(()=>{
  let buffers;
  return ()=>buffers??={
    capture:UBlood.block(Math.ceil(GHOST_MAX_FRAMES*6/8)),data:UBlood.block(Math.ceil(GHOST_MAX_FRAMES*6/8)),
    fade:UBlood.block(Math.ceil(GHOST_MAX_FRAMES/8)),layers:UBlood.block(16),pose:UBlood.block(7),owner:null
  };
})();
class TrialCapture {
  constructor(seed){
    this.data=new DataView(new ArrayBuffer(GHOST_MAX_FRAMES*6));
    this.layers=[[seed,0]];this.count=0;this.x=0;this.hop=0;this.layer=0;
    this.put(0,0,0,0);
  }
  append(u,n){
    if(n<0||this.count+n>GHOST_MAX_FRAMES){this.data=null;return}
    const bytes=6*n;
    new Uint8Array(this.data.buffer,this.count*6,bytes).set(u.bytes().subarray(0,bytes));
    this.count+=n;
  }
  put(distance,x,hop,layer){
    const u=UGhostWire().capture;
    if(!UBlood.e.ub_frame(u.p,6,distance,x,hop,layer)){this.data=null;return}
    this.append(u,1);
  }
  advance(oldD,newD,oldT,newT,state,route,falling){
    if(!this.data)return;
    const lane=falling?GHOST_SHAFT:route.depth;
    if(route.depth===this.layers.length){
      if(route.depth>=16){this.data=null;return;}
      // Absolute run distance survives a fall; local z resets on the catch ramp.
      this.layers.push([route.seed,newD-state.z]);
    }
    if(this.count/GHOST_HZ<=newT){
      const u=UGhostWire().capture;
      const n=UBlood.e.ub_record(u.p,u.n*8,this.count,lane===this.layer?lane:GHOST_SHAFT,
        oldT,newT,oldD,newD,this.x,state.x,this.hop,state.hop);
      this.append(u,n);
      if(!this.data)return;
    }
    this.x=state.x;this.hop=state.hop;this.layer=lane;
  }
  finish(record,limit){
    if(!this.data||!(record.time>0)||this.layer===GHOST_SHAFT||typeof btoa!=='function')return null;
    if((this.count-1)/GHOST_HZ<record.time)this.put(limit,this.x,this.hop,this.layer);
    if(!this.data||this.count!==Math.ceil(record.time*GHOST_HZ)+1)return null;
    const bytes=new Uint8Array(this.data.buffer,0,6*this.count);
    let chars='';
    for(let i=0;i<bytes.length;i+=2048)chars+=String.fromCharCode(...bytes.subarray(i,i+2048));
    const layers=this.layers,path=btoa(chars);
    return {v:1,layers,path,stamp:ghostStamp(record,limit,layers,path)};
  }
}

class TrialGhost {
  static read(record,limit){
    const g=record?.ghost;
    if(!g||g.v!==1||!Number.isFinite(record.time)||record.time<=0||record.time>180)return null;
    const count=Math.ceil(record.time*GHOST_HZ)+1,{layers,path,stamp}=g;
    if(!Array.isArray(layers)||!layers.length||layers.length>16||
       !layers.every((a,i)=>Array.isArray(a)&&a.length===2&&Number.isInteger(a[0])&&
         a[0]>=0&&a[0]<=0xffffffff&&Number.isFinite(a[1])&&a[1]>=0&&a[1]<limit&&
         (!i||a[1]>layers[i-1][1]))||layers[0][0]!==record.seed||layers[0][1]!==0||
       typeof path!=='string'||path.length!==count*8||/[^A-Za-z0-9+/]/.test(path)||stamp!==ghostStamp(record,limit,layers,path))return null;
    let chars;
    try{chars=atob(path);}catch{return null;}
    if(chars.length!==count*6)return null;
    const wire=UGhostWire(),u=wire.data,v=wire.fade,l=wire.layers;
    wire.owner=null;
    const bytes=u.bytes(),offsets=l.view();
    for(let i=0;i<chars.length;i++)bytes[i]=chars.charCodeAt(i);
    for(let i=0;i<layers.length;i++)offsets[i]=layers[i][1];
    if(!UBlood.e.ub_trace(u.p,chars.length,v.p,count,l.p,layers.length,limit))return null;
    return new TrialGhost(record.time,record.edition,count,u.bytes().slice(0,chars.length),
      v.bytes().slice(0,count),{v:1,layers,path,stamp});
  }
  constructor(time,edition,count,data,fade,save){
    this.time=time;this.edition=edition;this.count=count;this.data=data;this.fade=fade;this.save=save;
    this.pose={};this.distance=0;
  }
  at(time,route,s,falling){
    const wire=UGhostWire(),u=wire.data,v=wire.fade,p=wire.pose;
    if(wire.owner!==this){
      u.bytes().set(this.data);v.bytes().set(this.fade);wire.owner=this;
    }
    const layer=this.save.layers[route.depth];
    const show=!falling&&route.edition===this.edition&&layer?.[0]===route.seed;
    const visible=UBlood.check(UBlood.e.ub_ghost(u.p,this.data.byteLength,v.p,this.count,p.p,p.n,
      time,this.time,route.depth,layer?.[1]??0,+show,s.x,s.z,s.hop));
    const a=p.view();
    this.distance=a[0];this.overlap=!!a[1];
    if(!visible)return null;
    const pose=this.pose;
    pose.x=a[2];pose.z=a[3];pose.hop=a[4];pose.alpha=a[5];pose.rot=a[6];
    return pose;
  }
  lead(distance){
    if(this.overlap&&distance<65)return 'On your ghost · steer to split';
    const d=Math.round(this.distance-distance);
    return d===0?'Level with your ghost':(d>0?'Ghost leads by ':'You lead by ')+Math.abs(d)+' m';
  }
}

// Subtract rounded *timestamps*, so the displayed sectors always add up to
// the displayed total, including the final 1,000–1,100 m section.
function trialReview(pace,time,prior){
  const before=prior?.splits,reference=before?[...before,prior.time]:null;
  const stamps=[...pace.splits,time];
  if(stamps.length!==Math.ceil(pace.limit/PACE_GAP))return null;
  const u=UReview;
  const legs=stamps.map((end,i)=>{
    UBlood.check(UBlood.e.ub_sector(u.p,u.n,end,stamps[i-1]??0,reference?.[i]??0,reference?.[i-1]??0));
    const a=u.view();
    return {start:i*PACE_GAP,end:Math.min((i+1)*PACE_GAP,pace.limit),elapsed:a[0],
      best:reference?a[1]:null,change:reference?a[2]:null};
  });
  return {legs,delta:prior?Math.round(time*100)-Math.round(prior.time*100):null};
}
const UReview=UBlood.block(3);
