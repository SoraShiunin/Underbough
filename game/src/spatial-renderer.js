/* Underbough's spatial renderer. Geometry, camera and depth convention are shared by both backends. */
(() => {
  'use strict';
  const STRIDE=12, WHITE=[1,1,1], ZERO=[0,0,0], clip=(v,l,h)=>Math.max(l,Math.min(h,v));
  const sine=Float32Array.from({length:1024},(_,i)=>Math.sin(i*Math.PI/512));
  const unit=(p)=>{const d=Math.hypot(...p)||1;return p.map(v=>v/d)};
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const CLEAR_SKY={horizon:[.698,.797,.862],zenith:[.214,.419,.680],mist:[.847,.893,.925],
    cloudBase:[.547,.624,.694],cloudRim:[.995,.966,.896],ambient:WHITE,key:WHITE,light:1,night:0,
    sunTint:[1,.89,.65],solar:1,lunar:0,moon:[.44,.24,.86]};

  class UMesh {
    constructor(capacity=0){
      this.min=[Infinity,Infinity,Infinity];this.max=[-Infinity,-Infinity,-Infinity];
      this.triangles=0;this.transmission=false;
      this.values=new Float64Array(36*capacity);
    }
    // Preserve double precision for slope fitting and emit float32 only at
    // upload. Each new prop reserves a whole triangle, never twelve pushes.
    get vertices(){return this.values.subarray(0,this.triangles*36)}
    reserve(length){
      if(this.values.length<length){
        const larger=new Float64Array(Math.max(length,36*64,this.values.length*2));
        larger.set(this.values);this.values=larger;
      }
      return this.values;
    }
    appendVertices(source){
      const offset=this.triangles*36;
      this.reserve(offset+source.length).set(source,offset);
    }
    tri(a,b,c,material=0,color=WHITE,colorB=color,colorC=color){
      const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
      const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,inv=1/(Math.hypot(nx,ny,nz)||1);
      const uv=Number.isFinite(a[3])&&Number.isFinite(a[4])&&Number.isFinite(b[3])&&Number.isFinite(b[4])&&Number.isFinite(c[3])&&Number.isFinite(c[4]);
      if((material===8||material===12)&&uv)this.transmission=true;
      let at=this.triangles*36;
      const out=this.reserve(at+36);
      for(let i=0;i<3;i++){
        const p=i===0?a:i===1?b:c,rgb=i===0?color:i===1?colorB:colorC;
        let normalX=nx*inv,normalY=ny*inv,normalZ=nz*inv;
        if(material===6){const d=1/(Math.sqrt(p[0]*p[0]+p[1]*p[1]+p[2]*p[2])||1);normalX=p[0]*d;normalY=p[1]*d;normalZ=p[2]*d}
        else if(p.smooth!==undefined){
          // Keep the hard cap of a cut stem or cliff where faces diverge.
          const alignment=normalX*p[5]+normalY*p[6]+normalZ*p[7];
          const w=p.smooth*clip((alignment-.08)*2.5,0,1);
          normalX+=(p[5]-normalX)*w;normalY+=(p[6]-normalY)*w;normalZ+=(p[7]-normalZ)*w;
          const mag=Math.hypot(normalX,normalY,normalZ)||1;
          normalX/=mag;normalY/=mag;normalZ/=mag;
        }
        else if(Number.isFinite(p[7])){normalX=p[5];normalY=p[6];normalZ=p[7]}
        out[at++]=p[0];out[at++]=p[1];out[at++]=p[2];
        out[at++]=normalX;out[at++]=normalY;out[at++]=normalZ;
        out[at++]=rgb[0];out[at++]=rgb[1];out[at++]=rgb[2];
        out[at++]=uv?p[3]:0;out[at++]=uv?p[4]:0;
        // Wood needs both grain UVs. Its unused material fraction carries
        // the blend with the forest floor without another vertex attribute.
        const finish=material>=13?clip(p[8]??1,0,1)*.48:
          material===2.33?(p[8]??0)*.48:material===2?(p[8]??0)*.24:0;
        out[at++]=material+(uv?32:0)+finish;
        for(let j=0;j<3;j++){if(p[j]<this.min[j])this.min[j]=p[j];if(p[j]>this.max[j])this.max[j]=p[j]}
      }
      this.triangles++;return this;
    }
    // Shear one freshly emitted small prop onto a sampled surface plane.
    // Use the inverse transpose for its normals. Keep the stream bounds
    // conservative so a tilted shell cannot disappear at a frustum edge.
    incline(first,p,xAxis,zAxis){
      const det=xAxis[0]*zAxis[2]-xAxis[2]*zAxis[0];
      if(Math.abs(det)<.00001)return;
      const dx=clip((xAxis[1]*zAxis[2]-xAxis[2]*zAxis[1])/det,-.93,.93);
      const dz=clip((xAxis[0]*zAxis[1]-xAxis[1]*zAxis[0])/det,-.93,.93);
      const a=this.vertices;
      for(let i=first;i<a.length;i+=STRIDE){
        a[i+1]+=dx*(a[i]-p[0])+dz*(a[i+2]-p[2]);
        this.min[1]=Math.min(this.min[1],a[i+1]);this.max[1]=Math.max(this.max[1],a[i+1]);
        const nx=a[i+3]-dx*a[i+4],ny=a[i+4],nz=a[i+5]-dz*a[i+4];
        const unit=1/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1);
        a[i+3]=nx*unit;a[i+4]=ny*unit;a[i+5]=nz*unit;
      }
    }
    triangle(...args){return this.tri(...args)}
    quad(a,b,c,d,material=0,color=WHITE){return this.tri(a,b,c,material,color).tri(a,c,d,material,color)}
  }

  // A driver fallback can reuse the same handles without restarting a
  // ride. Reconstruct the legacy interleaved layout only if that happens.
  function restoreSurface(h){
    const a=h.data,b=h.shade,full=new Float32Array(a.length*2);
    for(let i=0,k=0;i<a.length;i+=6,k+=12){
      for(let j=0;j<3;j++){
        full[k+j]=a[i+j];full[k+j+3]=b[i+j]/16384;
        full[k+j+6]=b[i+j+3]/4096;full[k+j+9]=a[i+j+3];
      }
    }
    h.data=full;h.shade=null;
  }

  // Static terrain and trees share an unscaled transform. Only moving props
  // need fresh matrices. Passes may keep the shared values until frame end.
  const identity=new Float32Array([1,0,0,0,1,0,0,0,1]);
  function transform(handle,opts){
    if(!opts.rotation&&opts.scale==null){
      const offset=opts.offset||ZERO,p=handle.center;
      const center=offset[0]||offset[1]||offset[2]?[offset[0]+p[0],offset[1]+p[1],offset[2]+p[2]]:p;
      return {m:identity,n:identity,stationary:true,offset,center,box:handle.box,radius:handle.radius,tint:opts.tint||WHITE,alpha:clip(opts.opacity??1,0,1)};
    }
    return UBRender.transform(handle,opts);
  }
  function camera(w,h,c,res){
    const fixed=UBRender.camera(w,h,c,res);
    const weather=c.weather||CLEAR_SKY;
    fixed.weather=weather;fixed.skySun=weather.sun||fixed.sun;
    return Object.assign(fixed,{
      marine:weather.marine||ZERO,rain:clip(c.rain||0,0,1),ground:clip(weather.ground??c.rain??0,0,1),inside:clip(Number(c.inside)||0,0,1),time:c.time||0,grove:c.grove||null,
      opening:clip(c.opening||0,0,1),clouds:clip(c.clouds??.75,0,1)});
  }

  // Snap only the storage window. Its 12 m steps are whole 0.75 m texels.
  // The fade follows the camera continuously, even between texture uploads.
  const SHADE_SIZE=128,SHADE_SPAN=96,SHADE_GRID=12;
  const marsh=id=>id===5||id===11||id===9||id===12;
  function groveMask(cam,previous,lit=false){
    if(!cam.grove?.crowns?.size||cam.inside>.78)return null;
    const sx=cam.sun[0]/cam.sun[1],sz=cam.sun[2]/cam.sun[1],k=SHADE_SIZE/SHADE_SPAN;
    const prior=previous?.layer===cam.grove&&previous.lit===lit?previous:null;
    // Follow the sun map's advance while keeping wetland reflections close.
    const ahead=22+6*(cam.lead??0);
    const ey=cam.eye[1]+cam.f[1]*ahead;
    const x=cam.eye[0]+cam.f[0]*ahead-sx*ey,z=cam.eye[2]+cam.f[2]*ahead-sz*ey;
    // Transport the previous lattice by the change of sun angle at the local
    // trail height. A steady sun keeps every sample fixed even on a deep run.
    const ax=prior?prior.x-(sx-prior.sx)*ey:0,az=prior?prior.z-(sz-prior.sz)*ey:0;
    const tileX=ax+Math.round((x-ax-SHADE_SPAN*.5)/SHADE_GRID)*SHADE_GRID;
    const tileZ=az+Math.round((z-az-SHADE_SPAN*.5)/SHADE_GRID)*SHADE_GRID;
    // Blue and alpha carry vertical projections for wetland reflections.
    const art=cam.weather?.world,flood=!!art&&(marsh(art.a)||marsh(art.b));
    const waterX=cam.eye[0]+cam.f[0]*12,waterZ=cam.eye[2]+cam.f[2]*12;
    const surfaceX=flood?Math.round(waterX/5)*5-20:0,surfaceZ=flood?Math.round(waterZ/5)*5-20:0;
    const revision=cam.grove.shadeRevision||0;
    const sameWater=prior&&prior.revision===revision&&prior.floodTile[3]===+flood&&
      prior.floodTile[0]===surfaceX&&prior.floodTile[1]===surfaceZ;
    const reuse=sameWater&&prior.x===tileX&&prior.z===tileZ&&prior.sx===sx&&prior.sz===sz;
    // Rotate two sets of pixels. Returning a different mask signals an upload
    // to both GL paths, while moving only the focus leaves the texture intact.
    const area=SHADE_SIZE*SHADE_SIZE;
    const pixels=(reuse?prior.pixels:prior?.spare)??{
      data:new Uint8Array(area),ground:lit?null:new Uint8Array(area),packed:new Uint8Array(area*4),
      focus:[0,0,0,0],floodTile:[0,0,1/40,0]
    };
    const {focus,floodTile,data,packed}=pixels;
    focus[0]=x-tileX;focus[1]=z-tileZ;focus[2]=waterX-surfaceX;focus[3]=waterZ-surfaceZ;
    if(reuse)return prior;
    floodTile[0]=surfaceX;floodTile[1]=surfaceZ;floodTile[3]=+flood;
    const offset=cam.grove.offset;
    UBRender.canopy(cam.grove,sx,sz,tileX,tileZ,data);
    // The light map already resolves the trunks. Only fallbacks need the
    // projected bole mask. Keep canopy fill and wetland reflections separate.
    const ground=lit?data:pixels.ground;
    if(!lit)ground.set(data);
    if(!lit)for(const crowns of cam.grove.crowns.values())for(const [a,b,r0,r1] of (crowns.wood||[])){
      const ax=(a[0]+offset[0]-sx*(a[1]+offset[1])-tileX)*k-.5,az=(a[2]+offset[2]-sz*(a[1]+offset[1])-tileZ)*k-.5;
      const bx=(b[0]+offset[0]-sx*(b[1]+offset[1])-tileX)*k-.5,bz=(b[2]+offset[2]-sz*(b[1]+offset[1])-tileZ)*k-.5;
      const dx=bx-ax,dz=bz-az,len=dx*dx+dz*dz,margin=(Math.max(r0,r1)+.95)*k;
      const x0=Math.max(0,Math.floor(Math.min(ax,bx)-margin)),x1=Math.min(SHADE_SIZE-1,Math.ceil(Math.max(ax,bx)+margin));
      const z0=Math.max(0,Math.floor(Math.min(az,bz)-margin)),z1=Math.min(SHADE_SIZE-1,Math.ceil(Math.max(az,bz)+margin));
      for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
        const f=clip(((x-ax)*dx+(z-az)*dz)/(len||1),0,1);
        const radial=Math.hypot(x-ax-f*dx,z-az-f*dz),width=(r0+(r1-r0)*f)*k;
        const penumbra=.60+.38*f,edge=clip((width+penumbra-radial)/(2*penumbra),0,1);
        const i=x+z*SHADE_SIZE;
        ground[i]=Math.min(ground[i],Math.round(data[i]*(1-.93*(crowns.shadowWeight??1)*edge*edge*(3-2*edge))));
      }
    }
    if(sameWater)packed.set(prior.packed);
    for(let i=0;i<data.length;i++){
      packed[4*i]=data[i];packed[4*i+1]=ground[i];
      if(!sameWater){packed[4*i+2]=0;packed[4*i+3]=255;}
    }
    if(flood&&!sameWater){
      const f=SHADE_SIZE/40;
      function stamp(x,z,radius,channel,weight){
        const cx=(x+offset[0]-surfaceX)*f-.5,cz=(z+offset[2]-surfaceZ)*f-.5;
        const rad=radius*f;
        if(cx+rad<0||cz+rad<0||cx-rad>=SHADE_SIZE||cz-rad>=SHADE_SIZE)return;
        const x0=Math.max(0,Math.floor(cx-rad)),x1=Math.min(SHADE_SIZE-1,Math.ceil(cx+rad));
        const z0=Math.max(0,Math.floor(cz-rad)),z1=Math.min(SHADE_SIZE-1,Math.ceil(cz+rad));
        for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
          const a=(i-cx)/rad,b=(j-cz)/rad,dist=a*a+b*b;
          if(dist>=1)continue;
          const index=(j*SHADE_SIZE+i)*4+channel;
          if(channel===2)packed[index]=Math.max(packed[index],Math.round(255*weight*(1-Math.sqrt(dist))));
          else packed[index]=Math.round(packed[index]*(1-.79*weight*(1-dist*dist)));
        }
      }
      for(const set of cam.grove.crowns.values()){
        const weight=set.shadowWeight??1;
        for(const [x,,z,,w,,d] of set)stamp(x,z,Math.max(w,d)*1.13,3,weight);
        for(const [p,,r] of set.wood||[])stamp(p[0],p[2],1.29+r,2,weight);
        for(const [p,r] of set.wetFeet||[])stamp(p[0],p[2],1.21+r,2,weight);
        for(const [p,r] of set.breakers||[])stamp(p[0],p[2],r*2.56,2,weight);
      }
    }
    return {layer:cam.grove,data,ground,packed,x:tileX,z:tileZ,sx,sz,revision,lit,focus,floodTile,pixels,spare:prior?.pixels};
  }
  function shadeAt(mask,u,v,onGround=false){
    if(!mask)return 1;
    const dx=u-mask.x,dz=v-mask.z,sx=dx/SHADE_SPAN,sz=dz/SHADE_SPAN;
    const distance=Math.max(Math.abs(dx-(mask.focus?.[0]??48)),Math.abs(dz-(mask.focus?.[1]??48)));
    if(distance>=41)return 1;
    const a=clip((41-distance)/11,0,1), f=a*a*(3-2*a);
    // Match the GL texture's linear filtering. Nearest sampling reveals the
    // projected canopy tiles as large squares crossing the close trail.
    const x=clip(sx*SHADE_SIZE-.5,0,SHADE_SIZE-1),z=clip(sz*SHADE_SIZE-.5,0,SHADE_SIZE-1);
    const i=x|0,j=z|0,fx=x-i,fz=z-j,ix=Math.min(i+1,SHADE_SIZE-1);
    const prev=j*SHADE_SIZE,next=Math.min(j+1,SHADE_SIZE-1)*SHADE_SIZE,d=onGround?(mask.ground||mask.data):mask.data;
    const lo=d[prev+i]+(d[prev+ix]-d[prev+i])*fx,hi=d[next+i]+(d[next+ix]-d[next+i])*fx;
    return 1-f*(1-(lo+(hi-lo)*fz)/255);
  }
  globalThis.uCanopyShade={groveMask,shadeAt,size:SHADE_SIZE};
  const VERT=`
  attribute vec3 pos,norm,color;
  attribute vec2 uv;
  attribute float material;
  ${globalThis.ubMaterialParts}
  uniform mat3 model,normalMat;
  uniform vec3 offset,eye,right,up,forward,tint;
  uniform vec4 projection;
  #ifdef UB_QUALITY
  uniform bool instanced;
  attribute mat3 iModel,iNormal;
  attribute vec3 iOffset,iTint;
  ${globalThis.ubLivingVerts||''}
  #endif
  #ifdef SMALL_FRAGMENT
    varying mediump vec3 toEye;
  #endif
  varying vec3 wp,lp,N,C;
  varying vec2 tc;
  varying vec2 materialInfo;
  varying float depth;
  #ifdef UB_QUALITY
    invariant gl_Position;
  #endif
  void main(){
    lp=pos;
    #ifdef UB_QUALITY
      vec3 anchor=instanced?iOffset:offset;
      vec3 localN=norm*(1./16384.);
      vec3 p=${globalThis.ubLivingVerts?'livingPosition(pos,localN,material,uv,anchor)':'pos'};
      wp=(instanced?iModel:model)*p+anchor;
      N=normalize((instanced?iNormal:normalMat)*localN);
      C=(color*(1./4096.))*(instanced?iTint:tint);
    #else
      wp=model*pos+offset;
      N=normalize(normalMat*norm);C=color*tint;
    #endif
    vec3 relative=wp-eye;depth=dot(relative,forward);
    #ifdef SMALL_FRAGMENT
      // Subtract in the highp vertex stage, not in two quantized world positions.
      toEye=-relative;
    #endif
    gl_Position=vec4(dot(relative,right)*projection.x,dot(relative,up)*projection.y,
      depth*projection.z+projection.w,depth);
    tc=uv;materialInfo=materialParts(material);
    #ifdef UB_SPRAYS
      if(material>=42.&&material<43.)tc*=vec2(.5,1./3.);
    #endif
  }`;
  // The sky fills uncovered samples behind the opaque pass.
  const FRAG=`
  precision highp float;
  #ifdef SMALL_FRAGMENT
    varying mediump vec3 toEye;
  #endif
  varying vec3 wp,lp,N,C;
  varying vec2 tc;
  varying vec2 materialInfo;
  varying float depth;
  uniform vec3 sun;
  #ifdef UB_QUALITY
    uniform vec4 trailInk;uniform float beading;
  #endif
  #ifndef SMALL_FRAGMENT
    uniform vec3 eye;
  #endif
  uniform float rain,time,inside,opening,opacity,shadow,groundWet;
  ${globalThis.ubSceneCoverage}
  uniform float desertLight;
  uniform vec4 waterPatch;
  uniform vec3 poolHorizon,poolZenith,marine;
  uniform vec3 ambientTone,keyTone;
  uniform vec2 lightingPhase;
  uniform vec4 groveTile,shadeFocus;
  uniform sampler2D wood,bark,floorMap,patina,foliage,canopyMap,fallenLeaves,groveMap;
  #ifdef UB_QUALITY
  ${globalThis.ubLightQuality||''}
  #if defined(UB_HOME) && UB_HOME == 16
    ${globalThis.ubWatershed||''}
  #endif
  #endif
  #ifdef UB_NOISE_TILE
  uniform sampler2D noiseAtlas;
  #else
  float hash(vec2 p){return fract(sin(dot(mod(p,1024.),vec2(127.1,311.7)))*4375.5453);}
  #endif
  float noise(vec2 p){
    vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
    #ifdef UB_NOISE_TILE
    return texture2D(noiseAtlas,(i+u+.5)*(1./256.)).r;
    #else
    return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y);
    #endif
  }
  // Distance between the two nearest evaporation cells. Their shared
  // perimeter makes a broken pale rim and a narrow, darker fissure.
  float saltSeam(vec2 p){
    vec2 cell=floor(p),st=fract(p);
    float a=8.,b=8.;
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
      vec2 h=vec2(float(i),float(j)),k=cell+h;
      #ifdef UB_NOISE_TILE
      vec2 r=h+.19+.62*texelFetch(noiseAtlas,ivec2(k)&ivec2(255),0).rg-st;
      #else
      vec2 r=h+.19+.62*vec2(hash(k),hash(k+vec2(34.,72.)))-st;
      #endif
      float d=dot(r,r);
      b=min(b,max(a,d));a=min(a,d);
    }
    return sqrt(b)-sqrt(a);
  }
  #ifdef UB_QUALITY
  ${globalThis.ubTerrainQuality||''}
  #endif
  float castVisibility(vec2 projected,bool groundReceiver){
    if(groveTile.w<.5)return 1.;
    vec2 relative=projected-groveTile.xy,uv=relative*groveTile.z;
    vec2 edge=abs(relative-shadeFocus.xy);
    float rim=1.-smoothstep(30.,41.,max(edge.x,edge.y));
    vec2 mask=texture2D(groveMap,uv).rg;return mix(1.,groundReceiver?mask.g:mask.r,rim);
  }
  float waterRing(vec2 uv,vec2 origin,float phase){
    float age=fract(time*.89+phase);
    float d=length(uv-origin),width=.055-age*.013;
    float wave=1.-smoothstep(.007,width,abs(d-(.046+.31*age)));
    return wave*smoothstep(.04,.18,age)*(1.-smoothstep(.57,.98,age));
  }
  vec4 waterShade(vec3 n,vec3 v){
    float wet=waterPatch.x,seed=waterPatch.y,wear=waterPatch.z;
    float w=length(tc)+.066*sin(tc.x*9.6+seed)*cos(tc.y*6.8-seed)+.033*sin((tc.x+tc.y)*10.8-seed);
    #ifdef UB_QUALITY
      if(ecology.w>.5){
        float margin=fieldNoise(wp.xz*1.6+seed*.071);
        float grains=fieldNoise(wp.zx*5.57+seed*.017);
        w+=.19*(margin-.49)+.13*(grains-.5);
      }
    #endif
    float radius=.27+.56*sqrt(wet),bank=1.-smoothstep(.53,1.08,w);
    float liquid=smoothstep(.10,.29,wet)*(1.-smoothstep(radius-.105,radius+.02,w));
    float muck=bank*max(.22*wear,.58*wet);
    if(liquid+muck<.007)discard;
    vec3 n2=normalize(mix(n,vec3(0.,1.,0.),.57)+vec3(.039*sin(tc.y*10.8-time*.82+seed),0.,
      .036*sin(tc.x*10.9+time*.71-seed))*waterPatch.w);
    vec3 R=reflect(-v,n2);
    float fres=pow(1.-clamp(dot(n2,v),0.,1.),3.);
    vec2 sampleAt=(wp.xz+R.xz*(1.9+4.*max(R.y,0.)))*.045;
    float crown=texture2D(canopyMap,sampleAt).g;
    float trees=smoothstep(.39,.75,crown)*(.48+.52*smoothstep(.02,.72,R.y));
    vec3 sky=mix(poolHorizon,poolZenith,smoothstep(.05,.81,R.y))*mix(1.,.75,rain);
    vec3 lo=vec3(.085,.116,.087)*ambientTone,bed=vec3(.19,.142,.094)*ambientTone;
    #ifdef UB_QUALITY
    if(ecology.w>.5){
      trees=mix(.93,trees,climateA.z);lo=mix(lo,realmFill*.29*ambientTone,.54);
      float vein=fieldNoise(wp.zx*1.88);
      float leaf=texture2D(canopyMap,wp.xz*.19+.21*R.xz).r;
      float stone=regionWeight(3.)+regionWeight(9.)+regionWeight(12.);
      vec3 cloud=texture2D(reflectionSky,R.xz*(.327/(.375+max(.0,R.y)))*cloudDeck.z+cloudDeck.xy).rgb;
      float lit=smoothstep(.43,.75,cloud.r-cloudDeck.w);
      sky=mix(sky,poolHorizon*(.61+.28*cloud.g),lit);
      trees*=mix(1.,.34+.75*leaf,climateA.z*smoothstep(-.21,.26,R.y));
      bed=mix(realmBed,realmFilm,.28+.44*vein)*ambientTone*(.47+.36*vein-.09*stone);
      liquid*=.84+.16*vein;muck*=.64+.44*vein;
    }
    #endif
    vec3 reflected=mix(lo,sky,trees);
    float gleam=pow(max(0.,dot(R,sun)),17.)*.11*lightingPhase.x*(1.-rain*.75);
    float lip=(1.-smoothstep(.012,.068,abs(w-radius+.045)))*(.6+.4*sin(tc.x*10.+seed)*cos(tc.y*13.+seed));
    float rip=0.;
    if(rain>.08&&waterPatch.w>.01&&liquid>.12){
      float a=waterRing(tc,vec2(sin(seed)*.24,cos(seed)*.25),seed*.234);
      float b=waterRing(tc,vec2(cos(seed)*.29,sin(seed)*.30),seed*.167+.53);
      rip=(a+b)*rain*waterPatch.w*.075;
    }
    vec3 water=mix(bed,reflected,.56+.42*fres)+vec3(1.,.92,.76)*gleam;
    water+=vec3(.71,.81,.82)*(lip*.044+min(.096,rip))*(.46+.54*lightingPhase.x);
    vec3 mud=vec3(.117,.088,.059)*ambientTone*(.92+.19*cos(tc.y*13.+seed)*sin(tc.x*11.+seed));
    #ifdef UB_QUALITY
    if(ecology.w>.5){
      mud=mix(mud,realmBed*ambientTone*.56,.73);
      float scum=smoothstep(.59,.83,fieldNoise(wp.xz*3.1+waterPatch.y*.017));
      mud*=.91+.29*scum;
      water=mix(water,realmEdge*ambientTone*.73,scum*regionWeight(5.)*.48);
    }
    #endif
    return vec4(mix(mud,water,liquid),opacity*min(.88,muck+.73*liquid));
  }
  vec3 surfaceScan(float frame,vec2 coord){
    // Use the unwrapped coordinate to choose the mip. Differentiating fract()
    // across a repeat turns a ~1 texel footprint into an entire material tile.
    vec2 scale=vec2(480./2048.,480./1024.);
    vec2 cell=vec2(mod(frame,4.),floor(frame/4.))*vec2(.25,.5);
    vec2 wrapped=fract(coord);
    vec2 uv=cell+vec2(16./2048.,16./1024.)+wrapped*scale;
    #if __VERSION__ >= 300 || defined(ATLAS_DERIVATIVES)
      vec2 dx=dFdx(coord),dy=dFdy(coord);
      // The 16px wrapped gutters reach the first texel centers at mip 5.
      // Keep trilinear filtering below that level so another scan never bleeds in.
      float footprint=max(max(length(dx),length(dy)),.25/480.);
      float safeFootprint=min(footprint,31.5/480.);
      #if __VERSION__ >= 300
        float level=safeFootprint/footprint;
        return textureGrad(patina,uv,dx*scale*level,dy*scale*level).rgb;
      #elif defined(ATLAS_GRADIENTS)
        float level=safeFootprint/footprint;
        return texture2DGradEXT(patina,uv,dx*scale*level,dy*scale*level).rgb;
      #else
        // WebGL 1 can correct the implicit mip bias even without explicit LOD.
        float wrappedFootprint=max(max(length(dFdx(wrapped)),length(dFdy(wrapped))),.25/480.);
        return texture2D(patina,uv,log2(safeFootprint/wrappedFootprint)).rgb;
      #endif
    #else
      // The last-resort atlas comes prefiltered at upload and uses bilinear sampling.
      return texture2D(patina,uv).rgb;
    #endif
  }
  // The sheltered shaft needs no above-ground noise or canopy lookups.
  // C already contains the seeded rim light, darker seams and seep paths.
  vec3 hollowLight(vec3 n,vec3 v){
    float x=clamp(materialInfo.y/.48,0.,1.);
    // Keep rock in the free blue plane of the repeating canopy map.
    // These tones are a linear fit to the original wet-slate scan.
    float facet=texture2D(canopyMap,tc).b;
    vec3 rock=max(vec3(0.),facet*vec3(.942,1.004,1.095)+vec3(.007,.004,-.026));
    vec3 skin=surfaceScan(5.,tc);
    float e=smoothstep(.04,.96,x+(facet-.34)*2.92*x*(1.-x));
    skin=mix(skin,rock,e);
    #if __VERSION__ >= 300
      // Derive a shallow height gradient from this same scan. No extra
      // samples, tangent attributes, geometry or texture units.
      vec3 dx=dFdx(wp),dy=dFdy(wp);
      vec3 r1=cross(dy,n),r2=cross(n,dx);
      float det=dot(dx,r1);
      float h=dot(skin,vec3(.30,.54,.16))*mix(.006,.016,e);
      float fade=1.-smoothstep(.00024,.0016,max(dot(dx,dx),dot(dy,dy)));
      vec3 grad=sign(det)*(dFdx(h)*r1+dFdy(h)*r2);
      n=normalize(max(abs(det),1e-8)*n-grad*fade);
    #endif
    vec3 base=skin*(.42+.59*C)*(1.-groundWet*mix(.16,.075,e));
    vec3 sky=mix(vec3(.78,.93,.87),vec3(.94,1.02,1.07),lightingPhase.y)*ambientTone;
    vec3 fill=(.414+.19*n.y+.09*lightingPhase.y)*sky;
    float shaft=(1.-rain*.75)*(1.-inside*.67)*(.105+.18*opening)*lightingPhase.x;
    vec3 lit=base*(fill+max(dot(n,sun),0.)*shaft*keyTone);
    // Wet facets catch the moving sky through the mouth; inside, the
    // glassy crevices pick up a softer grazing highlight from the exit.
    float seep=smoothstep(.008,.147,C.g-C.r);
    float edgeLight=smoothstep(.24,.54,facet)*e*(.43+.64*seep+.56*groundWet);
    float grazing=1.-max(dot(n,v),0.);
    float wet=edgeLight*(.018+.12*grazing*grazing);
    float flash=max(0.,dot(n,normalize(sun+v)));
    flash*=flash;flash*=flash;flash*=flash;flash*=flash;
    return lit+wet*mix(poolHorizon,sky,.68)*(.31+.62*lightingPhase.x)+
      keyTone*(.031+.24*edgeLight)*flash*shaft;
  }
  void main(){
    #ifdef UB_PAN
    // Opaque, fully covered salt only. A fixed material lets the compiler
    // discard unrelated surface recipes and enables early depth rejection.
    const float mat=31.;
    #else
    #ifndef UB_GROUND
    if(uncovered())discard;
    #endif
    #ifndef UB_QUALITY
    if(shadow>.5){gl_FragColor=vec4(.024,.043,.045,opacity*clamp(C.r,0.,1.));return;}
    #endif
    float mat=mod(floor(materialInfo.x+.5),32.);
    #endif
    // The upload classifies whole meshes or a checked prefix of the trail.
    // Narrow the same recipes at compile time. No alternative paint, light
    // or alpha thresholds are needed for the specialised passes.
    #if defined(UB_GROUND)
      const bool general=false,scenery=false,land=true;
    #elif defined(UB_SCENERY)
      const bool general=false,scenery=true,land=false;
    #else
      const bool general=true,scenery=true,land=true;
    #endif
    #ifdef UB_EARTH
      const bool woody=false;
    #else
      const bool woody=true;
    #endif
    bool ecologic=land&&mat>12.5&&mat<24.5;
    bool timber=mat>16.5&&mat<20.5;
    bool passage=general&&mat>24.5&&mat<25.5;
    vec3 n=normalize(N);
    #ifdef SMALL_FRAGMENT
      vec3 v=normalize(toEye);
    #else
      vec3 v=normalize(eye-wp);
    #endif
    bool underside=dot(n,v)<0.;
    // Smoothed terrain normals must keep their orientation across a silhouette.
    // Inverting per fragment here used to cut dark wedges into distant ridges.
    bool ground=(mat>1.5&&mat<2.5)||(mat>3.5&&mat<5.5)||
      (mat>12.5&&mat<20.5)||mat>29.5||(mat<.5&&materialInfo.x>31.5);
    if(underside&&!ground)n=-n;
    float coverage=1.;
    if(general&&mat>11.5&&mat<12.5){gl_FragColor=waterShade(n,v);return;}
    if(general&&mat>25.5&&mat<26.5){gl_FragColor=vec4(hollowLight(n,v),opacity);return;}
    vec3 base=max(C,vec3(.008));
    float spec=0.,skyReflect=0.,surfaceFilm=0.;
    float brine=0.,forestFloor=0.;
    #ifdef UB_QUALITY
      // The four rock projections are mutually exclusive. Carry only the
      // paint arguments between branches and share a single texture scan.
      vec4 rock=vec4(0.,0.,0.,-1.);
      float rockWeight=0.;
    #endif
    vec2 plane=abs(n.x)>abs(n.z)?wp.zy:wp.xy;
    vec2 canopyPoint=wp.xz-sun.xz*wp.y/max(.25,sun.y);
    vec2 shadeUV=canopyPoint*.045;
    #ifdef UB_QUALITY
      if(ecology.w>.5)shadeUV=(wp.xz+sun.xz*13.8/max(.25,sun.y))*.045;
    #endif
    #ifdef UB_PAN
    float lightPool=.58,canopyCast=.84;
    #else
    float canopy=noise(shadeUV*3.7)*.55+noise(shadeUV*7.9)*.45;
    float canopyCast=texture2D(canopyMap,shadeUV).r;
    float lightPool=mix(smoothstep(.31,.67,canopy)*(.63+.37*canopyCast),.54,desertLight);
    canopyCast=mix(canopyCast,.70,desertLight);
    #ifdef UB_QUALITY
    if(ecology.w>.5){
      // Open mineral ridges should not receive a ghost of the forest texture.
      lightPool=mix(.58,lightPool,climateA.z);
      canopyCast=mix(.84,canopyCast,climateA.z);
    }
    #endif
    #endif
    if(woody&&mat<.5){
      base*=(.80+.35*noise(plane*4.+wp.z*.13))*(1.-.17*groundWet*max(0.,n.y));
      spec=groundWet*.16*max(0.,n.y);
    }else if(woody&&(mat<1.5 || (mat>8.5 && mat<9.5))){
      bool paper=mat==1.&&materialInfo.x>31.5&&materialInfo.y>.21&&materialInfo.y<.24;
      vec2 logUV=paper&&materialInfo.y>.23?tc*vec2(1.47,5.1):tc;
      vec2 uvB=paper?vec2(logUV.x*2.,logUV.y*.31):materialInfo.x>31.5?tc:vec2(plane.x*.32,plane.y*.15);
      vec3 scan=texture2D(bark,uvB).rgb;
      float fissure=dot(scan,vec3(.30,.53,.17));
      base*=mix(.47,1.48,clamp(fissure*2.28,0.,1.));
      #ifdef UB_QUALITY
        if(ecology.w>.5&&mat<1.5){
          float forest=regionWeight(0.)+.65*regionWeight(4.)+.36*regionWeight(1.);
          vec2 grainPlane=vec2(dot(wp.xz,vec2(.884,.661)),wp.y);
          float warp=noise(grainPlane*vec2(.7,.19));
          float rift=noise(vec2(7.7*grainPlane.x+1.63*warp,.39*grainPlane.y));
          float plates=smoothstep(.19,.62,rift+.33*(fissure-.31));
          float limb=materialInfo.y>.28?1.:0.;
          float fines=noise(vec2(24.*grainPlane.x+1.23*warp,.93*grainPlane.y));
          // Napped bark on the bough follows the local growth direction, so a
          // curved log never reads as a vertical barcode across the trail.
          float coarse=mix(plates,fissure*1.6,limb);
          base*=mix(vec3(1.),vec3(1.39,1.04,.76)*(.69+.40*coarse+.09*warp+.18*(fines-.5)),forest);
          if(paper){
            // Short, broken lenticels run across the growth axis. Two
            // irregular scales break them up without a visible dot grid.
            vec2 skin=vec2(logUV.x*2.7,logUV.y);
            float split=noise(uvB*vec2(2.,2.8));
            float flake=noise(vec2(1.7*skin.x,skin.y*12.+.31*split));
            float grain=noise(vec2(12.*skin.x,skin.y*76.));
            vec2 tears=vec2(skin.x*1.35,skin.y*14.1+.61*split+.23*flake);
            float fine=noise(tears*vec2(2.27,1.73)+.14*grain);
            float fade=1.-smoothstep(.59,2.4,length(fwidth(tears)));
            float scar=smoothstep(.636,.805,.63*noise(tears)+.26*fine+.11*flake)*fade;
            float peel=smoothstep(.53,.82,split+.26*(flake-.5));
            base=C*vec3(1.06,1.09,1.15)*(.79+.12*split+.19*flake+.13*(grain-.5));
            base=mix(base,vec3(.44,.301,.175),.19*peel);
            base=mix(base,vec3(.21,.148,.106)*(.62+.52*flake),.87*scar);
            base*=1.-.27*smoothstep(.71,.91,fissure+.27*split);
          }else if(materialInfo.y>.25&&materialInfo.y<.27){
            base=C;
          }else if(regionWeight(2.)>.05&&C.r>.59){
            float fleck=smoothstep(.65,.83,noise(grainPlane*vec2(2.4,26.)+warp));
            base=mix(base,C*(.80+.19*warp-.49*fleck),regionWeight(2.));
          }
        }
      #endif
      if(mat>8.5)base*=.74;
    }else if(land&&woody&&mat<2.5){
      vec2 uvW=materialInfo.x>31.5?tc:wp.xz*vec2(.1,.095);
      vec3 grain=texture2D(wood,uvW).rgb;
      base=grain*(.14+.86*C);
      float grooves=clamp(dot(grain,vec3(.30,.54,.16))*1.55,0.,1.);
      // Wet fibres scatter the reflected canopy. Reserve bright, unbroken
      // reflections for open water so pale bands don't sweep over the tread.
      base*=mix(vec3(1.),vec3(.72,.79,.80),groundWet);surfaceFilm=groundWet*(.15+.28*grooves);
      spec=.065+groundWet*.49;skyReflect=.012;
      // Worn heartwood with long fibres, resin-dark hairlines and polished high spots.
      if(materialInfo.y>.28){
        float ripple=noise(uvW*vec2(4.3,1.48));
        float fibre=noise(uvW*vec2(87.,3.8)+vec2(2.*ripple,0.));
        surfaceFilm*=.48+.38*ripple+.28*fibre;
        float luma=dot(grain,vec3(.27,.58,.15));
        float ring=sin(uvW.x*120.+2.14*ripple+uvW.y*1.1+fibre*.51);
        float fissure=1.-smoothstep(.0,.072,abs(ring+.68));
        float textureFade=1.-smoothstep(3.,21.,depth);
        vec3 amber=mix(vec3(.32,.058,.024),vec3(1.17,.54,.27),smoothstep(.03,.81,luma));
        amber*=.91+.18*ripple+textureFade*(.29*(fibre-.5)-.14*fissure+.058*ring);
        base=amber*(.59+.47*C)*(1.-groundWet*.18);
        spec=.36+groundWet*.31;skyReflect=.042;
        // Worn joints stay visible on the centre of the fallen log.
        float across=uvW.x*5.73+.017*(ripple-.5)+.52;
        float plank=floor(across);
        float stave=abs(fract(across+.5)-.5);
        float line=uvW.y-.124*uvW.x+.39*sin(plank*11.16)+.009*(fibre-.5);
        float cut=abs(fract(line)-.5);
        float distanceMask=1.-smoothstep(4.,25.,depth);
        float wear=(1.-smoothstep(.002,.021,stave))*.34+
          (1.-smoothstep(.001,.008,cut))*.48;
        float grainTint=.96+.055*sin(plank*5.2+.63*ripple);
        base*=grainTint*(1.-wear*distanceMask);
      }
      float worn=materialInfo.y;
      float rim=clamp(worn>.28?(worn-.33)/.48:worn/.24,0.,1.);
      if(rim>.0){
        // Needles gather in streaks along the grain. Patches of damp moss
        // interrupt the wood at the margin and merge into the bank scan.
        vec3 litter=texture2D(floorMap,wp.xz*.23).rgb;
        float bed=noise(wp.xz*vec2(.81,.53))-.5;
        float scatter=1.57*bed+1.19*(litter.g-.26)+.57*(grooves-.54);
        forestFloor=smoothstep(.025,.975,rim+rim*(1.-rim)*scatter);
        float fringe=4.*forestFloor*(1.-forestFloor);
        float moss=smoothstep(.03,.34,litter.g-litter.r+.22*bed+.11*(1.-grooves));
        vec3 humus=litter*(.19+.81*C)*(1.-.18*groundWet);
        base=mix(base,humus,forestFloor);
        base=mix(base,humus*vec3(1.13,1.64,.72)+vec3(.034,.064,.012),fringe*(.17+.77*moss));
        spec*=1.-forestFloor;skyReflect*=1.-forestFloor;surfaceFilm*=1.-forestFloor;
      }
    }else if(scenery&&mat<3.5){
      base*=.70+.38*noise(wp.xz*2.0+wp.y*.74);
      if(materialInfo.y>.14&&materialInfo.y<.23){
        vec2 stubble=vec2(dot(wp.xz,vec2(.73,.65)),wp.y+.37*wp.z);
        float mound=noise(stubble*3.1+wp.xz*1.82);
        float hair=noise(stubble*22.4+wp.zx*16.1);
        base=mix(base*vec3(.52,.66,.48),vec3(.58,.68,.144),smoothstep(.19,.94,mound+.23*(hair-.5))*.78);
        base*=.78+hair*.39+.22*n.y;
      }
    }else if(land&&woody&&mat<4.5){
      base=texture2D(floorMap,wp.xz*.23).rgb*(.19+.81*C);base*=1.-.18*groundWet;
    }else if(land&&mat<5.5){
      #ifdef UB_QUALITY
        if(ecology.w>.5){
          base=movingWater(base,n);spec=.29;
        }else
      #endif
      {
        vec2 p=wp.xz;
        float waves=sin(p.x*3.1+p.y*1.3+time*2.4)+.47*sin(p.y*8.-time*3.6+p.x*.6);
        float streak=pow(max(0.,cos(p.y*7.2+p.x*2.3+waves*1.7-time*3.)),9.);
        n=normalize(n+vec3(.058*cos(p.x*4.+time*2.4),0.,.105*cos(p.y*6.-time*2.1)));
        vec3 bed=texture2D(floorMap,p*.33).rgb*vec3(.76,.83,.72);
        base=mix(base,bed,.43)+streak*vec3(.018,.022,.021);
        spec=.23;skyReflect=.029;surfaceFilm=.93;
      }
    }else if(general&&mat<6.5){
      float grain=surfaceScan(0.,vec2(lp.x*.87+lp.z*.41,lp.y*1.14-lp.z*.21)).r;
      base*=.83+.24*grain;spec=mix(.40,.71,rain);skyReflect=.075;
      if(tc.x>1.5){spec*=1.43;skyReflect=.18;}
      else if(tc.x>.5){spec*=.21;skyReflect=.017;}
      #ifdef UB_QUALITY
        if(trailInk.w>.005){
          vec2 patchUV=vec2(lp.x-.69*lp.z,lp.y+.41*lp.z);
          float freckles=texture2D(floorMap,patchUV*1.47).r;
          float mud=trailInk.w*(.14+.74*smoothstep(.43,.69,freckles+.12*(grain-.5)));
          base=mix(base,trailInk.rgb*(.64+.44*grain),mud);
        }
        skyReflect+=.093*beading;
      #endif
    }else if(scenery&&mat<7.5){
      base*=.9+.20*noise(plane*27.);spec=.12+rain*.15;
      if(materialInfo.y>.08&&materialInfo.y<.32)spec+=.42;
    #ifndef UB_NO_DESERT
    }else if(mat>30.5){
      #ifdef UB_PAN
      float g=materialInfo.y;const float kind=2.;
      const bool regionalSoil=true;
      #else
      float g=materialInfo.y, kind=clamp(floor(g*6.25+.001),0.,2.);
      #ifdef UB_QUALITY
      bool regionalSoil=ecology.w>.5;
      #endif
      #endif
      float intensity=clamp((g-.16*kind)/.144,0.,1.);
      #ifdef UB_QUALITY
      if(regionalSoil){
        base=playaSand(base,n,kind,intensity,brine,rock);
        rockWeight=smoothstep(.26,.76,intensity);
        spec=.035+brine*.63+groundWet*.084;
      }else
      #endif
      if(intensity>.27){
        vec2 uv=wp.xz*vec2(.43,.58)+.054*sin(wp.zx*.26);
        vec3 scan=surfaceScan(kind>1.5?4.:3.,uv);
        float micro=dot(scan,vec3(.30,.54,.16));
        float wash=noise(wp.xz*.19+vec2(.34,2.4));
        vec3 sand=mix(vec3(.57,.389,.205),vec3(.781,.579,.341),wash);
        vec3 clay=mix(vec3(.494,.269,.183),vec3(.696,.440,.277),wash);
        vec3 salt=mix(vec3(.653,.602,.511),vec3(.841,.796,.707),wash);
        vec3 chosen=kind<.5?sand:kind<1.5?clay:salt;
        #ifdef UB_QUALITY
          if(kind>1.5)chosen=mix(vec3(.661,.659,.638),vec3(.87,.86,.814),wash);
        #endif
        float grain=kind>1.5?.92+.16*micro:.84+.30*micro;
        base=mix(base*.63,chosen*grain*(.77+.22*C),.43+.56*intensity);
        float detail=(1.-smoothstep(12.,43.,depth))*intensity;
        if(kind<.5&&detail>.001){
          float drift=dot(wp.xz,vec2(.84,.54))+.14*sin(wp.z*.97)+.46*wash;
          float phase=drift*16.+1.9*sin(drift*1.29+wash);
          float ridges=sin(phase)+.27*sin(2.*phase+.28);
          float amount=detail*smoothstep(.22,.71,wash)*smoothstep(.48,.92,n.y);
          n=normalize(n+vec3(.11,0.,.07)*ridges*amount);
          base*=1.+.069*cos(phase)*amount;
        }else if(kind>.5&&kind<1.5){
          float band=(wp.y+wash*.38+wp.x*.051)*4.7;
          float strata=(.5+.5*sin(band+.48*sin(2.4*band)))*(.3+.7*(1.-abs(n.y)));
          base*=mix(vec3(1.05,.99,.94),vec3(.90,.77,.71),strata*intensity);
        }else if(kind>1.5&&detail>.001){
          float pock=noise(wp.xz*4.3);
          float crack=saltSeam(wp.xz*.84+vec2(.19,.28)*wash+vec2(.05,-.03)*pock);
          float soft=smoothstep(5.,20.,depth);
          float lip=1.-smoothstep(.014,.104+.052*soft,crack);
          float cut=1.-smoothstep(.003,.031+.053*soft,crack);
          base+=detail*(1.-.81*soft)*(.62+.52*pock)*
            (lip*vec3(.089,.092,.103)-cut*vec3(.144,.153,.168));
        }
        base*=1.-groundWet*(kind>1.5?.18:.12);
        spec=(kind>1.5?.019:.014)+groundWet*.084;
      }
    #endif
    }else if(general&&mat>29.5){
      base*=.88+.23*noise(wp.xz*.091+wp.y*.014);
      #ifdef UB_QUALITY
        if(ecology.w>.5){
          float mountain=regionWeight(3.)+regionWeight(6.)+regionWeight(7.)+regionWeight(12.);
          float lichen=fieldNoise(wp.xz*.036+wp.y*.029);
          float seams=fieldNoise(vec2(wp.x+wp.z,wp.y*2.9)*.082);
          float ridge=smoothstep(.19,.62,1.-n.y+.32*lichen);
          float horizon=1.-smoothstep(127.,287.,depth);
          base*=1.+(.53*(lichen-.5)+.37*mountain*(seams-.5))*horizon;
          base=mix(base,realmBed*(.82+.31*seams),mountain*ridge*horizon*.48);
          if(tc.y< -1000.&&tc.y> -1128.){
            float edge=regionWeight(0.)*(1.-smoothstep(59.,127.,-1000.-tc.y));
            base=mix(base,texture2D(floorMap,wp.xz*.23).rgb*vec3(.69,.71,.52),edge);
          }
        }
      #endif
    }else if(passage){
      vec3 scan=surfaceScan(5.,tc);
      base=scan*(.42+.59*C)*(1.-groundWet*.16);
      spec=.023+groundWet*.092;
    #ifndef UB_NO_ECOLOGY
    }else if(ecologic){
      float frame=mod(mat-13.,4.)+1.;
      // Blend samples, never coordinates. Interpolating two unrelated
      // projections stretched the scan over near-vertical banks and made
      // a crease each time a rock turned across a dominant axis.
      vec2 jitter=.054*sin(wp.zx*.284+vec2(.4,1.3));
      vec3 scan=surfaceScan(frame,wp.xz*vec2(.61,.55)+jitter);
      if(abs(n.y)<.94){
        vec3 wallX=surfaceScan(frame,wp.zy*vec2(.51,.43)+jitter);
        vec3 wallZ=surfaceScan(frame,wp.xy*vec2(.51,.43)+jitter);
        vec3 wall=mix(wallX,wallZ,smoothstep(-.43,.43,abs(n.z)-abs(n.x)));
        scan=mix(wall,scan,smoothstep(.32,.94,abs(n.y)));
      }
      bool snow=frame>1.5&&frame<2.5;
      float amount=clamp(materialInfo.y/.48,0.,1.);
      // Stable, seed-shaped drifts / substrate islands also break up the repeating fine scan.
      float n0=noise(wp.xz*.78+vec2(.71,.61)),n1=noise(wp.xz*2.9);
      amount=smoothstep(.04,.94,amount+(n0-.47)*.34*(1.-abs(amount*2.-1.)));
      vec3 old=texture2D(floorMap,wp.xz*.23).rgb*(.19+.81*C);
      amount=mix(amount,1.,1.-smoothstep(.27,.76,abs(n.y)));
      float openSky=mix(1.0,1.05,float(snow));
      vec3 skin=scan*(.69+.43*C)*(.87+(.16*n0+.15*n1))*openSky;
      base=mix(old,skin,amount)*(1.-groundWet*(snow?.075:.18));
      #ifdef UB_QUALITY
        if(general&&(mat==23.||mat==24.)){
          // Exposed bedrock has a vertical face. Route maps project onto
          // xz and would pull every pebble into a vertical streak here.
          float slate=regionWeight(3.)+regionWeight(9.)+regionWeight(12.);
          float rust=regionWeight(6.)+regionWeight(15.);
          rock=vec4(mix(C,skin,.18*(1.-smoothstep(27.,71.,depth))),rust);
          rockWeight=clamp(slate+rust,0.,1.);
        }else{
          base=routeSkin(base,skin,wp.xz,n,timber,amount,brine);
          if(tc.y< -1000.&&mat<16.5){
            float d=-1000.-tc.y;
            base=mix(base,C*(.88+.23*noise(wp.xz*.091+wp.y*.014)),smoothstep(65.,128.,d));
          }
          float angle=1.-smoothstep(.44,.91,n.y);
          float stone=regionWeight(3.)+regionWeight(6.)+regionWeight(9.)+regionWeight(12.);
          if(angle*stone>.03&&(tc.y>=-1098.||tc.x<=0.)){
            rock=vec4(base,regionWeight(6.)+.24*regionWeight(9.));
            rockWeight=stone*angle;
          }
        }
      #endif
      #ifndef UB_QUALITY
      if((timber||mat<16.5)&&marine.x>.001){
        float silt=noise(wp.xz*.83)+.39*noise(wp.xz*3.);
        float sand=sin(wp.x*6.28+wp.z*12.1+3.7*silt);
        float ridge=sand*(1.-smoothstep(8.,25.,depth));
        base=mix(base,vec3(.44,.49,.40)*(.81+.24*silt+.085*ridge)+.16*scan,marine.x*.83);
        n=normalize(n+vec3(.034,0.,.068)*ridge*marine.x);
      }
      #endif
      spec=(snow?.026:.038)+groundWet*(snow?.10:.21);skyReflect=groundWet*.019;
    #endif
    #ifndef UB_NO_REEF
    }else if(mat>26.5&&mat<29.5){
      // Purpose-built materials for the reef. Pocked skeleton and blade ribs
      // use the actual triangles, rather than a texture billboard.
      float veins=.45+.55*noise(plane*7.7+wp.y*.29);
      if(mat<27.5){
        float edge=pow(clamp(abs(tc.x-.5)*2.,0.,1.),1.8);
        float rib=1.-smoothstep(.0,.13,abs(tc.x-.5));
        base*=.80+veins*.24+.21*rib-.19*edge;
        spec=.12+.055*veins;
      }else if(mat<28.5){
        base*=.71+.37*veins;spec=.023;
      }else{
        spec=.26;skyReflect=.031;
        if(tc.y<-.9){
          vec2 uv=vec2(tc.x,tc.y+2.2);
          float r=length(uv);
          // Fade to the matching flank pigment at the corners. The eye
          // stays opaque in the main, depth and shadow passes.
          float rim=smoothstep(.35,.47,r)*(1.-smoothstep(.55,.65,r));
          base=mix(mix(vec3(.016,.039,.049),vec3(.85,.65,.26),rim),C,smoothstep(.57,.72,r));
          base+=vec3(.88,.96,1.)*(1.-smoothstep(.07,.17,length(uv-vec2(-.18,.21))));
        }else{
          float s=materialInfo.y/.48;
          float bar=sin(s*42.+tc.x*3.1+n.y*1.7);
          float band=smoothstep(.26,.32,s)*(1.-smoothstep(.66,.79,s));
          float mask=smoothstep(.16,.42,abs(n.y));
          base*=1.-.33*band*smoothstep(.25,.91,bar)*(.58+.42*mask);
          base+=vec3(.14,.28,.29)*(1.-mask)*band*(.71+.29*bar);
        }
      }
    #endif
    }else if(scenery&&mat>9.5){
      vec4 leaf=mat>10.5?texture2D(fallenLeaves,tc):texture2D(foliage,tc);
      #ifdef LEAF_COVERAGE
        coverage=smoothstep(.135,.62,leaf.a);
        if(coverage<.01)discard;
      #else
        if(leaf.a<.36)discard;
      #endif
      base=leaf.rgb*(.25+.75*C);
      #ifdef UB_QUALITY
        if(ecology.w>.5&&mat<10.5&&materialInfo.y<.08){
          float woodlands=regionWeight(0.)+.83*regionWeight(1.)+.46*regionWeight(2.)+.54*regionWeight(8.);
          float tips=smoothstep(.15,.55,leaf.g);
          base*=vec3(1.)+woodlands*(vec3(.12,.12,-.12)+tips*vec3(.27,.18,.01));
        }
      #endif
      #ifdef UB_QUALITY
        if(climateB.w>.01&&mat<10.5){
          float snowLine=fieldNoise(wp.xz*.72+wp.y*.75);
          float drift=fieldNoise(wp.xz*2.35+wp.y*1.73);
          float tuft=smoothstep(.55,.78,.56*snowLine+.31*drift+.24*abs(n.y)+.16*leaf.g);
          vec3 load=vec3(.667,.747,.796)*(.77+.49*leaf.g+.14*drift);
          base=mix(base,load,tuft*climateB.w*.91);
        }
      #endif
      if(mat>10.5 && underside)base=mix(base,vec3(dot(base,vec3(.30,.54,.16))),.16)*.69;
    }
    #ifdef UB_QUALITY
    #ifndef UB_NO_ROCK
    if(ecology.w>.5&&(mat==0.||mat==7.||mat==28.)&&materialInfo.y<.08){
      float dunes=regionWeight(14.)*step(.018,materialInfo.y);
      float sediment=regionWeight(15.)+regionWeight(6.)+.37*regionWeight(9.)+.8*dunes;
      float formation=sediment+regionWeight(3.)+regionWeight(12.)+.86*regionWeight(1.)+
        .63*regionWeight(9.)+.67*marine.x;
      if(formation>.03){
        rock=vec4(base,sediment);
        rockWeight=clamp(formation,0.,1.);
      }
    }
    if(rock.a>=0.){
      vec3 mineral=outcrop(rock.rgb,n,rock.a);
      if(mat==31.){
        mineral=mix(max(C,vec3(.008)),mineral*(1.-.14*groundWet),rockWeight);
        rockWeight=1.-smoothstep(.26,.85,n.y);
      }else if(mat==23.||mat==24.)mineral*=1.-groundWet*.18;
      base=mix(base,mineral,rockWeight);
    }
    #endif
    // Select ridge projections from the continuous geometry normal.
    // Fine rock normals are already derivatives of a height field and
    // must not steer a second UV projection across the distant slope.
    bool outerBank=land&&tc.y< -1050.&&tc.x>0.&&(mat>29.5||(mat>=13.&&mat<=16.));
    if(outerBank){
      float distanceToLine=-1000.-tc.y;
      n=normalize(mix(n,normalize(N),smoothstep(51.,89.,distanceToLine)));
      base=hillside(base,n,distanceToLine,tc.x);
    }
    if(woody)base=habitatPatina(base,n,mat,materialInfo.y);
    bool ceramic=general&&mat>5.5&&mat<6.5;
    bool leafSurface=scenery&&((mat>2.5&&mat<3.5)||(mat>9.5&&mat<11.5)||(mat>26.5&&mat<27.5));
    bool barkSurface=(mat>.5&&mat<1.5)||(mat>8.5&&mat<9.5);
    bool stoneSurface=mat<.5||(mat>6.5&&mat<7.5)||(mat>27.5&&mat<28.5);
    float relief=barkSurface?.026:stoneSurface?.014:mat>30.5?.024:
      (ecologic||passage||(mat>1.5&&mat<2.5)||(mat>3.5&&mat<4.5))?.025:0.;
    vec3 surfaceN=scannedNormal(n,relief*dot(base,vec3(.30,.54,.16)));
    float shadowSample=sunVisibility()*cloudPass(wp);
    n=surfaceN;
    #ifdef UB_PAN
    float broad=1.;
    #else
    float broad=castVisibility(canopyPoint,false);
    #endif
    float directLight=shadowSample;
    if(ceramic)directLight*=smoothstep(.0,.116,dot(n,sun));
    float rough=ceramic?(tc.x>1.5?.163:tc.x>.5?.655:.211):leafSurface?.66:barkSurface?.83:stoneSurface?.73:
      mat>4.5&&mat<5.5?.255:mat>30.5?.89:.78;
    if(ecology.w>.5){
      if(mat==7.&&materialInfo.y>.08&&materialInfo.y<.32)rough=.27;
      if(ecologic)rough-=realmLight.x*.21;
      if(mat==31.&&materialInfo.y>.319)rough=mix(.73,.18,brine);
      if(ecologic)rough=mix(rough,.23,brine);
    }
    if(mat==2.&&materialInfo.y>.28)rough=mix(.37,rough,forestFloor);
    rough=mix(rough,max(.22,rough-.46),groundWet);
    float sheen=ceramic?(tc.x>1.5?1.34:tc.x>.5?.29:1.12):leafSurface?.17:clamp(.19+spec*1.04,.18,.96);
    if(ceramic){
      rough=mix(min(1.,rough+.19*trailInk.w),.133,beading);
      sheen+=beading*.37;
    }
    vec3 lit=daylight(base,n,v,mat,directLight,lightPool,broad,rough,sheen,leafSurface,ceramic,forestFloor);
    lit=currentLight(lit,n,v,mat,materialInfo.y,directLight);
    if(brine>.001){
      vec3 R=reflect(-v,normalize(mix(n,vec3(0.,1.,0.),.72)));
      float gleam=pow(max(0.,dot(R,sun)),192.);
      float cover=texture2D(reflectionSky,R.xz*(.327/(.375+max(.0,R.y)))*cloudDeck.z+cloudDeck.xy).r-cloudDeck.w;
      vec3 over=mix(poolHorizon,poolZenith,smoothstep(.03,.81,R.y));
      over=mix(over,poolHorizon,smoothstep(.41,.78,cover)*.67);
      #if defined(UB_HOME) && UB_HOME == 16
        // Reflect the same rim as the sky in the brine. A wet salt film
        // only needs this direction lookup, not a reflected scene pass.
        if(salar.z>.99&&mat==31.){
          vec3 beam=reflect(-v,normalize(vec3(.026*n.x,1.,salar.x+.026*n.z)));
          float plane=max(length(beam.xz),.001);
          vec2 dir=beam.xz/plane;
          float level=beam.y/plane+salar.x*dir.y;
          float row=1.-(level+.037)/(salar.y+.037);
          if(row>.0&&row<1.){
            vec4 r=watershed(ridgeAzimuth(dir,eye.xz,1.),row,0.);
            vec3 tint=mix(vec3(.18,.22,.35),vec3(1.04,.98,1.),salar.w);
            vec3 slopes=salarSlope(r.rgb)*tint;
            vec2 st=spurView(dir,eye.xz,level,salar.y);
            if(st.y>.0&&st.y<1.){
              vec4 spur=watershed(fract(st.x+.36),st.y,0.);
              float w=1.-smoothstep(.89,1.,st.y);
              slopes+=(salarSlope(spur.rgb)*tint*.89-slopes*spur.a)*w;
              r.a+=spur.a*w*(1.-r.a);
            }
            over+=.69*(slopes-over*r.a)*(1.-rain*.79);
          }
          over*=vec3(.85,.962,1.08);
        }
      #endif
      lit=mix(lit,over,brine*(.23+.61*fifth(1.-clamp(dot(v,n),0.,1.))));
      lit+=.58*gleam*brine*keyTone*lightingPhase.x*directLight;
    }
    float fres=pow(1.-clamp(dot(n,v),0.,1.),3.);
    #else
    float light=dot(n,sun);
    float diffuse=max(0.,light);
    if((mat>2.5 && mat<3.5)||(mat>9.5&&mat<11.5))diffuse=max(diffuse,.44*max(-light,0.));
    if(mat>9.5 && mat<10.5)diffuse=.35+.44*diffuse;
    float hemi=.27+.37*(n.y*.5+.5);
    float visible=castVisibility(shadeUV/.045,(mat>1.5&&mat<2.5)||(mat>3.5&&mat<6.5)||mat>10.5);
    float dapple=smoothstep(.15,.83,canopyCast);
    float direct=(.12+.70*lightPool)*(.76+.24*dapple)*(1.-rain*.68)*(1.-inside*.55)*(.74+.62*opening)*mix(.33,1.,visible);
    if(mat>5.5&&mat<6.5)direct*=.77;
    vec3 lit=base*(hemi*vec3(.76,.91,.89)*ambientTone+
      diffuse*direct*lightingPhase.x*keyTone*mix(vec3(.96,1.01,.99),vec3(1.15,1.08,.88),opening));
    if((mat>1.5&&mat<2.5)||timber||passage){
      float track=timber?1.-tc.x:1.-forestFloor;
      lit+=base*lightingPhase.y*.125*vec3(.83,.94,1.09)*track;
    }
    if(mat>5.5&&mat<6.5)lit+=base*lightingPhase.y*.205*vec3(1.08,.96,.80);
    lit*=mix(vec3(.94,1.0,1.055),vec3(1.),mix(visible,1.,rain*.70));
    if(mat<5.||ecologic||passage)lit*=mix(mix(vec3(.73,.85,.85),vec3(1.0,1.02,.92),mix(mix(.56,canopyCast,.46),.72,rain*.78)),vec3(.984,1.,.945),desertLight);
    // Broad skylight and a sharper glint keep the glazed sphere legible under the canopy.
    float fres=pow(1.-clamp(dot(n,v),0.,1.),3.);
    vec3 H=normalize(sun+v);
    lit+=skyReflect*(.23+fres)*vec3(.61,.74,.72)*ambientTone;
    lit+=spec*(.5+.5*lightPool)*pow(max(dot(n,H),0.),mat>5.5&&mat<6.5?(tc.x>1.5?82.:tc.x>.5?12.:61.):32.)*
      mix(vec3(1.,.92,.74),vec3(.59,.77,1.),lightingPhase.y)*(.26+.74*lightingPhase.x);
    #endif
    if(surfaceFilm>.001){
      // A broken reflection of the overhead canopy and sky, sampled along the viewing ray.
      vec3 R=reflect(-v,n);
      vec2 reflected=shadeUV+R.xz*(.09+.18*max(R.y,0.));
      float opening=texture2D(canopyMap,reflected).g;
      if(mat<2.5)opening=.21+.57*opening;
      float sky=smoothstep(.45,1.0,opening);
      vec3 shade=mix(vec3(.075,.118,.10),vec3(.16,.24,.28),rain);
      vec3 env=mix(vec3(.062,.101,.078),shade+vec3(.35,.38,.35),sky);
      if(mat>4.5)env=mix(env,vec3(.63,.61,.47),pow(max(dot(R,sun),0.),7.)*(1.-rain)*sky*.68);
      float film=(mat<2.5?.24:.13)+fres*.79;
      env*=mix(vec3(1.),vec3(.42,.56,.77),lightingPhase.y);
      lit=mix(lit,env,surfaceFilm*film*(.52+.48*opening));
    }
    #ifndef UB_QUALITY
      if(mat==7.&&materialInfo.y>.47&&materialInfo.y<.74)lit+=C*(.14+.62*lightingPhase.y);
    #endif
    if(mat>7.5 && mat<8.5)lit=base*(1.14+.24*lightPool)*mix(vec3(1.),vec3(.71,.81,1.),lightingPhase.y);
    // Let distant relief pick up a little sky light. Leave the riding area
    // and the independent underwater scattering pass untouched.
    float air=smoothstep(42.,259.,depth)*(.27+.14*rain)*(1.-marine.x);
    #ifdef UB_QUALITY
      float hazeRate=.0056+climateB.x*(.0017+.005*climateB.z*climateB.y);
      air=(1.-exp(-hazeRate*max(0.,depth-14.)))*(.69+.19*rain)*(1.-marine.x)*(1.-.86*inside);
      // Thin the fair-weather veil over the folds while preserving the
      // stronger aerial perspective of rain and the underwater light path.
      if(outerBank)air*=1.-.29*(1.-rain)*smoothstep(55.,136.,-1000.-tc.y)*min(tc.x,1.);
      if(mat!=8.)lit=scatterAir(lit,v,broad);
    #endif
    lit=mix(lit,poolHorizon*(.86-.22*rain),air);
    #ifndef UB_NO_REEF
    if(marine.x>.001){
      // Two displaced ridge fields model sunlight refracted across the same
      // surfaces the ball touches. No film grain or depth mask obscures them.
      // Local water column rather than absolute world altitude.
      vec2 p=wp.xz+marine.y*sun.xz/max(.25,sun.y);
      vec2 q=vec2(dot(p,vec2(.58,.91)),dot(p,vec2(-.82,.31)));
      q+=vec2(.43*sin(q.y*.91+time*.53),.53*sin(q.x*.74-time*.36));
      #ifdef UB_QUALITY
        q+=(vec2(fieldNoise(q*.51+time*.081),fieldNoise(q.yx*.63-time*.061))-.5)*.81;
      #endif
      float a=abs(sin(q.x*1.25+.53*sin(q.y*1.42+time*.72)));
      float b=abs(sin(q.y*1.34+.63*sin(q.x*1.23-time*.66)));
      float lightNet=(1.-smoothstep(.024,.23,min(a,b)))*.57+
        (1.-smoothstep(.024,.24,abs(a-b)))*.43;
      float sunDepth=1./(1.+marine.y*.026);
      sunDepth*=.19+.81*lightingPhase.x;
      float facing=.32+.68*abs(n.y);
      vec3 refractLight=vec3(.165,.291,.343)*lightNet*facing*sunDepth*marine.z*(.21+.62*max(base.r,max(base.g,base.b)));
      // Mild wavelength absorption limited to the underwater state. It
      // attenuates red reflection but never lowers a mesh's alpha or range.
      vec3 submerged=lit*vec3(.70,.963,1.11)+refractLight+vec3(.005,.022,.028)*facing;
      #ifdef UB_QUALITY
        float waterPath=max(0.,length(eye-wp)-4.);
        submerged=lit*vec3(.72,.982,1.08)+refractLight*mix(.29,1.32,shadowSample)*exp(-waterPath*.034)
          +vec3(.005,.021,.027)*facing;
      #endif
      if(mat>26.5&&mat<27.5)submerged+=base*(.19+.23*marine.z)*vec3(.91,.97,.64)*(.73+.24*fres);
      if(mat>27.5&&mat<28.5){
        float warm=smoothstep(.06,.45,base.r-base.g);
        submerged+=base*vec3(.73,.38,.18)*warm*(.34+.66*marine.z);
        if(materialInfo.y>.109&&materialInfo.y<.14)
          submerged+=base*vec3(.18,.14,.12)*(.47+.53*marine.z);
      }
      if(mat>28.5&&mat<29.5)submerged+=base*(.32+.25*fres);
      #ifdef UB_QUALITY
        float density=.83+marine.y*.018+.28*climateB.y;
        vec3 clarity=exp(-waterPath*vec3(.032,.012,.010)*density);
        float waterHorizon=smoothstep(-.34,.12,-v.y);
        vec3 deepWater=mix(vec3(.017,.097,.184),vec3(.034,.32,.475),waterHorizon)*(.40+.60*marine.z);
        deepWater=mix(deepWater,vec3(.013,.072,.126),lightingPhase.y*.77);
        submerged=mix(deepWater,submerged,clarity);
        // Distant reef slopes retain a cool rim through the scattering veil.
        submerged+=vec3(.009,.051,.056)*smoothstep(32.,108.,waterPath)*max(0.,dot(n,sun))*marine.z;
      #endif
      lit=mix(lit,submerged,marine.x);
    }
    #endif
    float transmission=(mat>7.5 && mat<8.5 && materialInfo.x>31.5)?clamp(tc.x,0.,1.):1.;
    gl_FragColor=vec4(lit,opacity*transmission*coverage);
  }`;
  const SKYV=`attribute vec2 corner;varying vec2 view;void main(){view=corner;gl_Position=vec4(corner,1.,1.);}`;
  const SKYF=`precision highp float;varying vec2 view;
  uniform vec3 right,up,forward,sun,moon,sunTint;
  uniform vec3 horizon,zenith,mist,cloudBase,cloudRim,marine,marineEye;
  uniform vec2 lens;uniform float rain,inside,time,opening,clouds,night,solar,lunar;
  uniform sampler2D cloudMap;
  void main(){
    vec3 ray=normalize(forward+view.x*right/lens.x+view.y*up/lens.y);
    float y=clamp((ray.y+.19)/1.19,0.,1.),h=pow(y,.64),d=length(ray-sun);
    float storm=rain*(1.-.78*night);
    vec3 sky=mix(horizon*(1.-.31*storm),zenith*(1.-.23*storm),h)*(1.-inside*.085);
    sky+=sunTint*.20*exp(-d*7.)*(1.-rain*.79)*(.44+.56*opening)*solar;
    float shade=0.,body=0.,wisp=0.;
    if(ray.y>-.19){
      vec2 sk=ray.xz*(.275/(y+.155))+vec2(time*.00088,-time*.00054);
      vec2 high=vec2(.73*sk.x+.68*sk.y,-.68*sk.x+.73*sk.y)*.65+vec2(.263,-.152);
      vec2 cloud=texture2D(cloudMap,sk).rg;
      float shore=smoothstep(-.19,.12,ray.y);
      float threshold=.625-.189*clouds+.092*opening-.065*rain;
      body=smoothstep(threshold-.035,threshold+.073,cloud.r)*(.90+.09*rain)*shore*(1.-inside*.26);
      shade=cloud.g;
      wisp=smoothstep(.57,.84,texture2D(cloudMap,high).b)*shore*(.17+.19*opening)*(1.-rain);
    }
    sky=mix(sky,mist,wisp);
    float m=length(ray-moon);
    vec3 under=cloudBase*(1.-.38*storm),rim=cloudRim*(1.-.28*storm);
    float lighting=clamp(.24+.54*shade+.29*solar*exp(-d*2.7)+.21*lunar*exp(-m*3.),0.,1.);
    sky=mix(sky,mix(under,rim,lighting),body);
    float window=(1.-body*.985)*(1.-rain*.94);
    float disc=1.-smoothstep(.0041,.0055,d);
    sky+=(disc*.91+exp(-d*83.)*.21)*window*sunTint*solar*smoothstep(-.01,.018,ray.y);
    if(lunar>.005&&ray.y>.035){
      float glow=(1.-body*.95)*(1.-min(rain*.92,.88))*lunar*smoothstep(.035,.14,ray.y);
      float moonBody=(1.-smoothstep(.0096,.0125,m))*(.21+.79*smoothstep(.004,.0085,length(ray-moon+vec3(.011,-.003,.002))));
      float crater=texture2D(cloudMap,(ray.xz-moon.xz)*62.+.5).r;
      sky+=vec3(.69,.80,1.)*glow*(.108*exp(-m*27.)+.72*moonBody*(.81+.22*crater));
      vec2 stars=ray.xz*(2.45/(.42+y))+vec2(.037,.433);
      float star=texture2D(cloudMap,stars).a;
      sky+=vec3(.54,.65,1.)*star*.56*glow*(1.-wisp*.57);
    }
    if(marine.x>.001){
      float ceiling=smoothstep(-.18,.39,ray.y);
      vec2 water=marineEye.xz*.147+ray.xz*(marine.y*.141/max(.055,ray.y+.105));
      float wave=sin(dot(water,vec2(2.4,1.86))+time*.73)
                  +.54*sin(dot(water,vec2(-2.39,3.8))+time*.93)
                  +.28*sin(dot(water,vec2(5.1,-.74))-time*.81);
      float skin=smoothstep(.04,1.40,wave);
      vec3 sea=mix(vec3(.030,.145,.219),vec3(.144,.478,.551),ceiling);
      sea+=skin*vec3(.12,.23,.22)*ceiling;
      float sunward=max(0.,dot(ray,normalize(vec3(sun.x,.62,sun.z))));
      float shaft=sin(14.1*ray.x-5.8*ray.y+ray.z*2.7+.51*sin(19.*ray.y+time*.5));
      float fan=smoothstep(-.21,.43,ray.y)*(1.-smoothstep(.68,.98,ray.y));
      float az=dot(ray.xz,vec2(.73,.51))+ray.y*.49;
      float narrow=sin(21.*az+.28*sin(ray.y*8.+time*.56)+marineEye.z*.0019);
      float halo=pow(sunward,9.)*smoothstep(.03,.41,ray.y);
      sea+=marine.z*(.33*vec3(.44,.67,.67)*halo+
        vec3(.097,.205,.226)*fan*smoothstep(.56,.99,narrow)*(.31+.69*sunward));
      sea+=vec3(.15,.322,.36)*marine.z*(.25+.75*sunward*sunward)*fan*(.38+.62*smoothstep(-.32,.89,shaft));
      sea*=.78+.22*marine.z;
      sky=mix(sky,sea,marine.x);
    }
    gl_FragColor=vec4(sky,1.);
  }`;
  function stages(g,vert,frag,version,atlasDerivatives=false,atlasGradients=false){
    const modern=version==='webgl2';
    if(modern){
      vert='#version 300 es\n'+vert.replace(/attribute /g,'in ').replace(/varying /g,'out ');
      frag='#version 300 es\n'+frag.replace(/varying /g,'in ').replace(/texture2D\(/g,'texture(')
        .replace(/precision (?:highp|mediump) float;/,'precision highp float; out vec4 pixel;').replace(/gl_FragColor/g,'pixel');
    }else if(!g.getShaderPrecisionFormat(g.FRAGMENT_SHADER,g.HIGH_FLOAT).precision){
      // A shared eye uniform cannot have two precision qualifiers at link.
      vert='#define SMALL_FRAGMENT\n'+vert;
      frag='#define SMALL_FRAGMENT\n'+frag.replace('highp float','mediump float');
    }
    if(!modern&&atlasDerivatives){
      const ext=atlasGradients?'#extension GL_EXT_shader_texture_lod : enable\n#define ATLAS_GRADIENTS\n':'';
      frag='#extension GL_OES_standard_derivatives : enable\n'+ext+'#define ATLAS_DERIVATIVES\n'+frag;
    }
    const compile=(type,source)=>{
      const shader=g.createShader(type);g.shaderSource(shader,source);g.compileShader(shader);
      if(!g.getShaderParameter(shader,g.COMPILE_STATUS)){const msg=g.getShaderInfoLog(shader);g.deleteShader(shader);throw Error('Spatial shader: '+msg)}
      return shader;
    };
    const a=compile(g.VERTEX_SHADER,vert),b=compile(g.FRAGMENT_SHADER,frag),p=g.createProgram();
    g.attachShader(p,a);g.attachShader(p,b);g.linkProgram(p);g.deleteShader(a);g.deleteShader(b);
    if(!g.getProgramParameter(p,g.LINK_STATUS)){const msg=g.getProgramInfoLog(p);g.deleteProgram(p);throw Error('Spatial program: '+msg)}
    const u={},at={};
    for(let i=0;i<g.getProgramParameter(p,g.ACTIVE_UNIFORMS);i++){const k=g.getActiveUniform(p,i).name;u[k]=g.getUniformLocation(p,k)}
    for(let i=0;i<g.getProgramParameter(p,g.ACTIVE_ATTRIBUTES);i++){const k=g.getActiveAttrib(p,i).name;at[k]=g.getAttribLocation(p,k)}
    return {p,u,at};
  }
  // A seamless two-dimensional noise lattice used once when baking the opposing canopy reflection.
  function wrappedNoise(x,y,cells,values){
    const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);
    const a=values[(ix%cells)+(iy%cells)*cells],b=values[((ix+1)%cells)+(iy%cells)*cells];
    const c=values[(ix%cells)+((iy+1)%cells)*cells],d=values[((ix+1)%cells)+((iy+1)%cells)*cells];
    return (a+(b-a)*u)*(1-v)+(c+(d-c)*u)*v;
  }
  function materialSources(images,mode){
    // WebGL2 can repeat and mipmap the original non-power-of-two images.
    // Keep power-of-two staging for the legacy and software samplers.
    const direct=mode==='webgl2';
    const keys=['weathered-heartwood.webp','forest-bark-source.webp','forest-floor.webp'],flat=['#817464','#725649','#635b41'];
    const sheets=keys.map((k,i)=>{
      if(direct&&images[k])return images[k];
      const canvas=document.createElement('canvas'),s=i===1?512:1024;
      canvas.width=canvas.height=s;const b=canvas.getContext('2d',{alpha:false});
      if(images[k])b.drawImage(images[k],0,0,s,s);else{b.fillStyle=flat[i];b.fillRect(0,0,s,s)}
      return canvas;
    });
    let seed=684967;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return(seed>>>0)/4294967296};
    const patina=document.createElement('canvas');patina.width=patina.height=256;
    const pg=patina.getContext('2d',{alpha:false}),px=pg.createImageData(256,256);
    for(let i=0;i<256*256;i++){
      const x=i%256,y=i>>>8,wave=8*Math.sin(.11*x+.078*y)+6*Math.cos(.091*x-.147*y);
      const n=clip(181+wave+random()*51-(random()<.014?65:0),0,255);
      px.data.set([n,n,n,255],i*4);
    }
    pg.putImageData(px,0,0);
    for(let i=0;i<74;i++){const x=random()*256,y=random()*256;pg.strokeStyle=i%4?'rgba(75,73,71,.34)':'rgba(242,243,235,.41)';
      pg.lineWidth=.4+random()*.35;pg.beginPath();pg.moveTo(x,y);pg.quadraticCurveTo(x+2+random()*4,y+1,x+5+random()*9,y+3+random()*5);pg.stroke();}
    sheets.push(patina);
    if(direct&&images['spatial-foliage.webp'])sheets.push(images['spatial-foliage.webp']);
    else{
      const leaves=document.createElement('canvas');leaves.width=leaves.height=1024;
      const l=leaves.getContext('2d');
      if(images['spatial-foliage.webp'])l.drawImage(images['spatial-foliage.webp'],0,0,1024,1024);
      else{l.fillStyle='#49633b';for(let i=0;i<300;i++){l.beginPath();l.ellipse(random()*1024,random()*1024,8+random()*17,3+random()*8,random()*6.28,0,6.29);l.fill();}}
      sheets.push(leaves);
    }
    // Filter sunlight through a tile of penumbral branches and needle clusters, in sun-space metres.
    const shade=document.createElement('canvas');shade.width=shade.height=512;
    const sh=shade.getContext('2d',{alpha:false});sh.fillStyle='white';sh.fillRect(0,0,512,512);
    for(let i=0;i<115;i++){
      const x=random()*512,y=random()*512,angle=random()*6.28,length=18+random()*65,dx=Math.cos(angle),dy=Math.sin(angle);
      const tight=1.2+random()*2;
      for(const qx of [-512,0,512])for(const qy of [-512,0,512]){
        const xx=x+qx,yy=y+qy;
        if(xx< -90||xx>602||yy< -90||yy>602)continue;
        sh.strokeStyle='rgba(25,34,32,.31)';sh.lineWidth=tight;sh.beginPath();sh.moveTo(xx,yy);sh.quadraticCurveTo(xx+dx*length*.4-2*dy,yy+dy*length*.4+2*dx,xx+dx*length,yy+dy*length);sh.stroke();
        for(let k=1;k<11;k++){
          const v=k/11,side=k%2?-1:1,span=length*(1-v)*.23+2;
          const bx=xx+dx*length*v,by=yy+dy*length*v;
          sh.strokeStyle='rgba(15,28,30,.36)';sh.lineWidth=2+span*.43;sh.lineCap='round';
          sh.beginPath();sh.moveTo(bx,by);sh.lineTo(bx+(dx*.45-dy*side)*span,by+(dy*.45+dx*side)*span);sh.stroke();
        }
      }
    }
    // The reflected canopy has open sky between overlapping crowns. The sharp branch tile in
    // red filters direct light, while green carries this softer environment field.
    const picture=sh.getImageData(0,0,512,512),layers=[6,14,34].map(n=>Float32Array.from({length:n*n},random));
    for(let y=0;y<512;y++)for(let x=0;x<512;x++){
      const coarse=wrappedNoise(x*6/512,y*6/512,6,layers[0]),mid=wrappedNoise(x*14/512,y*14/512,14,layers[1]);
      const fine=wrappedNoise(x*34/512,y*34/512,34,layers[2]);
      picture.data[(y*512+x)*4+1]=255*clip((coarse*.52+mid*.30+fine*.18-.25)*2.12,0,1);
    }
    // A standalone repeating channel avoids changing the coarsest mips
    // of unrelated biome tiles. R/G and the existing sampler count stay put.
    const slate=images['redwood-wet-slate.webp'];
    if(slate&&images['redwood-passage-bark.webp']){
      sh.drawImage(slate,0,0,512,512);
      const scan=sh.getImageData(0,0,512,512).data;
      for(let i=0;i<scan.length;i+=4)picture.data[i+2]=.30*scan[i]+.54*scan[i+1]+.16*scan[i+2];
    }
    sh.putImageData(picture,0,0);sheets.push(shade);
    if(direct&&images['spatial-leaves.webp'])sheets.push(images['spatial-leaves.webp']);
    else{
      const litter=document.createElement('canvas');litter.width=litter.height=512;
      const lg=litter.getContext('2d');
      if(images['spatial-leaves.webp'])lg.drawImage(images['spatial-leaves.webp'],0,0,512,512);
      else for(let i=0;i<4;i++){
        const x=(i%2)*256,y=(i>>1)*256;lg.fillStyle=['#a25123','#c48632','#976133','#be9145'][i];
        lg.beginPath();lg.moveTo(x+27,y+218);lg.bezierCurveTo(x+11,y+95,x+93,y+67,x+226,y+25);
        lg.bezierCurveTo(x+209,y+129,x+159,y+216,x+27,y+218);lg.fill();
      }
      sheets.push(litter);
    }
    // Keep eight fragment samplers even on minimum WebGL 1. The ceramic pattern and
    // four terrain scans share one packed atlas; CPU fallback mips each original tile.
    const texture=images['biome-surfaces.webp'],rockColors=['#394127','#c2d4d9','#aa7256','#747475'];
    for(let i=0;i<4;i++){
      const tile=document.createElement('canvas');tile.width=tile.height=480;const t=tile.getContext('2d',{alpha:false});
      if(texture)t.drawImage(texture,(i%2)*480,(i>>1)*480,480,480,0,0,480,480);
      else{t.fillStyle=rockColors[i];t.fillRect(0,0,480,480);}
      sheets.push(tile);
    }
    const passage=images['redwood-passage-bark.webp'];
    if(passage){
      const tile=document.createElement('canvas');tile.width=tile.height=480;
      tile.getContext('2d',{alpha:false}).drawImage(passage,0,0,480,480);sheets.push(tile);
    }
    if(mode==='software')return sheets;
    const atlas=document.createElement('canvas');atlas.width=2048;atlas.height=1024;
    const at=atlas.getContext('2d',{alpha:false});
    for(let n=0;n<(passage?6:5);n++){
      const tile=n===0?patina:sheets[6+n],x=(n%4)*512,y=(n>>2)*512;
      for(const qx of [-480,0,480])for(const qy of [-480,0,480]){
        at.save();at.beginPath();at.rect(x,y,512,512);at.clip();
        at.drawImage(tile,x+16+qx,y+16+qy,480,480);at.restore();
      }
    }
    sheets.detail={
      cliffColor:images['cliff_side_diff_1k.jpg'],cliffNormal:images['cliff_side_nor_gl_1k.jpg'],
      loamMap:images['mud_forest_diff_1k.jpg'],coverMap:images['brown_mud_leaves_01_diff_1k.jpg'],
      mineralMap:images['dry_ground_rocks_diff_1k.jpg']
    };
    // Only the atlas is needed for context restoration. Drop the CPU
    // tiles and ceramic source after creating the WebGL atlas.
    sheets.length=7;sheets[3]=atlas;
    // Keep the original sampler layout on every backend. Three packs five
    // sheets into its existing foliage slot. The original, unscaled sheet
    // is still available if the GPU falls back during initialization.
    if(direct){
      sheets.ranges=images['horizons.webp'];
      const sprays=['spatial-foliage.webp','spray-meadows.webp','spray-canopy.webp','spray-shore.webp'].map(k=>images[k]);
      const fringe=images['spray-fringe.webp'];
      if(fringe&&sprays.every(Boolean)){
        const garden=document.createElement('canvas');
        garden.width=1280;garden.height=1920;
        const ctx=garden.getContext('2d');
        sprays.forEach((img,i)=>ctx.drawImage(img,i%2*640,(i>>1)*640,640,640));
        ctx.drawImage(fringe,0,1280,1280,640);
        sheets.garden=garden;
      }
    }
    return sheets;
  }
  const SKY_FIELD_SIZE=128,SKY_FIELD_MASK=127;
  function skyField(){
    let seed=81418391;
    const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296};
    const sizes=[3,5,11,23,53],layers=sizes.map(n=>Float32Array.from({length:n*n},random));
    const noise=(j,u,v)=>{
      const n=sizes[j];
      return wrappedNoise(((u%1+1)%1)*n,((v%1+1)%1)*n,n,layers[j]);
    };
    const q=SKY_FIELD_SIZE,pixels=new Uint8Array(q*q*4);
    for(let y=0;y<q;y++)for(let x=0;x<q;x++){
      const u=(x+.5)/q,v=(y+.5)/q;
      const du=.106*(noise(1,u+.17,v+.40)-.5),dv=.098*(noise(2,u+.32,v-.19)-.5);
      const n0=noise(0,u+du+.08,v+dv-.12),n1=noise(1,u+du,v+dv);
      const n2=noise(2,u+du*.82,v+dv*.76),n3=noise(3,u+du*.70,v+dv*.68),n4=noise(4,u+du*.58,v+dv*.58);
      const amount=.40*n0+.26*n1+.20*n2+.095*n3+.045*n4;
      const streak=noise(3,u+v*.78+.23,v*.56+du)*.55+.45*noise(1,u+dv,v+.40);
      const i=(x+y*q)*4;
      pixels[i]=255*clip(.53+(amount-.53)*1.48,0,1);
      pixels[i+2]=255*streak;
      // Sparse, fixed stars in the otherwise unused alpha channel. No new texture or pass.
      const star=random();pixels[i+3]=star>.991?Math.round(43+Math.pow((star-.991)/.009,3)*204):0;
    }
    // A broad soft interior shadow plus a lighter sunward edge. The red
    // thickness column remains unchanged, so advection cannot flicker.
    for(let y=0;y<q;y++)for(let x=0;x<q;x++){
      const i=(x+y*q)*4;
      const at=(a,b)=>pixels[((a&127)+(b&127)*q)*4]/255;
      const thickness=pixels[i]/255;
      const sun=at(x-2,y+2)*.57+at(x-5,y+4)*.43;
      pixels[i+1]=255*clip(.66+(thickness-sun)*1.72-.56*Math.max(0,thickness-.45),0,1);
    }
    return pixels;
  }
  const skyEase=(lo,hi,x)=>{const a=clip((x-lo)/(hi-lo),0,1);return a*a*(3-2*a)};
  // The emitter can be many metres ahead while the back of its field is
  // already at the lens. Project its rotated box onto the view direction
  // once per draw. Use the same clear distance in all three renderers.
  function airVisibility(handle,t,c,z,clearance){
    const b=handle.box,m=t.m,f=c.f;
    let reach=t.radius;
    if(b){
      reach=Math.abs(f[0]*m[0]+f[1]*m[1]+f[2]*m[2])*b[0]+
        Math.abs(f[0]*m[3]+f[1]*m[4]+f[2]*m[5])*b[1]+
        Math.abs(f[0]*m[6]+f[1]*m[7]+f[2]*m[8])*b[2];
    }
    // Narrow Freecam lenses magnify even small flecks. Ease them out
    // before any corner of the cluster can cross the viewing plane.
    const near=clearance*Math.max(1,c.fy*.48);
    return skyEase(near,near*2.35,z-reach);
  }
  function skyChannel(p,u,v,channel){
    const x=u*SKY_FIELD_SIZE-.5,y=v*SKY_FIELD_SIZE-.5,a=Math.floor(x),b=Math.floor(y),f=x-a,g=y-b;
    const line=(b&SKY_FIELD_MASK)*SKY_FIELD_SIZE,other=((b+1)&SKY_FIELD_MASK)*SKY_FIELD_SIZE;
    const col=a&SKY_FIELD_MASK,next=(a+1)&SKY_FIELD_MASK;
    const x0=p[(col+line)*4+channel],x1=p[(next+line)*4+channel];
    const y0=p[(col+other)*4+channel],y1=p[(next+other)*4+channel];
    return (x0+(x1-x0)*f+(y0+(y1-y0)*f-x0-(x1-x0)*f)*g)/255;
  }
  function shadeSky(p,x,y,z,c){
    const w=c.weather,elevation=clip((y+.19)/1.19,0,1),h=Math.pow(elevation,.64),wet=c.rain,open=c.opening,ix=1-c.inside*.085;
    const sun=c.skySun,moon=w.moon,d=Math.hypot(x-sun[0],y-sun[1],z-sun[2]);
    const m=Math.hypot(x-moon[0],y-moon[1],z-moon[2]);
    const halo=.20*Math.exp(-d*7)*(1-.79*wet)*(.44+.56*open)*w.solar;
    const storm=wet*(1-.78*w.night),hlo=(1-.31*storm)*(1-h)*ix,hhi=(1-.23*storm)*h*ix;
    let r=w.horizon[0]*hlo+w.zenith[0]*hhi+w.sunTint[0]*halo;
    let g=w.horizon[1]*hlo+w.zenith[1]*hhi+w.sunTint[1]*halo;
    let b=w.horizon[2]*hlo+w.zenith[2]*hhi+w.sunTint[2]*halo;
    let body=0,thin=0;
    if(y>-.19){
      const f=.275/(elevation+.155),time=(w.cloudTime??c.time),u=x*f+time*.00088,v=z*f-time*.00054;
      const threshold=.625-.189*c.clouds+.092*open-.065*wet,shore=skyEase(-.19,.12,y);
      const grain=skyChannel(p,u,v,0);
      body=skyEase(threshold-.035,threshold+.073,grain)*(.90+.09*wet)*shore*(1-c.inside*.26);
      thin=skyEase(.57,.84,skyChannel(p,(.73*u+.68*v)*.65+.263,(-.68*u+.73*v)*.65-.152,2))*shore*(.17+.19*open)*(1-wet);
      r+=(w.mist[0]-r)*thin;g+=(w.mist[1]-g)*thin;b+=(w.mist[2]-b)*thin;
      if(body>.001){
        const lit=clip(.24+.54*skyChannel(p,u,v,1)+.29*w.solar*Math.exp(-d*2.7)+.21*w.lunar*Math.exp(-m*3),0,1);
        const dark=(1-.38*storm)*(1-lit)*body,light=(1-.28*storm)*lit*body;
        r+=w.cloudBase[0]*dark+w.cloudRim[0]*light-r*body;
        g+=w.cloudBase[1]*dark+w.cloudRim[1]*light-g*body;
        b+=w.cloudBase[2]*dark+w.cloudRim[2]*light-b*body;
      }
    }
    const solar=((1-skyEase(.0041,.0055,d))*.91+Math.exp(-d*83)*.21)*(1-body*.985)*(1-wet*.94)*w.solar*skyEase(-.01,.018,y);
    r+=w.sunTint[0]*solar;g+=w.sunTint[1]*solar;b+=w.sunTint[2]*solar;
    if(w.lunar>.005&&y>.035){
      const glow=(1-body*.95)*(1-Math.min(wet*.92,.88))*w.lunar*skyEase(.035,.14,y);
      let moonBody=0;
      if(m<.0125){
        const edge=Math.hypot(x-moon[0]+.011,y-moon[1]-.003,z-moon[2]+.002);
        const grain=skyChannel(p,(x-moon[0])*62+.5,(z-moon[2])*62+.5,0);
        moonBody=(1-skyEase(.0096,.0125,m))*(.21+.79*skyEase(.004,.0085,edge))*(.81+.22*grain);
      }
      const starScale=2.45/(.42+y),star=skyChannel(p,x*starScale+.037,z*starScale+.433,3)*.56*glow*(1-thin*.57);
      const fill=glow*(.108*Math.exp(-m*27)+.72*moonBody);
      r+=.69*fill+.54*star;g+=.80*fill+.65*star;b+=fill+star;
    }
    if(c.marine?.[0]>.001){
      const blend=c.marine[0],ceiling=skyEase(-.18,.39,y),d=c.marine[1],day=c.marine[2],f=d*.141/Math.max(.055,y+.105);
      const u=c.eye[0]*.147+x*f,v=c.eye[2]*.147+z*f,time=w.cloudTime??c.time;
      const wave=Math.sin(u*2.4+v*1.86+time*.73)+.54*Math.sin(-u*2.39+v*3.8+time*.93)+.28*Math.sin(u*5.1-v*.74-time*.81);
      const skin=skyEase(.04,1.40,wave)*ceiling,shafts=(.38+.62*skyEase(-.32,.89,Math.sin(14.1*x-5.8*y+z*2.7+.51*Math.sin(19*y+time*.5))));
      const sunward=Math.max(0,(x*sun[0]+y*.62+z*sun[2])/Math.hypot(sun[0],.62,sun[2])),
        fan=skyEase(-.21,.43,y)*(1-skyEase(.68,.98,y)),light=day*(.25+.75*sunward*sunward)*fan*shafts,
        halo=day*Math.pow(sunward,9)*skyEase(.03,.41,y)*.33,
        narrow=day*fan*skyEase(.56,.99,Math.sin(21*(x*.73+z*.51+y*.49)+.28*Math.sin(y*8+time*.56)+c.eye[2]*.0019))*(.31+.69*sunward),
        q=.78+.22*day;
      r+=(q*(.030+.114*ceiling+.12*skin+.15*light+.44*halo+.097*narrow)-r)*blend;
      g+=(q*(.145+.333*ceiling+.23*skin+.322*light+.67*halo+.205*narrow)-g)*blend;
      b+=(q*(.219+.332*ceiling+.22*skin+.36*light+.67*halo+.226*narrow)-b)*blend;
    }
    return 0xff000000|(Math.min(255,b*255)<<16)|(Math.min(255,g*255)<<8)|Math.min(255,r*255);
  }
  globalThis.uAtmosphereSky={shadeSky,skyField,camera};
  class UDevice{
    static graphics(canvas){
      const config={alpha:false,antialias:true,depth:true,stencil:false,powerPreference:'high-performance'};
      for(const mode of ['webgl2','webgl']){
        try{
          const gl=canvas.getContext(mode,config);
          if(gl&&typeof gl.createShader==='function')return {gl,mode};
        }catch{}
      }
      return {gl:null,mode:'software'};
    }
    constructor(canvas,images={},initialBiome,graphics=UDevice.graphics(canvas)){
      this.initialBiome=initialBiome;
      this.canvas=canvas;this.handles=new Set();this.transparent=[];this.gl=graphics.gl;
      this.stats={draws:0,triangles:0,visibleTriangles:0,meshCount:0};
      this.mode=graphics.mode;this.bufferWidth=0;this.bufferHeight=0;this.lost=false;
      this.textures=materialSources(images,this.mode);this.cloudData=skyField();
      if(this.gl){
        this._initRenderer();
        canvas.addEventListener?.('webglcontextlost',event=>{
          event.preventDefault();this.lost=true;
          // A restored context invalidates the old multisample attachments.
          // Retire the entire pass while the context is lost, retaining only
          // game data and CPU copies of the packed mesh and texture sources.
          if(this.renderPass){
            for(const h of this.handles){h.geometry?.dispose();h.geometry=null}
            this.renderPass.dispose();this.renderPass=null;
          }
        });
        canvas.addEventListener?.('webglcontextrestored',()=>{
          this._initRenderer();
          for(const h of this.handles)this._send(h);
          this.lost=false;
        });
      }else this._initCPU();
      if(canvas.dataset&&!this.renderPass)canvas.dataset.pipeline=this.mode;
    }
    _initRenderer(){
      if(this.mode==='webgl2'&&globalThis.UBGPU&&globalThis.UBRenderPass&&globalThis.ubLightQuality){
        try{this.renderPass=new UBRenderPass(this,{VERT,FRAG,SKYV,SKYF:globalThis.ubQualitySky||SKYF})}
        catch(error){console.warn('Underbough: using standard WebGL',error)}
      }
      if(!this.renderPass)this._initGL();
      if(this.canvas.dataset)this.canvas.dataset.pipeline=this.renderPass?'blood-webgl2':this.mode;
    }
    _initGL(){
      const g=this.gl,modern=this.mode==='webgl2';
      const atlasDerivatives=!modern&&!!g.getExtension('OES_standard_derivatives');
      const atlasGradients=atlasDerivatives&&!!g.getExtension('EXT_shader_texture_lod');
      this.leafCoverage=g.getParameter(g.SAMPLES)>1;
      const fragment=this.leafCoverage?'#define LEAF_COVERAGE\n'+FRAG:FRAG;
      this.shader=stages(g,VERT,fragment,this.mode,atlasDerivatives,atlasGradients);this.sky=stages(g,SKYV,SKYF,this.mode);
      this.skyBuf=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,this.skyBuf);g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW);
      this.cloudTex=g.createTexture();g.bindTexture(g.TEXTURE_2D,this.cloudTex);
      g.texImage2D(g.TEXTURE_2D,0,g.RGBA,SKY_FIELD_SIZE,SKY_FIELD_SIZE,0,g.RGBA,g.UNSIGNED_BYTE,this.cloudData);
      g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.REPEAT);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.REPEAT);
      g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);
      this.groveTex=g.createTexture();this.gpuGrove=null;this.groveInitialized=false;
      // A low-cost grazing-angle mip footprint prevents the wood and bark from
      // turning into a grey blur downhill. Never request it on the CPU fallback.
      const af=g.getExtension('EXT_texture_filter_anisotropic');
      const anisotropy=af?Math.min(4,g.getParameter(af.MAX_TEXTURE_MAX_ANISOTROPY_EXT)):1;
      this.gpuTex=this.textures.slice(0,7).map((image,index)=>{
        const mips=index!==3||modern||atlasDerivatives;
        if(index===3){
          if(!mips){
            // Very old WebGL 1: retain the gutters and bake mip 2's detail level.
            const filtered=document.createElement('canvas');
            filtered.width=image.width/4;filtered.height=image.height/4;
            const paint=filtered.getContext('2d',{alpha:false});
            paint.imageSmoothingQuality='high';paint.drawImage(image,0,0,filtered.width,filtered.height);
            image=filtered;
          }
        }
        const t=g.createTexture();g.activeTexture(g.TEXTURE0+index);g.bindTexture(g.TEXTURE_2D,t);
        g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,false);const format=index===4||index===6?g.RGBA:g.RGB;g.texImage2D(g.TEXTURE_2D,0,format,format,g.UNSIGNED_BYTE,image);
        g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.REPEAT);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.REPEAT);
        g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,mips?g.LINEAR_MIPMAP_LINEAR:g.LINEAR);
        g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);
        if(mips)g.generateMipmap(g.TEXTURE_2D);
        if(af && (index===0||index===1||index===2) && anisotropy>1)
          g.texParameterf(g.TEXTURE_2D,af.TEXTURE_MAX_ANISOTROPY_EXT,anisotropy);
        return t;
      });
      g.disable(g.CULL_FACE);g.depthFunc(g.LEQUAL);g.blendFunc(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA);
    }
    _send(h){
      if(!h.count)return;
      if(this.renderPass){UBRender.pack(h);this.renderPass.upload(h);return}
      if(h.shade)restoreSurface(h);
      const g=this.gl;h.buffer=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,h.buffer);
      g.bufferData(g.ARRAY_BUFFER,h.data,h.streaming?g.DYNAMIC_DRAW:g.STATIC_DRAW);
      // An already indexed mesh may be restored to the direct GL pipeline.
      if(h.index){
        h.indexBuffer=g.createBuffer();
        g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,h.indexBuffer);
        g.bufferData(g.ELEMENT_ARRAY_BUFFER,h.index,g.STATIC_DRAW);
      }
    }
    upload(mesh,section=false){
      const data=new Float32Array(mesh.vertices),center=mesh.min.map((p,i)=>data.length?(p+mesh.max[i])*.5:0);
      const h={data,center,radius:data.length?Math.hypot(...center.map((p,i)=>mesh.max[i]-p)):0,count:data.length/STRIDE,buffer:null,disposed:false};
      // Include a margin for the farthest wind-blown tip or swaying kelp.
      if(h.radius>1.45)h.box=center.map((p,i)=>mesh.max[i]-p+.55);
      h.transmission=mesh.transmission;
      if(mesh.floorCount)h.floorCount=mesh.floorCount;
      if(mesh.shells)h.shells=mesh.shells;
      if(mesh.shaftRange)h.shaftRange=mesh.shaftRange;
      // Packets describe the original triangle order, also preserved by
      // indexTriangles. The camera and software paths can skip whole runs.
      const instance=section==='instance';
      // A stream rewrites positions and UVs in place. Vertex welding and
      // fixed culling packets would conflate or hide independently moving tips.
      if(section==='stream')h.streaming=true;
      if(!h.streaming&&(!this.gl||this.renderPass&&section&&h.count>=(instance?1440:3600)&&h.count<=65535)&&data.length>=STRIDE*3*64){
        h.packetSize=3*(this.renderPass?instance?12:24:48);
        h.groups=UBRender.bounds(data,h.packetSize);
      }
      if(this.gl&&!this.lost)this._send(h);
      this.handles.add(h);this.stats.meshCount=this.handles.size;return h;
    }
    dispose(h){
      if(!h||h.disposed)return;
      if(h.geometry){h.geometry.dispose();h.geometry=null}
      if(this.gl&&h.buffer&&!this.lost)this.gl.deleteBuffer(h.buffer);
      if(this.gl&&h.indexBuffer&&!this.lost)this.gl.deleteBuffer(h.indexBuffer);
      h.index=null;h.indexBuffer=null;
      this.handles.delete(h);h.data=null;h.shade=null;h.groups=null;h.buffer=null;h.disposed=true;this.stats.meshCount=this.handles.size;
    }
    begin(w,h,cam={}){
      w=Math.max(1,w|0);h=Math.max(1,h|0);this.cam=camera(w,h,cam,this.renderPass?.res);
      this.grove=groveMask(this.cam,this.grove,!!this.renderPass);
      this.transparent.length=0;this.stats.draws=this.stats.triangles=this.stats.visibleTriangles=0;
      if(this.lost)return;
      if(!this.gl){this._cpuBegin(w,h);return}
      if(this.renderPass){
        this.bufferWidth=w;this.bufferHeight=h;this.frameArgs=[w,h,cam];
        this.renderPass.begin(w,h,this.cam,this.grove,cam.riding);return;
      }
      if(this.canvas.width!==w)this.canvas.width=w;if(this.canvas.height!==h)this.canvas.height=h;
      const g=this.gl,c=this.cam;this.bufferWidth=w;this.bufferHeight=h;g.viewport(0,0,w,h);
      g.depthMask(true);g.disable(g.BLEND);g.enable(g.DEPTH_TEST);g.clear(g.DEPTH_BUFFER_BIT);
      if(this.leafCoverage)g.enable(g.SAMPLE_ALPHA_TO_COVERAGE);
      g.useProgram(this.shader.p);
      const u=this.shader.u;
      for(const [k,val] of [['eye',c.eye],['right',c.right],['up',c.up],['forward',c.f],['sun',c.sun]])g.uniform3fv(u[k],val);
      const q=1/(c.far-c.near);
      g.uniform4f(u.projection,c.fx,c.fy,(c.far+c.near)*q,-2*c.near*c.far*q);
      g.uniform3fv(u.marine,c.marine);
      g.uniform1f(u.opening,c.opening);g.uniform1f(u.rain,c.rain);g.uniform1f(u.inside,c.inside);g.uniform1f(u.time,c.time);
      g.uniform3fv(u.ambientTone,c.weather.ambient);g.uniform3fv(u.keyTone,c.weather.key);
      g.uniform2f(u.lightingPhase,c.weather.light,c.weather.night);
      g.uniform1f(u.desertLight,clip(c.weather.aridity??0,0,1));
      g.uniform1f(u.groundWet,c.ground);g.uniform3fv(u.poolHorizon,c.weather.horizon);g.uniform3fv(u.poolZenith,c.weather.zenith);
      g.activeTexture(g.TEXTURE0+7);
      g.bindTexture(g.TEXTURE_2D,this.groveTex);
      if(this.gpuGrove!==this.grove||!this.groveInitialized){
        const fmt=g.RGBA;
        const pixels=this.grove?.packed||new Uint8Array(16).fill(255);
        const side=this.grove?SHADE_SIZE:2;
        g.pixelStorei(g.UNPACK_ALIGNMENT,1);
        g.texImage2D(g.TEXTURE_2D,0,fmt,side,side,0,fmt,g.UNSIGNED_BYTE,pixels);
        g.pixelStorei(g.UNPACK_ALIGNMENT,4);
        g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
        g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);
        this.gpuGrove=this.grove;this.groveInitialized=true;
      }
      g.uniform1i(u.groveMap,7);
      g.uniform4f(u.groveTile,this.grove?.x||0,this.grove?.z||0,1/SHADE_SPAN,this.grove?1:0);
      if(this.grove)g.uniform4fv(u.shadeFocus,this.grove.focus);
      for(const [i,name] of ['wood','bark','floorMap','patina','foliage','canopyMap','fallenLeaves'].entries()){g.activeTexture(g.TEXTURE0+i);g.bindTexture(g.TEXTURE_2D,this.gpuTex[i]);g.uniform1i(u[name],i)}
    }
    drawStream(h,opts){
      if(this.lost||!opts.count||h.disposed)return;
      if(this.renderPass){
        h.geometry.dirty=opts.count*6;
      }else if(this.gl){
        const g=this.gl;g.bindBuffer(g.ARRAY_BUFFER,h.buffer);
        g.bufferSubData(g.ARRAY_BUFFER,0,h.data.subarray(0,opts.count*STRIDE));
      }
      this.draw(h,opts);
    }
    draw(h,opts={}){
      if(!h||h.disposed||!h.count||this.lost)return;
      const t=opts.fixed&&!opts.airFade?(opts.placement??=transform(h,opts)):transform(h,opts);if(t.alpha<=0)return;
      // Placements are cached across frames. Visibility belongs to this view.
      t.coverage=opts.coverage??1;
      if(!t.coverage)return;
      const c=this.cam;
      const casts=this.renderPass&&!opts.shadow&&!opts.pool&&!t.noCaster&&t.alpha>=.995;
      const status=UBRender.projectObject(c,t,+!!casts);
      const point=UBRender.project.view(),x=point[7],y=point[8],dz=point[9],z=point[10];
      let visible=!opts.casterOnly&&!!(status&1);
      if(visible&&opts.fixed&&c.cover?.hidden(c,t,x,y,dz,z))visible=false;
      if(opts.airFade){
        if(!visible)return;
        t.alpha*=airVisibility(h,t,c,z,opts.airFade);
        if(t.alpha<.009)return;
        t.noCaster=true;
      }
      if(!visible&&!t.cast)return;
      t.from=clip(Math.floor((opts.from??0)/3)*3,0,h.count);
      t.count=clip(Math.floor((opts.count??h.count)/3)*3,0,h.count-t.from);
      if(!t.count)return;
      t.opacity=t.alpha;t.mask=t.coverage;
      t.presentation=!!opts.presentation;t.pool=opts.pool;
      if(t.pool&&!this.gl){
        const [wet,phase,,motion]=t.pool, time=c.time*.89,fall=c.rain>.08?c.rain*motion:0;
        const rings=[[phase*.234,Math.sin(phase)*.24,Math.cos(phase)*.25],
          [phase*.167+.53,Math.cos(phase)*.29,Math.sin(phase)*.30]].map(([stamp,x,z])=>{
          const age=time+stamp-Math.floor(time+stamp);
          return [x,z,.046+.31*age,.055-age*.013,fall?skyEase(.04,.18,age)*(1-skyEase(.57,.98,age)):0];
        });
        t.waterData={radius:uBasinRadius(wet),show:skyEase(.10,.29,wet),rings,fall};
      }
      t.shadow=!!opts.shadow;t.sphere=opts.sphere;
      t.transparent=t.alpha<.999||t.shadow||h.transmission;
      const weight=Math.abs(t.coverage);
      if(weight<1&&!opts.matched){
        // First blend the silhouette against the sky without blocking anything
        // through a nearly invisible leaf. Transfer the last part to opaque
        // depth progressively. Only that short overlap needs a second draw.
        const sign=t.coverage<0?-1:1,solid=smooth(.82,1,weight);
        if(visible&&solid>0){
          this._submit(h,{...t,mask:sign*solid,noCaster:true},z,true);
        }
        t.mask=sign*(solid-1);t.opacity=t.alpha*weight;
        t.transparent=true;t.presentation=true;
      }
      this._submit(h,t,z,visible);
    }
    _submit(h,t,z,visible){
      if(visible){this.stats.draws++;this.stats.triangles+=t.count/3}
      if(this.renderPass){this.renderPass.submit(h,t,z,visible);return}
      if(t.transparent)this.transparent.push({h,t,z});else this._dispatch(h,t);
    }
    _dispatch(h,t){
      if(!this.gl){this._cpuDraw(h,t);return}
      const g=this.gl,u=this.shader.u,a=this.shader.at;
      g.uniformMatrix3fv(u.model,false,t.m);g.uniformMatrix3fv(u.normalMat,false,t.n);
      g.uniform3fv(u.offset,t.offset);g.uniform3fv(u.tint,t.tint);g.uniform1f(u.opacity,t.opacity);g.uniform1f(u.shadow,t.shadow?1:0);
      g.uniform1f(u.lodWeight,t.mask);
      if(t.pool)g.uniform4fv(u.waterPatch,t.pool);
      g.bindBuffer(g.ARRAY_BUFFER,h.buffer);
      for(const [name,size,offset] of [['pos',3,0],['norm',3,3],['color',3,6],['uv',2,9],['material',1,11]]){
        g.enableVertexAttribArray(a[name]);g.vertexAttribPointer(a[name],size,g.FLOAT,false,STRIDE*4,offset*4);
      }
      if(h.index){
        g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,h.indexBuffer);
        g.drawElements(g.TRIANGLES,t.count,g.UNSIGNED_SHORT,t.from*2);
      }else g.drawArrays(g.TRIANGLES,t.from,t.count);
      this.stats.visibleTriangles+=t.count/3;
    }
    _drawSky(){
      const g=this.gl,c=this.cam;g.depthMask(false);g.useProgram(this.sky.p);const v=this.sky.u;
      g.uniform3fv(v.right,c.right);g.uniform3fv(v.up,c.up);g.uniform3fv(v.forward,c.f);g.uniform3fv(v.sun,c.skySun);
      const weather=c.weather;g.uniform3fv(v.marine,c.marine);g.uniform3fv(v.marineEye,c.eye);
      for(const field of ['moon','sunTint','horizon','zenith','mist','cloudBase','cloudRim'])g.uniform3fv(v[field],weather[field]);
      for(const field of ['night','solar','lunar'])g.uniform1f(v[field],weather[field]);
      g.uniform2f(v.lens,c.fx,c.fy);g.uniform1f(v.rain,c.rain);g.uniform1f(v.inside,c.inside);
      g.uniform1f(v.opening,c.opening);g.uniform1f(v.clouds,c.clouds);g.uniform1f(v.time,weather.cloudTime??c.time);
      g.activeTexture(g.TEXTURE0+5);g.bindTexture(g.TEXTURE_2D,this.cloudTex);g.uniform1i(v.cloudMap,5);
      g.bindBuffer(g.ARRAY_BUFFER,this.skyBuf);g.enableVertexAttribArray(this.sky.at.corner);g.vertexAttribPointer(this.sky.at.corner,2,g.FLOAT,false,0,0);
      g.drawArrays(g.TRIANGLES,0,3);g.disableVertexAttribArray(this.sky.at.corner);
      // Sky uses unit 5 temporarily; restore the canopy before blending water.
      g.bindTexture(g.TEXTURE_2D,this.gpuTex[5]);g.useProgram(this.shader.p);
    }
    end(){
      if(this.lost)return;
      if(this.renderPass){
        try{this.renderPass.finish(this.stats);return}
        catch(error){
          if(this.gl.isContextLost())return;
          // A faulty driver can still run the original pass on this same
          // WebGL2 canvas. Replay the frame without restarting simulation.
          const pass=this.renderPass;
          console.warn('Underbough: falling back to standard WebGL',error);
          for(const h of this.handles){h.geometry?.dispose();h.geometry=null}
          pass.dispose();this.renderPass=null;
          if(this.canvas.dataset)this.canvas.dataset.pipeline=this.mode;
          this._initGL();for(const h of this.handles)this._send(h);
          this.begin(...this.frameArgs);
          for(const {h,t} of pass.commands)this._dispatch(h,t);
          this.transparent.push(...pass.translucent);
        }
      }
      if(this.gl){
        if(this.leafCoverage)this.gl.disable(this.gl.SAMPLE_ALPHA_TO_COVERAGE);
        this._drawSky();
      }else this._cpuSky();
      this.transparent.sort((a,b)=>b.z-a.z);
      if(this.gl){this.gl.enable(this.gl.BLEND);this.gl.depthMask(false)}
      for(const entry of this.transparent)this._dispatch(entry.h,entry.t);
      this.transparent.length=0;
      if(this.gl){this.gl.depthMask(true);this.gl.disable(this.gl.BLEND);for(const index of Object.values(this.shader.at))this.gl.disableVertexAttribArray(index)}
      else this._cpuEnd();
    }
    _initCPU(){
      this.context=this.canvas.getContext('2d',{alpha:false});
      if(!this.context)throw Error('This browser could not create a rendering surface.');
      this.soft=document.createElement('canvas');this.brush=this.soft.getContext('2d',{alpha:false});
      // A fixed material mip chain avoids aliasing on steep slopes and distant ground.
      this.cpuTex=this.textures.map((source,index)=>{
        const chain=[];
        let prior=source;
        for(let size=512;size>=1;size>>=1){
          const tile=document.createElement('canvas');tile.width=tile.height=size;
          const paint=tile.getContext('2d',{willReadFrequently:true,alpha:index===4||index===6});
          paint.imageSmoothingQuality='high';paint.drawImage(prior,0,0,size,size);
          chain.push({size,mask:size-1,data:paint.getImageData(0,0,size,size).data});
          prior=tile;
        }
        return chain;
      });
      // CPU sampling owns the fixed mip images now. Drop the upload canvases and their
      // full-resolution backing stores, which are only needed for a WebGL context restore.
      this.textures=null;
      // Three unclipped vertices, plus a four-point polygon after clipping at the near plane.
      this.scanline={};
      this.cv=Array.from({length:3},()=>new Float64Array(15));
      this.clipped=Array.from({length:5},()=>new Float64Array(15));
      // A periodic flow field resolves small riffles without trigonometry in the software pixel loop.
      this.flow=new Uint8Array(128*128);
      for(let y=0;y<128;y++)for(let x=0;x<128;x++){
        const a=x*Math.PI/64,b=y*Math.PI/64,warp=.85*Math.sin(a*2+b)+.53*Math.sin(b*3-a);
        const ridge=Math.max(0,Math.cos(b*7+a*2+warp*2.7));
        this.flow[y*128+x]=Math.round(101+62*ridge**6+13*Math.sin(b*2-a+warp));
      }
      this.pixelBudget=520;this.load=0;this.samples=0;this.lastResize=0;
    }
    _cpuBegin(w,h){
      this.start=performance.now();
      if(this.canvas.width!==w)this.canvas.width=w;if(this.canvas.height!==h)this.canvas.height=h;
      const scale=Math.min(1,this.pixelBudget/w,this.pixelBudget*.68/h);
      const rw=Math.max(2,Math.round(w*scale)),rh=Math.max(2,Math.round(h*scale));
      if(this.bufferWidth!==rw||this.bufferHeight!==rh){
        this.soft.width=rw;this.soft.height=rh;this.bufferWidth=rw;this.bufferHeight=rh;
        this.cpuImage=this.brush.createImageData(rw,rh);this.pixel=new Uint32Array(this.cpuImage.data.buffer);
        this.depth=new Float32Array(rw*rh);
      }
      this.depth.fill(0);
    }
    _cpuSky(){
      // All opaque world pixels are already covered; sample only exposed sky.
      // Keep finer sampling near a possible sun disc to avoid skipping it.
      const w=this.bufferWidth,h=this.bufferHeight,c=this.cam,p=this.pixel,depth=this.depth,sun=c.skySun,moon=c.weather.moon;
      for(let y=0;y<h;y++){
        const dy=(1-2*(y+.5)/h)/c.fy,row=y*w;
        for(let x=0;x<w;){
          if(depth[row+x]){x++;continue;}
          const xx=(2*(x+1.5)/w-1)/c.fx,k=1/Math.sqrt(1+xx*xx+dy*dy);
          const vx=(c.f[0]+c.right[0]*xx+c.up[0]*dy)*k;
          const vy=(c.f[1]+c.right[1]*xx+c.up[1]*dy)*k;
          const vz=(c.f[2]+c.right[2]*xx+c.up[2]*dy)*k;
          const near=(c.weather.solar>.01&&(vx*sun[0]+vy*sun[1]+vz*sun[2])>.998)||
            (c.weather.lunar>.01&&(vx*moon[0]+vy*moon[1]+vz*moon[2])>.998);
          const span=near?1:3;
          let color;
          if(near){
            const sx=(2*(x+.5)/w-1)/c.fx,n=1/Math.sqrt(1+sx*sx+dy*dy);
            color=shadeSky(this.cloudData,(c.f[0]+c.right[0]*sx+c.up[0]*dy)*n,
              (c.f[1]+c.right[1]*sx+c.up[1]*dy)*n,(c.f[2]+c.right[2]*sx+c.up[2]*dy)*n,c);
          }else color=shadeSky(this.cloudData,vx,vy,vz,c);
          const end=Math.min(w,x+span);
          for(;x<end;x++)if(!depth[row+x])p[row+x]=color;
        }
      }
    }
    _cpuDraw(h,t){
      const c=this.cam,m=t.m,n=t.n,o=t.offset,d=h.data,vs=this.cv,wet=c.ground,
        phase=c.weather,night=phase.night,ambientTone=phase.ambient,keyTone=phase.key;
      const eyeRel=[o[0]-c.eye[0],o[1]-c.eye[1],o[2]-c.eye[2]];
      const x0=dot(eyeRel,c.right),y0=dot(eyeRel,c.up),z0=dot(eyeRel,c.f);
      const rm=[],um=[],fm=[];
      for(let i=0;i<9;i+=3){
        rm.push(c.right[0]*m[i]+c.right[1]*m[i+1]+c.right[2]*m[i+2]);
        um.push(c.up[0]*m[i]+c.up[1]*m[i+1]+c.up[2]*m[i+2]);
        fm.push(c.f[0]*m[i]+c.f[1]*m[i+1]+c.f[2]*m[i+2]);
      }
      const span=STRIDE*3*48,groups=h.groups;
      const first=t.from*STRIDE,last=first+t.count*STRIDE,packet=Math.ceil(first/span);
      let nextGroup=packet*span,group=packet*6;
      for(let j=first;j<last;j+=STRIDE*3){
        if(groups && j===nextGroup){
          const x=groups[group],y=groups[group+1],z=groups[group+2],dx=groups[group+3],dy=groups[group+4],dz=groups[group+5];
          const cz=z0+fm[0]*x+fm[1]*y+fm[2]*z,rz=Math.abs(fm[0])*dx+Math.abs(fm[1])*dy+Math.abs(fm[2])*dz;
          const cx=x0+rm[0]*x+rm[1]*y+rm[2]*z,rx=Math.abs(rm[0])*dx+Math.abs(rm[1])*dy+Math.abs(rm[2])*dz;
          const cy=y0+um[0]*x+um[1]*y+um[2]*z,ry=Math.abs(um[0])*dx+Math.abs(um[1])*dy+Math.abs(um[2])*dz;
          nextGroup+=span;group+=6;
          if(cz+rz<c.near||cz-rz>c.far||(Math.abs(cx)-rx)*c.fx>cz+rz||(Math.abs(cy)-ry)*c.fy>cz+rz){
            j=nextGroup-STRIDE*3;continue;
          }
        }
        for(let q=0;q<3;q++){
          const i=j+q*STRIDE,a=d[i],b=d[i+1],e=d[i+2],p=vs[q];
          p[0]=x0+rm[0]*a+rm[1]*b+rm[2]*e;p[1]=y0+um[0]*a+um[1]*b+um[2]*e;p[2]=z0+fm[0]*a+fm[1]*b+fm[2]*e;
          p[13]=e;
        }
        const A=vs[0],B=vs[1],D=vs[2],lo=Math.min(A[2],B[2],D[2]),hi=Math.max(A[2],B[2],D[2]);
        if(hi<c.near||lo>c.far)continue;
        if(Math.min(A[0]*c.fx-A[2],B[0]*c.fx-B[2],D[0]*c.fx-D[2])>0||
           Math.max(A[0]*c.fx+A[2],B[0]*c.fx+B[2],D[0]*c.fx+D[2])<0||
           Math.min(A[1]*c.fy-A[2],B[1]*c.fy-B[2],D[1]*c.fy-D[2])>0||
           Math.max(A[1]*c.fy+A[2],B[1]*c.fy+B[2],D[1]*c.fy+D[2])<0)continue;
        if(lo>=c.near&&!this._visibleSpan(A,B,D))continue;
        const code=d[j+11],mat=Math.floor(code+.0001)%32,ecologic=mat>=13&&mat<=24,timber=mat>=17&&mat<=20,passage=mat===25,slate=mat===26;
        // Exact per-pixel UV and depth interpolation share the same actual world surfaces as GL.
        for(let q=0;q<3;q++){
          const i=j+q*STRIDE,p=vs[q],x=d[i],y=d[i+1],z=d[i+2];
          const wx=o[0]+m[0]*x+m[3]*y+m[6]*z,wy=o[1]+m[1]*x+m[4]*y+m[7]*z,wz=o[2]+m[2]*x+m[5]*y+m[8]*z;
          let nx=n[0]*d[i+3]+n[3]*d[i+4]+n[6]*d[i+5],ny=n[1]*d[i+3]+n[4]*d[i+4]+n[7]*d[i+5],nz=n[2]*d[i+3]+n[5]*d[i+4]+n[8]*d[i+5];
          const ni=1/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1);nx*=ni;ny*=ni;nz*=ni;
          const vx=c.eye[0]-wx,vy=c.eye[1]-wy,vz=c.eye[2]-wz;
          const underside=nx*vx+ny*vy+nz*vz<0;
          const ground=mat===2||mat===4||mat===5||(mat>=13&&mat<=20)||mat>=30||(mat===0&&d[i+11]>=32);
          if(underside&&!ground){nx=-nx;ny=-ny;nz=-nz}
          const rawPool=.5+.24*sine[Math.floor(162.975*(wx*.22+wz*.31-wy*.12))&1023]+.19*sine[Math.floor(162.975*(wx*.62-wz*.19))&1023];
          const dry=clip(c.weather.aridity??0,0,1),pool=rawPool+(.57-rawPool)*dry;
          const light=nx*c.sun[0]+ny*c.sun[1]+nz*c.sun[2];
          let diffuse=mat===3||mat===10||mat===11?Math.max(light,-.44*light):Math.max(0,light);
          if(mat===10)diffuse=.35+.44*diffuse;
          const ambient=.27+.37*(ny*.5+.5);
          const lightPool=(.19+pool*.75)*(1-c.rain*.64)*(1-c.inside*.52)*(.74+.45*c.opening);
          const fill=ambient*.89,direct=diffuse*lightPool*phase.light;
          let R=t.tint[0]*d[i+6],G=t.tint[1]*d[i+7],L=t.tint[2]*d[i+8];
          let rim=0;
          if(mat===2){
            const paint=d[i+11]%1;
            rim=clip(paint>.28?(paint-.33)/.48:paint/.24,0,1);
          }
          if(mat===10||mat===11){
            R=.25+.75*R;G=.25+.75*G;L=.25+.75*L;
            if(mat===11&&underside){R*=.69;G*=.69;L*=.69}
          }else if(mat===31){
            const g=d[i+11]-Math.floor(d[i+11]),kind=Math.min(2,Math.floor(g*6.25+.001));
            const intensity=clip((g-.16*kind)/.144,0,1);
            if(intensity>.27){
              const wave=.5+.29*sine[Math.floor(162.975*(wx*.72+wz*.26))&1023]+.19*sine[Math.floor(162.975*(wx*.39-wz*.55))&1023];
              const weight=.43+.56*intensity,grain=(.91+.14*wave)*(1-(kind===2?.18:.12)*wet);
              const ar=kind===2?.69+.14*wave:kind===1?.49+.20*wave:.60+.17*wave;
              const ag=kind===2?.64+.14*wave:kind===1?.28+.15*wave:.40+.15*wave;
              const ab=kind===2?.56+.14*wave:kind===1?.20+.09*wave:.21+.11*wave;
              R=R*.63+(ar*grain*(.77+.22*R)-R*.63)*weight;
              G=G*.63+(ag*grain*(.77+.22*G)-G*.63)*weight;
              L=L*.63+(ab*grain*(.77+.22*L)-L*.63)*weight;
            }
          }else if(passage||slate){
            R=.42+.59*R;G=.42+.59*G;L=.42+.59*L;
          }else if(mat===2||mat===4||ecologic){
            R=.16+.84*R;G=.16+.84*G;L=.16+.84*L;
            if(mat===2&&code%1>.28){R+=(R*.52+.126)*(1-rim);G*=.79+.21*rim;L*=.58+.42*rim;}
          }
          if(mat!==8){
            const readable=(mat===2||timber||passage) ? .125*night*(timber?1-d[i+9]:1-rim) : mat===6?.205*night:0;
            R*=(fill*ambientTone[0]+direct*keyTone[0]+readable*.87)*(.97+.16*pool*c.opening);
            G*=(fill*ambientTone[1]+direct*keyTone[1]+readable*.98)*(1.015+.05*pool*c.opening);
            L*=(fill*ambientTone[2]+direct*keyTone[2]+readable*1.10)*(.98-.09*pool*c.opening);
          }else if(night>.001){
            R*=1-.29*night;G*=1-.19*night;
          }
          if(mat===7&&code%1>.47&&code%1<.74){
            const glow=.14+.67*night;
            R+=d[i+6]*glow;G+=d[i+7]*glow;L+=d[i+8]*glow;
          }
          if(c.marine[0]>.001){
            const f=c.marine[0],time=c.time,dY=c.marine[1]/Math.max(.25,c.sun[1]),p=wx+dY*c.sun[0],q=wz+dY*c.sun[2];
            const a=p*.58+q*.91,b=-p*.82+q*.31;
            // Procedural caustics are evaluated only for visible vertices on
            // the low-end backend, then interpolated with the existing light.
            const wave=(1-skyEase(.05,.46,Math.abs(Math.sin(a*1.25+.53*Math.sin(b*1.42+time*.72)))))*
              (.33+.67*Math.abs(ny))/(1+c.marine[1]*.026)*c.marine[2];
            const lum=.20+.58*Math.max(R,G,L),bonus=mat===27?.24:mat===29?.36:0;
            R+=(R*(bonus-.37)+(.17*wave+.013)*lum)*f;
            G+=(G*(bonus-.02)+(.32*wave+.037)*lum)*f;
            L+=(L*(bonus+.14)+(.37*wave+.053)*lum)*f;
          }
          if(mat===2){R*=1-wet*(.28-.10*rim);G*=1-wet*(.21-.03*rim);L*=1-wet*(.20-.02*rim)}
          if(slate){
            const x=clip((d[i+11]-Math.floor(d[i+11]+.0001))/.48,0,1);
            const soil=1-wet*(.16-.085*x);R*=soil;G*=soil;L*=soil;
          }
          if(mat===0||mat===4||ecologic||passage){
            const soil=1-wet*(ecologic&&mat%4===2?.075:mat===4||ecologic?.18:.17*Math.max(0,ny));R*=soil;G*=soil;L*=soil;
          }
          if(mat===5){
            const vi=1/(Math.sqrt(vx*vx+vy*vy+vz*vz)||1);
            const hx=c.sun[0]+vx*vi,hy=c.sun[1]+vy*vi,hz=c.sun[2]+vz*vi;
            const spec=Math.pow(Math.max(0,(nx*hx+ny*hy+nz*hz)/(Math.sqrt(hx*hx+hy*hy+hz*hz)||1)),24)*.27*(.24+.76*phase.light);
            const rim=.027*Math.pow(1-Math.max(0,(nx*vx+ny*vy+nz*vz)*vi),2);
            const glint=.012*Math.pow(.5+.5*Math.cos(wz*2.7+wx*.9-c.time*2),6);
            R+=(spec+rim+glint)*ambientTone[0];G+=(spec*.94+rim+glint)*ambientTone[1];L+=(spec*.76+rim+glint)*ambientTone[2];
          }
          if(t.shadow){p[3]=d[i+6];p[4]=p[5]=0}
          else{p[3]=255*R;p[4]=255*G;p[5]=255*L}
          if(mat===5){p[6]=wx*.13;p[7]=wz*.185-c.time*.067}
          else if(mat===4||(ecologic&&mat<=20)){p[6]=wx*.23;p[7]=wz*.23}
          else if(d[i+11]>=32){p[6]=d[i+9];p[7]=d[i+10]}
          else if(mat===8){p[6]=1;p[7]=0}
          else if(mat===6){p[6]=x*.87+z*.41;p[7]=y*1.14-z*.21}
          else if(mat===1||mat===9){p[6]=(Math.abs(nx)>Math.abs(nz)?wz:wx)*.32;p[7]=wy*.15}
          else if(mat>20){const k=skyEase(.18,.84,ny);p[6]=(.84*(Math.abs(nx)>Math.abs(nz)?wz:wx)*(1-k)+wx*k)*.21;p[7]=(.84*wy*(1-k)+wz*k)*.19;}
          else{p[6]=wx*(mat===2?.10:.23);p[7]=wz*(mat===2?.095:.23)}
          p[8]=(wx-c.sun[0]*wy/Math.max(.25,c.sun[1]))*.045;p[9]=(wz-c.sun[2]*wy/Math.max(.25,c.sun[1]))*.045;
          p[10]=nx;p[11]=ny;p[12]=nz;
          p[14]=mat===6?d[i+9]:(ecologic||slate)?clip((d[i+11]-Math.floor(d[i+11]+.0001))/.48,0,1):rim;
          if(mat===2){p[10]=wx*.23;p[11]=wz*.23}
          if(mat===12&&t.pool){
            const sx=nx*.43,sy=ny*.43+.57,sz=nz*.43,inv=1/Math.hypot(sx,sy,sz);
            const vi=1/(Math.sqrt(vx*vx+vy*vy+vz*vz)||1),inc=clip((vx*sx+vy*sy+vz*sz)*vi*inv,0,1);
            const rx=-vx*vi+2*inc*sx*inv,ry=-vy*vi+2*inc*sy*inv,rz=-vz*vi+2*inc*sz*inv,
              reach=1.9+4*Math.max(0,ry);
            p[10]=(wx+rx*reach)*.045;p[11]=(wz+rz*reach)*.045;p[12]=(1-inc)**3;p[13]=clip(ry,0,1);
          }else if((mat===2&&wet>.01)||mat===5){
            const vi=1/(Math.sqrt(vx*vx+vy*vy+vz*vz)||1),inc=clip((vx*nx+vy*ny+vz*nz)*vi,0,1);
            const refX=-vx*vi+2*inc*nx,refY=-vy*vi+2*inc*ny,refZ=-vz*vi+2*inc*nz;
            p[10]=p[8]+refX*(.09+.18*Math.max(0,refY));p[11]=p[9]+refZ*(.09+.18*Math.max(0,refY));
            p[12]=(mat===2?.24:.13)+.79*(1-inc)**3;
          }
        }
        this.stats.visibleTriangles++;
        if(lo>=c.near)this._raster(A,B,D,mat,t,true);
        else{
          const poly=this.clipped;let length=0,prev=D;
          for(const curr of vs){
            if((curr[2]>=c.near)!==(prev[2]>=c.near)){
              const amount=(c.near-prev[2])/(curr[2]-prev[2]),node=poly[length++];
              for(let k=0;k<15;k++)node[k]=prev[k]+(curr[k]-prev[k])*amount;
            }
            if(curr[2]>=c.near)poly[length++].set(curr);
            prev=curr;
          }
          for(let k=2;k<length;k++)this._raster(poly[0],poly[k-1],poly[k],mat,t);
        }
      }
    }
    // Skip expensive vertex lighting for triangles that cannot put a
    // sample on screen. Use the same pixel centres, reciprocal depth and
    // edge rules as the colour pass. A tie may still paint a decal.
    // Keep the first possible scanline so shading can resume there, even
    // when an alpha cutout or a fade later rejects the first sample.
    _visibleSpan(a,b,c){
      const w=this.bufferWidth,h=this.bufferHeight,cam=this.cam,sx=w*.5*cam.fx,sy=h*.5*cam.fy;
      const za=1/a[2],zb=1/b[2],zc=1/c[2];
      const ax=w*.5+a[0]*sx*za,ay=h*.5-a[1]*sy*za,bx=w*.5+b[0]*sx*zb,by=h*.5-b[1]*sy*zb,cx=w*.5+c[0]*sx*zc,cy=h*.5-c[1]*sy*zc;
      const area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
      if(Math.abs(area)<.20)return false;
      const l=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5)),r=Math.min(w-1,Math.floor(Math.max(ax,bx,cx)-.5));
      const top=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5)),bot=Math.min(h-1,Math.floor(Math.max(ay,by,cy)-.5));
      if(l>r||top>bot)return false;
      const I=1/area, da=(by-cy)*I,db=(cy-ay)*I,ea=(cx-bx)*I,eb=(ax-cx)*I;
      // Scan between the edges on each row. Bounding-box walks waste most of their
      // time outside long fern blades, silhouettes and diagonal root triangles.
      let tx=ax,ty=ay,mx=bx,my=by,ex=cx,ey=cy;
      if(ty>my){let t=ty;ty=my;my=t;t=tx;tx=mx;mx=t}
      if(my>ey){let t=my;my=ey;ey=t;t=mx;mx=ex;ex=t}
      if(ty>my){let t=ty;ty=my;my=t;t=tx;tx=mx;mx=t}
      const span=(ex-tx)/(ey-ty),upper=(mx-tx)/(my-ty||1),lower=(ex-mx)/(ey-my||1);
      const az=za-zc,bz=zb-zc,farDepth=1/cam.far,zbuf=this.depth;
      let longX=tx+(top+.5-ty)*span;
      for(let y=top;y<=bot;y++,longX+=span){
        const line=y+.5,moving=line<my?tx+(line-ty)*upper:mx+(line-my)*lower;
        const left=Math.max(l,Math.ceil(Math.min(longX,moving)-.500005)),right=Math.min(r,Math.floor(Math.max(longX,moving)-.499995));
        let A=da*(left+.5-cx)+ea*(line-cy),B=db*(left+.5-cx)+eb*(line-cy);
        for(let x=left,index=left+y*w;x<=right;x++,index++,A+=da,B+=db){
          const z=zc+az*A+bz*B;if(z<zbuf[index]||z<farDepth)continue;
          const s=this.scanline;
          s.za=za;s.zb=zb;s.zc=zc;s.cx=cx;s.cy=cy;
          s.l=l;s.r=r;s.top=y;s.bot=bot;s.longX=longX;
          s.da=da;s.db=db;s.ea=ea;s.eb=eb;
          s.tx=tx;s.ty=ty;s.mx=mx;s.my=my;s.span=span;s.upper=upper;s.lower=lower;
          return true;
        }
      }
      return false;
    }
    _raster(a,b,c,mat,state,ready){
      if(!ready&&!this._visibleSpan(a,b,c))return;
      const w=this.bufferWidth,h=this.bufferHeight,cam=this.cam;
      const {za,zb,zc,cx,cy,l,r,top,bot,da,db,ea,eb,tx,ty,mx,my,span,upper,lower}=this.scanline;
      const az=za-zc,bz=zb-zc,ac=a[3]-c[3],bc=b[3]-c[3],ag=a[4]-c[4],bg=b[4]-c[4],ab=a[5]-c[5],bb=b[5]-c[5];
      const uz=c[6]*zc,vz=c[7]*zc,au=a[6]*za-uz,bu=b[6]*zb-uz,av=a[7]*za-vz,bv=b[7]*zb-vz;
      const ecologic=mat>=13&&mat<=24;
      const chain=mat===26?this.cpuTex[5]:mat===25?this.cpuTex[11]:mat===2?this.cpuTex[0]:mat===4||ecologic?this.cpuTex[2]:mat===1||mat===9?this.cpuTex[1]:mat===6?this.cpuTex[3]:mat===10?this.cpuTex[4]:mat===11?this.cpuTex[6]:null;
      let tex=null,size=1,mask=0,terrain=null;
      const channel=mat===26?2:1;
      const blendA=a[14]-c[14],blendB=b[14]-c[14];
      if(chain){
        const avgZ=(za+zb+zc)/3,u=(uz+(au+bu)/3)/avgZ,v=(vz+(av+bv)/3)/avgZ;
        const dzX=az*da+bz*db,dzY=az*ea+bz*eb;
        const rho=Math.max(Math.hypot(au*da+bu*db-u*dzX,av*da+bv*db-v*dzX),
                           Math.hypot(au*ea+bu*eb-u*dzY,av*ea+bv*eb-v*dzY))*512/avgZ;
        const mip=chain[clip(Math.floor(Math.log2(Math.max(1,rho))+.32),0,chain.length-1)];
        tex=mip.data;size=mip.size;mask=mip.mask;
        if(mat===26&&(a[14]<.96||b[14]<.96||c[14]<.96)){
          terrain=this.cpuTex[11][clip(Math.floor(Math.log2(Math.max(1,rho))+.32),0,chain.length-1)];
        }else if(mat===2&&(a[14]>.001||b[14]>.001||c[14]>.001)){
          terrain=this.cpuTex[2][clip(Math.floor(Math.log2(Math.max(1,rho))+.73),0,this.cpuTex[2].length-1)];
        }else if(ecologic){
          const soilMip=this.cpuTex[7+(mat-13)%4][Math.min(this.cpuTex[7].length-1,Math.floor(Math.log2(Math.max(1,rho)))+1)];
          terrain=soilMip;
        }
      }
      const bark=mat===1||mat===9, shadow=state.shadow,alpha=state.opacity,transparent=state.transparent;
      const weight=state.mask,partial=Math.abs(weight)<1;
      const zbuf=this.depth,pixels=this.pixel;
      const film=(mat===2&&cam.ground>.01)||mat===5,water=mat===12?state.pool:null;
      const wetPatch=water?state.waterData:null;
      const palettes=cam.weather,atmR=palettes.ambient[0],atmG=palettes.ambient[1],atmB=palettes.ambient[2];
      const ru=c[10]*zc,rv=c[11]*zc,rau=a[10]*za-ru,rbu=b[10]*zb-ru,rav=a[11]*za-rv,rbv=b[11]*zb-rv;
      const ca=a[12]-c[12],cb=b[12]-c[12],ha=a[13]-c[13],hb=b[13]-c[13];
      const spanU=c[8]*zc,spanV=c[9]*zc,sau=a[8]*za-spanU,sbu=b[8]*zb-spanU,sav=a[9]*za-spanV,sbv=b[9]*zb-spanV;
      const shadowMip=this.cpuTex[5][Math.min(3,Math.max(0,Math.floor(Math.log2(Math.max(1,1/(za+zb+zc)/7)))))], shadowData=shadowMip.data;

      const night=cam.weather.night,glow=cam.weather.light*cam.opening*(1-cam.rain*.76)*(1-cam.inside)**2;
      const grove=this.grove,woodShade=mat===2||(mat>=4&&mat<=6)||mat===11||ecologic||mat===25||mat===26;
      const farDepth=1/cam.far;
      let longX=this.scanline.longX;
      for(let y=top;y<=bot;y++,longX+=span){
        const line=y+.5,moving=line<my?tx+(line-ty)*upper:mx+(line-my)*lower;
        const left=Math.max(l,Math.ceil(Math.min(longX,moving)-.500005)),right=Math.min(r,Math.floor(Math.max(longX,moving)-.499995));
        let A=da*(left+.5-cx)+ea*(line-cy),B=db*(left+.5-cx)+eb*(line-cy);
        for(let x=left,index=left+y*w;x<=right;x++,index++,A+=da,B+=db){
          const z=zc+az*A+bz*B;if(z<zbuf[index]||z<farDepth)continue;
          if(partial){
            const r=52.982*(((x&127)*.06711056+(y&127)*.00583715+.5)%1)%1;
            if(weight>0?r>=weight:r<1+weight)continue;
          }
          let R=c[3]+ac*A+bc*B,G=c[4]+ag*A+bg*B,L=c[5]+ab*A+bb*B,opacity=alpha;
          if(shadow){opacity*=clip(R,0,1);R=9;G=12;L=10}
          else if(water){
            const phase=water[1],{radius,rings,fall}=wetPatch;
            const u=(uz+au*A+bu*B)/z,v=(vz+av*A+bv*B)/z,dist=uBasinDistance(u,v,phase);
            const liquid=wetPatch.show*(1-skyEase(radius-.105,radius+.02,dist));
            const muck=(1-skyEase(.53,1.08,dist))*Math.max(.22*water[2],.58*water[0]);
            if(liquid+muck<.007)continue;
            opacity*=Math.min(.88,muck+.73*liquid);
            let sheen=0;R=G=L=0;
            if(liquid>.01){
              const sp=shadowMip.size,sm=shadowMip.mask,ix=Math.floor((ru+rau*A+rbu*B)*sp/z)&sm,
                iy=Math.floor((rv+rav*A+rbv*B)*sp/z)&sm,canopy=shadowData[(ix+iy*sp)*4+1]/255;
              const y=clip(c[13]+ha*A+hb*B,0,1),fres=clip(c[12]+ca*A+cb*B,0,1);
              const trees=skyEase(.39,.75,canopy)*(.48+.52*skyEase(.02,.72,y)),ray=skyEase(.05,.81,y),atten=1-.25*cam.rain,
                color=.56+.42*fres;
              const skyR=(palettes.horizon[0]+(palettes.zenith[0]-palettes.horizon[0])*ray)*atten,
                skyG=(palettes.horizon[1]+(palettes.zenith[1]-palettes.horizon[1])*ray)*atten,
                skyB=(palettes.horizon[2]+(palettes.zenith[2]-palettes.horizon[2])*ray)*atten;
              let ripple=0;
              if(fall>.002)for(let k=0;k<2;k++){
                const [cx,cz,dst,width,amp]=rings[k];
                if(amp>0)ripple+=(1-skyEase(.007,width,Math.abs(Math.hypot(u-cx,v-cz)-dst)))*amp;
              }
              const lip=(1-skyEase(.012,.068,Math.abs(dist-radius+.045)))*(.6+.4*Math.sin(u*10+phase)*Math.cos(v*13+phase));
              sheen=(lip*.044+Math.min(.096,ripple*fall*.075))*(.46+.54*palettes.light);
              R=.19*atmR*(1-color)+(.085*atmR*(1-trees)+skyR*trees)*color+.71*sheen;
              G=.142*atmG*(1-color)+(.116*atmG*(1-trees)+skyG*trees)*color+.81*sheen;
              L=.094*atmB*(1-color)+(.087*atmB*(1-trees)+skyB*trees)*color+.82*sheen;
            }
            const ring=(1-liquid)*(.92+.19*Math.cos(v*13+phase)*Math.sin(u*11+phase));
            R=(R*liquid+.117*atmR*ring)*255;G=(G*liquid+.088*atmG*ring)*255;L=(L*liquid+.059*atmB*ring)*255;
          }else if(tex){
            const uf=(uz+au*A+bu*B)*size/z,vf=(vz+av*A+bv*B)*size/z,ui=Math.floor(uf),vi=Math.floor(vf);
            const u=ui&mask,v=vi&mask,next=(u+1)&mask,row=v*size,other=((v+1)&mask)*size;
            const k=(u+row)*4,j=(next+row)*4,m=(u+other)*4,n=(next+other)*4;
            const aU=uf-ui,aV=vf-vi,w1=(1-aU)*(1-aV),w2=aU*(1-aV),w3=(1-aU)*aV,w4=aU*aV;
            const green=tex[k+channel]*w1+tex[j+channel]*w2+tex[m+channel]*w3+tex[n+channel]*w4;
            if((mat===10||mat===11) && tex[k+3]*w1+tex[j+3]*w2+tex[m+3]*w3+tex[n+3]*w4<92)continue;
            if(mat===6){
              const micro=.83+.24*green/255;
              const nx=c[10]+(a[10]-c[10])*A+(b[10]-c[10])*B,ny=c[11]+(a[11]-c[11])*A+(b[11]-c[11])*B,nz=c[12]+(a[12]-c[12])*A+(b[12]-c[12])*B;
              const ni=1/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1),rx=(2*(x+.5)/w-1)/cam.fx,ry=(1-2*(y+.5)/h)/cam.fy;
              const vi=1/Math.sqrt(1+rx*rx+ry*ry),vx=-(cam.f[0]+cam.right[0]*rx+cam.up[0]*ry)*vi,vy=-(cam.f[1]+cam.right[1]*rx+cam.up[1]*ry)*vi,vz=-(cam.f[2]+cam.right[2]*rx+cam.up[2]*ry)*vi;
              const hx=vx+cam.sun[0],hy=vy+cam.sun[1],hz=vz+cam.sun[2],hi=1/(Math.sqrt(hx*hx+hy*hy+hz*hz)||1);
              const pearl=c[14]>1.5,matte=!pearl&&c[14]>.5;
              const highlight=Math.max(0,(nx*hx+ny*hy+nz*hz)*ni*hi);
              const gloss=Math.pow(highlight,matte?14:pearl?75:57)*(85+cam.rain*65)*(.26+.74*cam.weather.light)*(matte?.21:pearl?1.42:1);
              const incidence=1-Math.max(0,(nx*vx+ny*vy+nz*vz)*ni);
              const rim=(matte?4:pearl?39:17)*incidence**3;
              R=R*micro+gloss+rim*.74+4;G=G*micro+gloss*.92+rim*.89+5;L=L*micro+gloss*.76+rim+4;
              if(pearl){
                const hue=incidence*8.6,strength=incidence*(13+34*incidence);
                R+=strength*(1+Math.cos(hue));G+=strength*(1+Math.cos(hue+2.094));L+=strength*(1+Math.cos(hue+4.189));
              }
            }else if(mat===26){
              const facet=green/255;
              let sr=.942*facet+.007,sg=1.004*facet+.004,sb=Math.max(0,1.095*facet-.026);
              if(terrain&&mat===2){
                const d=terrain.data,ss=terrain.size,sm=terrain.mask,C=1-A-B;
                const ix=Math.floor((a[10]*za*A+b[10]*zb*B+c[10]*zc*C)*ss/z)&sm;
                const iy=Math.floor((a[11]*za*A+b[11]*zb*B+c[11]*zc*C)*ss/z)&sm;
                const k=4*(iy*ss+ix),f=clip((a[14]*za*A+b[14]*zb*B+c[14]*zc*C)/z,0,1);
                const t=skyEase(.025,.975,f+f*(1-f)*(d[k+1]/255-.26));
                sr+=(d[k]/255-sr)*t;sg+=(d[k+1]/255-sg)*t;sb+=(d[k+2]/255-sb)*t;
              }else if(terrain){
                const x=clip((c[14]*zc+(a[14]*za-c[14]*zc)*A+(b[14]*zb-c[14]*zc)*B)/z,0,1);
                const f=clip((x+(facet-.34)*2.92*x*(1-x)-.04)/.92,0,1),t=1-f*f*(3-2*f);
                sr+=(terrain.data[k]/255-sr)*t;sg+=(terrain.data[k+1]/255-sg)*t;sb+=(terrain.data[k+2]/255-sb)*t;
              }
              R*=sr;G*=sg;L*=sb;
            }else if(bark){const detail=.47+Math.min(1,green/112)*1.01;R*=detail;G*=detail;L*=detail}
            else{
              let sr=(tex[k]*w1+tex[j]*w2+tex[m]*w3+tex[n]*w4)/255,sg=green/255,
                sb=(tex[k+2]*w1+tex[j+2]*w2+tex[m+2]*w3+tex[n+2]*w4)/255;
              if(terrain){
                const d=terrain.data,ss=terrain.size,sm=terrain.mask,ix=Math.floor(uf/size*ss*3.1),iy=Math.floor(vf/size*ss*3.1);
                const k=((ix&sm)+(iy&sm)*ss)*4;
                const f=clip(c[14]+blendA*A+blendB*B,0,1),t=f*f*(3-2*f);
                const lift=(mat-13)%4===1?1.055:1.02;
                sr+=(d[k]*lift/255-sr)*t;sg+=(d[k+1]*lift/255-sg)*t;sb+=(d[k+2]*lift/255-sb)*t;
              }
              R*=sr;G*=sg;L*=sb;
            }
            if(mat!==6 && mat!==10 && mat!==11){
              const ss=shadowMip.size,sm=shadowMip.mask,ix=Math.floor((spanU+sau*A+sbu*B)*ss/z)&sm,iy=Math.floor((spanV+sav*A+sbv*B)*ss/z)&sm;
              const cast=shadowData[(ix+iy*ss)*4]/255,amount=(1-cam.rain*.65)*(1-clip(cam.weather.aridity??0,0,1));
              // Gentle transmission in the blue channel, more cut in the warm direct light.
              R*=1+(cast*.29-.24)*amount;G*=1+(cast*.25-.20)*amount;L*=1+(cast*.20-.17)*amount;
            }
          }
          if(mat===5){
            const fi=(Math.floor((uz+au*A+bu*B)*128/z)&127)+128*(Math.floor((vz+av*A+bv*B)*128/z)&127);
            const ripple=(this.flow[fi]-111)*Math.min(.13,z*1.7);
            R=R*.91+6+ripple;G=G*.94+8+ripple;L=L*.93+5+ripple*.91;
          }else if(mat===8)opacity*=clip((uz+au*A+bu*B)/z,0,1);
          if(film){
            const sm=shadowMip.mask,ss=shadowMip.size;
            const tx=Math.floor((ru+rau*A+rbu*B)*ss/z)&sm,ty=Math.floor((rv+rav*A+rbv*B)*ss/z)&sm;
            const canopy=shadowData[(ty*ss+tx)*4+1]/255,opening=clip((canopy-.45)/.55,0,1);
            const wet=cam.ground,weight=(c[12]+ca*A+cb*B)*(.52+.48*canopy)*(mat===2?wet*.29:.93);
            R+=((18+opening*(86+wet*30))*(1-.58*night)-R)*weight;
            G+=((28+opening*(90+wet*30))*(1-.44*night)-G)*weight;
            L+=((24+opening*(84+wet*37))*(1-.23*night)-L)*weight;
          }
          if(grove&&!shadow&&(!transparent||state.presentation)&&mat!==8&&mat!==12&&z>.015){
            const pu=(spanU+sau*A+sbu*B)/z,pv=(spanV+sav*A+sbv*B)/z;
            const visible=shadeAt(grove,pu/.045,pv/.045,woodShade), soft=.64+.36*visible;
            const direct=glow*visible*(.14+.23*visible);
            const cool=(1-visible)*(1-cam.rain*.7);
            R*=soft+direct-.055*cool;G*=soft+.94*direct;L*=soft+.82*direct+.049*cool;
          }
          if(transparent){
            const old=pixels[index],keep=1-opacity;R=R*opacity+(old&255)*keep;G=G*opacity+((old>>>8)&255)*keep;L=L*opacity+((old>>>16)&255)*keep;
          }else zbuf[index]=z;
          pixels[index]=0xff000000|(Math.min(255,L)<<16)|(Math.min(255,G)<<8)|Math.min(255,R);
        }
      }
    }
    _cpuEnd(){
      this.brush.putImageData(this.cpuImage,0,0);this.context.imageSmoothingEnabled=true;
      this.context.imageSmoothingQuality='high';
      this.context.drawImage(this.soft,0,0,this.canvas.width,this.canvas.height);
      const dt=performance.now()-this.start;this.load+=.09*(dt-this.load);this.samples++;
      if(this.samples-this.lastResize>35 && this.load>33 && this.pixelBudget>320){
        this.pixelBudget=Math.max(320,this.pixelBudget-48);this.lastResize=this.samples;
      }else if(this.samples-this.lastResize>145 && this.load<14 && this.pixelBudget<600){
        this.pixelBudget=Math.min(600,this.pixelBudget+32);this.lastResize=this.samples;
      }
    }
  }
  globalThis.UMesh=UMesh;globalThis.UDevice=UDevice;
})();
