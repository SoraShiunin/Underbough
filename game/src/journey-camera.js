// Solo camera and bounded replay. Only numeric samples from the current trail
// level are retained. The borrowed view cannot step the rider or write saves.
const ULensData=UBlood.block(56),UReelData=UBlood.block(48);
class URideLens {
  constructor(storage){
    this.storage=storage;
    this.mode=U_JOURNEY.camera.default;
    try{const id=storage?.getItem('underbough.lens.v1');if(this.modes.includes(id))this.mode=id}catch{}
    this.reset();
  }
  get modes(){return ['follow','low','first']}
  set(id){
    if(!this.modes.includes(id))return;
    this.mode=id;
    try{this.storage?.setItem('underbough.lens.v1',id)}catch{}
  }
  reset(){this.low=this.first=this.bank=this.zoom=0}
  adjust(course,c,s,drop,dt,aspect){
    if(drop){this.reset();return}
    const cfg=U_JOURNEY.camera,reduced=course.reducedMotion,r=course.layer.route;
    // Return to the proven through-shaft framing before entering the lip.
    let room=r.depth?smooth(12,40,s.z):smooth(0,.82,course.clock);
    for(const o of r.contacts)if(o.kind==='hole'&&o.z-s.z>-9&&o.z-s.z<43)
      room=Math.min(room,smooth(7,39,Math.abs(o.z-s.z)));
    const q=UTraverse.at(r,s.z),fork=UTraverse.split(q,s.z),bank=UTraverse.bankAt(r,s.z);
    const F=cfg.follow,L=cfg.low,I=cfg.first,u=ULensData,a=u.view();
    a[0]=this.low;a[1]=this.first;a[2]=this.bank;a[3]=this.zoom;
    a[4]=cfg.lean;a[5]=cfg.speedFov;a[6]=cfg.lookAhead;
    a[7]=F.height;a[8]=F.back;a[9]=F.fov;a[10]=L.height;a[11]=L.back;a[12]=L.fov;
    a[13]=I.height;a[14]=I.back;a[15]=I.fov;
    UBlood.check(UBlood.e.ub_lens(u.p,u.n,this.mode==='low'?1:this.mode==='first'?2:0,
      +!!reduced,dt,room,s.speed,s.x,s.vx,bank,fork,course.side,c.fov));
    const b=u.view(),lead=b[22],ax=b[23],followX=b[25];
    this.low=b[0];this.first=b[1];this.bank=b[2];this.zoom=b[3];c.bank=b[20];c.fov=b[21];
    // Use the actual geometry under each of the three lens positions.
    const aim=uPoint(s.z+lead,b[24],uTreadHeight(s.z+lead,ax)+.52);
    const rear=uPoint(s.z-F.back,followX,0);
    rear[1]=Math.max(altitude(s.z)+F.height,rear[1]+uTreadHeight(s.z-F.back,followX)+.93);
    const tail=uPoint(s.z-L.back,u.view()[26],0);
    tail[1]=Math.max(altitude(s.z)+uTreadHeight(s.z,s.x)+L.height+s.hop*.24,
      tail[1]+uTreadHeight(s.z-L.back,s.x)+.68);
    const nose=uPoint(s.z-I.back,s.x,I.height+uTreadHeight(s.z,s.x)+u.view()[27]*s.hop);
    const m=u.view();
    m.set(c.eye,30);m.set(c.target,33);m.set(c.ball,36);m.set(course.layer.offset,39);
    m.set(aim,42);m.set(rear,45);m.set(tail,48);m.set(nose,51);
    m[54]=.17*Math.tan((L.fov+Math.max(0,1.22-aspect)*.30)*.5);m[55]=s.hop;
    c.hideBall=!!UBlood.check(UBlood.e.ub_pose(u.p,u.n));
    const result=u.view();
    for(let i=0;i<3;i++){c.eye[i]=result[30+i];c.target[i]=result[33+i]}
  }
}
class URideTape {
  constructor(){
    const cfg=U_JOURNEY.camera.replay;
    this.stride=24;this.cap=Math.ceil(cfg.seconds*cfg.hz)+2;
    this.data=new Float64Array(this.cap*this.stride);this.reset();
  }
  reset(){this.route=null;this.n=this.cursor=0;this.next=0}
  record(r,s,time,distance,c,clock,sky){
    if(!c||!c.ball)return;
    if(r!==this.route){this.reset();this.route=r}
    if(time+1e-6<this.next)return;
    this.next=Math.max(this.next+1/U_JOURNEY.camera.replay.hz,time+.001);
    const a=this.data,i=this.cursor*this.stride;
    a[i]=time;a[i+1]=distance;a[i+2]=s.z;a[i+3]=s.x;a[i+4]=s.hop;a[i+5]=s.rot;
    a[i+6]=s.speed;a[i+7]=c.heading;a[i+8]=c.fov;a[i+9]=clock;
    for(let k=0;k<3;k++){
      a[i+10+k]=c.ball[k];a[i+13+k]=c.eye[k];a[i+16+k]=c.target[k];
    }
    a[i+19]=c.bank||0;a[i+20]=+!!c.hideBall;
    a[i+21]=sky?.[0]??0;a[i+22]=sky?.[2]??0;a[i+23]=r.depth;
    this.cursor=(this.cursor+1)%this.cap;this.n=Math.min(this.cap,this.n+1);
  }
  snapshot(){
    if(this.n<3)return null;
    const list=[],a=this.data,d=this.stride;
    const stop=a[((this.cursor+this.cap-1)%this.cap)*d];
    for(let i=this.n;i>0;i--){
      const k=((this.cursor+this.cap-i)%this.cap)*d;
      if(stop-a[k]<=U_JOURNEY.camera.replay.seconds)list.push(a.subarray(k,k+d));
    }
    return list.length>=2?new UReel(list):null;
  }
}
class UReel {
  constructor(samples){
    this.list=samples;this.start=samples[0][0];this.end=samples[samples.length-1][0];
    this.hi=samples[samples.length-1][2];this.at=this.start;this.idx=0;
    this.rate=U_JOURNEY.camera.replay.speed;this.mode='arc';
    const a=samples[0];this.init={z:a[2],x:a[3],hop:a[4],rot:a[5],speed:a[6]};
  }
  bind(fc,on){
    const e=fc.el;
    e.shot.value=this.mode=fc.course.reducedMotion?'ride':'arc';
    e.seek.value=0;e.rate.textContent=String(this.rate)+'×';
    on(e.seek,'input',()=>{this.at=bm(this.start,this.end,+e.seek.value/1000);fc.still=null});
    on(e.rate,'click',()=>{
      const values=[U_JOURNEY.camera.replay.speed,1,.35];
      this.rate=values[(values.indexOf(this.rate)+1)%3];e.rate.textContent=this.rate+'×';
    });
    on(e.shot,'change',()=>{
      this.mode=e.shot.value;fc.still=null;if(this.mode==='fly')fc.reset();
    });
  }
  move(fc,dt){
    const cfg=U_JOURNEY.camera.replay;
    if(!fc.frozen)this.at+=dt*this.rate;
    if(this.at>this.end)this.at=this.start;
    const delta=this.at-(this.lastTime??this.start);this.lastTime=this.at;
    fc.sun=((fc.sun+delta)%SKY_CYCLE+SKY_CYCLE)%SKY_CYCLE;
    const list=this.list;
    while(this.idx>0&&this.at<list[this.idx][0])this.idx--;
    while(this.idx<list.length-2&&this.at>list[this.idx+1][0])this.idx++;
    const u=UReelData,s=fc.s;
    u.view().set(list[this.idx],0);u.view().set(list[this.idx+1],24);
    UBlood.check(UBlood.e.ub_reel(u.p,u.n,this.at));
    const a=u.view();
    s.z=a[2];s.x=a[3];s.hop=a[4];s.rot=a[5];s.speed=a[6];
    const p=(this.at-this.start)/(this.end-this.start);
    fc.el.seek.value=String(Math.round(p*1000));
    this.event=a[21]?Object.keys(UPhenomena.index)[a[21]-1]:null;this.phase=a[22];
    fc.time=this.at;fc.distance=a[1];fc.view.clock=a[9];fc.view.sceneClock=a[9]+1;
    const center=[a[10],a[11],a[12]];
    for(let i=0;i<3;i++)fc.eye[i]+=center[i]-fc.center[i];
    fc.center=center;
    if(this.mode==='arc'){
      const fork=UTraverse.split(UTraverse.at(fc.route,s.z),s.z);
      UBlood.check(UBlood.e.ub_orbit(u.p,u.n,p,cfg.orbit,cfg.distance,fork,fc.world.width/fc.world.height));
    }
    const b=u.view(),eye=[b[13],b[14],b[15]],target=[b[16],b[17],b[18]];
    const pose=fc.home={eye,target,heading:b[7],ball:center,fov:b[8],bank:b[19]};
    if(this.mode==='fly'){fc.move(dt);return}
    if(this.mode==='arc')eye[1]=Math.max(eye[1],fc.ground(eye[0],eye[2])+.52);
    pose.hideBall=this.mode==='ride'&&b[20]>.5;
    fc.eye=eye.slice();fc.pose=pose;
  }
}
