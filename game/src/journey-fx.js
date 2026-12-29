// Footprints are instances of a handful of very small meshes. They carry
// only the pose at contact. Freecam can look back at the rider's last marks.
class UTrailFX {
  constructor(course){
    this.course=course;this.meshes=new Map();
    const cfg=U_JOURNEY.interaction;
    this.cap=Math.ceil(cfg.remember/cfg.spacing)+3;
    this.marks=Array.from({length:this.cap},()=>({}));this.clear();
    this.ink=[1,1,1,0];this.press=[0,0,0,0];
  }
  clear(){
    this.last=this.mark=this.count=this.debt=this.dirt=this.wet=this.splash=0;
    this.lastTime=-1;this.previous=null;this.path=null;
  }
  mesh(type){
    if(this.meshes.has(type))return this.meshes.get(type);
    const m=new UMesh(10),tone=t=>[t,t,t];
    const pressed=type==='furrow';
    const stops=pressed?[-1,-.77,-.49,.47,.77,1]:[-1,-.48,.55,1];
    const high=pressed?[.01,.058,.015,.013,.055,.01]:[.008,.012,.014,.008];
    const light=pressed?[.93,1.24,.65,.76,1.12,.87]:[1.07,.72,.68,1.12];
    for(let i=1;i<stops.length;i++){
      const p=(j,d)=>[stops[j],high[j],d];
      const a=tone(light[i-1]),b=tone(light[i]);
      m.tri(p(i-1,-1),p(i-1,1),p(i,1),7,a,a,b);
      m.tri(p(i-1,-1),p(i,1),p(i,-1),7,a,b,b);
    }
    const handle=this.course.device.upload(m);
    this.meshes.set(type,handle);return handle;
  }
  imprint(z,x,s,info,stamp){
    const c=U_JOURNEY.interaction,surface=info.trail;
    const pt=uDetailTread(z,x,.012),yaw=Math.atan(slopeX(z));
    const a=uDetailTread(z-.26,x),b=uDetailTread(z+.26,x);
    const k=this.marks[this.mark];
    k.z=z;k.x=x;k.stamp=stamp;k.pt=move3(pt,this.course.layer.offset);
    k.rotation=[Math.atan2(a[1]-b[1],.52),yaw+Math.atan2(s.vx,s.speed),
      Math.atan2(uDetailTread(z,x+.18)[1]-uDetailTread(z,x-.18)[1],.36)];
    k.hard=['sand','snow','dust','brine','mud'].includes(surface);
    k.ink=this.color;
    const scuff=1+.088*Math.sin(z*3.1)+.052*Math.sin(z*11.64);
    k.strength=(k.hard?.43:surface==='leaves'?.23:surface==='silt'?.14:.17)*scuff;
    k.scale=[c.displace*(k.hard?.44:.41)*scuff,1,c.spacing*.54];
    this.mark=(this.mark+1)%this.cap;this.count=Math.min(this.count+1,this.cap);
  }
  update(route,s,fall,t,p,dt){
    const cfg=U_JOURNEY.interaction,course=this.course;
    if(route!==this.path){this.clear();this.path=route}
    const id=biomeId(route,s.z),info=U_JOURNEY.regions[id].surface;
    if(this.previous!==id){
      this.color=info.stain.match(/../g).map(a=>parseInt(a,16)/255);
      this.previous=id;
    }
    this.splash=Math.max(0,this.splash-dt);
    const wet=info.water*(.39+.61*p.rain)+.25*p.rain+this.splash;
    const contact=!fall&&s.hop<.018;
    this.wet=clamp(this.wet+dt*(contact?wet*1.14:0)-dt/cfg.wetSeconds,0,1);
    const earth=info.dirt*(.26+.78*s.speed/37);
    this.dirt=clamp(this.dirt+dt*(contact?.36*earth:0)
      -dt*(1/cfg.coatSeconds+.19*p.rain+.21*this.splash),0,1);
    for(let i=0;i<3;i++)this.ink[i]=bm(this.ink[i],this.color[i],Math.min(1,dt*1.92));
    this.ink[3]=this.dirt;
    if(!contact){this.last=s.z;this.lastTime=-1;return}
    const stride=cfg.spacing;
    if(this.lastTime<0||this.last<s.z-4)this.last=s.z-stride;
    const water=wet>.49||['brine','spray','silt'].includes(info.trail);
    // Interpolate across a slow frame instead of stamping several marks on
    // top of one another. Keep the actual cut-outs clear on both shoulders.
    while(this.last+stride<=s.z+.00001){
      this.last+=stride;
      const x=s.x-clamp((s.z-this.last)*s.vx/Math.max(1,s.speed),-.85,.85);
      let solid=true;
      for(const o of route.contacts)if(o.kind==='hole'&&Math.abs(o.z-this.last)<3.8&&Math.abs(o.x-x)<2.06){solid=false;break}
      // Only a basin's water shader makes ripples. Damp soil, spray and
      // the submerged bed still take a normal contact mark.
      if(solid)this.imprint(this.last,x,s,info,t);
    }
    this.lastTime=t;
    if(course.reducedMotion)return;
    const rain=p.rain,fast=s.speed/37,energy=course.fidelity??1;
    this.debt=Math.min(3,this.debt+dt*cfg.emitRate*cfg.contactDebris*(.25+.94*fast)*info.scatter*energy);
    if(this.debt<1)return;
    const pt=uDetailTread(s.z,s.x,.044),r=stream((t*15431)|0),a=Math.atan(slopeX(s.z));
    for(;this.debt>=1;this.debt--){
      const side=r()>.5?1:-1,vy=.81+r()*1.14,v=side*(.91+1.92*r());
      const leaf=['grass','moss','leaves','spores'].includes(info.trail),spray=water||rain>.62;
      const kind=spray?'droplet':leaf?'leaf':'dust';
      const along=s.speed*(.19+.23*r());
      course.emitBit({station:s.z,kind,impact:spray?'puddle':leaf?'leaf':'land',
        x:pt[0]+side*.19,y:pt[1],z:pt[2],dx:v*Math.cos(a)+along*Math.sin(a),dy:vy,
        dz:-v*Math.sin(a)+along*Math.cos(a),strength:spray?.64:leaf?.86:.47,
        roll:r(),yaw:2*Math.PI*r(),spin:6*r()-3,scale:(spray?.066:leaf?.14:.109)*(.61+.88*r()),
        age:0,life:spray?.33:leaf?.61:.39});
    }
  }
  shade(light,camera,grounded){
    const r=this.press;
    for(let i=0;i<3;i++)r[i]=camera.ball[i];
    r[3]=grounded&&!this.course.reducedMotion?U_JOURNEY.interaction.grassBend:0;
    light.contact=r;light.ink=this.ink;light.beading=this.wet;
  }
  draw(device,z,t,flight){
    if(!this.count)return;
    const limit=U_JOURNEY.interaction.remember;
    const near=flight?limit:device.mode==='software'?8:12;
    for(let i=0;i<this.count;i++){
      const m=this.marks[(this.mark+this.cap-i-1)%this.cap],d=z-m.z;
      if(d>near)break;
      if(d<-.18||m.stamp>t+.015)continue;
      const a=1-smooth(near*.73,near,d);
      if(m.hard||m.strength>.15)device.draw(this.mesh(m.hard?'furrow':'brush'),{
        offset:m.pt,rotation:m.rotation,scale:m.scale,tint:m.ink,opacity:m.strength*a});
    }
  }
}

// A short rare event temporarily changes the same light and sky as weather.
// All high detail sky effects live behind the depth-tested foreground.
const UPhenomena=(()=>{
  const names={eclipse:'Solar eclipse',meteor:'Meteor shower',aurora:'Polar lights',moths:'Lantern flight',
    bloom:'Petal wind',mist:'Cloud tide',plankton:'Luminous current'};
  const index={eclipse:1,meteor:2,aurora:3,moths:4,bloom:5,mist:6,plankton:7};
  function color(p,id,phase,amount,reduce){
    if(!p.world||!id||phase<=0||phase>=1)return;
    const a=amount*smooth(0,.26,phase)*(1-smooth(.70,1,phase));
    const kind=index[id];
    p.eventSky=[kind,a,phase,reduce?0:1];p.airLabel=names[id];
    let brightness=1;
    if(id==='eclipse'){
      brightness=1-a*U_JOURNEY.events.solarDimming;
      p.world.direct*=brightness;p.light*=1-.37*a;
      p.world.softness+=.21*a;
    }
    const haze=id==='mist',cold=id==='aurora'||id==='plankton';
    for(let i=0;i<3;i++){
      p.key[i]*=brightness;
      p.ambient[i]*=(.58+.42*brightness)*(1+a*(cold?[.02,.16,.17]:haze?[.16,.13,.09]:[.05,.03,.01])[i]);
      p.zenith[i]*=brightness;
      p.horizon[i]*=.24+.76*brightness;
      if(haze){
        p.zenith[i]=bm(p.zenith[i],p.mist[i],a*.53);
        p.horizon[i]=bm(p.horizon[i],p.mist[i],a*.91);
        p.mist[i]=bm(p.mist[i],p.cloudRim[i],a*.21);
      }else if(cold)p.horizon[i]+=a*[.01,.087,.114][i];
    }
    if(haze){p.clouds=bm(p.clouds,1,a);p.world.mist+=a*.92}
    if(id==='plankton'&&p.marine)p.marine[2]*=1+a*.46;
  }
  function veil(course,p,z){
    const spec=p.eventSky;
    if(!spec||spec[0]<4||spec[1]<.015||!spec[3])return;
    const [kind,power]=spec,wet=kind===7,cloud=kind===6;
    const count=Math.ceil((course.device.mode==='software'?5:15)*(course.fidelity??1)),offset=course.layer.offset;
    const t=course.clock,d=course.device;
    const tint=wet?[.36,1.66,2.1]:kind===5?[2.36,1.18,1.56]:cloud?[1,1.16,1.34]:[2.7,2.06,.86];
    for(let i=0;i<count;i++){
      const band=(i*8.46+t*(cloud?.31:1.55))%39;
      const x=Math.sin(t*.43+i*34.12)*6.21;
      const y=(cloud?1.06:3.34)+Math.sin(i*9.41+t*1.62)*(cloud?.48:2.79);
      const scale=cloud?[5.19,.87,3.8]:wet?.106:.19;
      const a=smooth(0,5,band)*(1-smooth(25,39,band));
      if(a>.01)d.draw(course.effects[wet?'droplet':cloud?'dust':'leaf'],{
        offset:move3(uPoint(z+band,x,y),offset),scale,tint,airFade:cloud?4.2:3.1,
        rotation:[cloud?0:t*1.19,i*1.28,cloud?0:Math.sin(t*3+i)],opacity:a*power*(cloud?.093:.84)});
    }
  }
  return {names,index,color,veil};
})();
