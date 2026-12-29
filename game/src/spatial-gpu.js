// The render graph, geometry processing, camera, lighting and draw ranges
// run in Blood. GLSL executes on the GPU. This adapter hands browser image
// sources, compiled programs, resident meshes and timers to the device.
globalThis.UBRenderPass=(()=>{
  'use strict';
  // Resolve a workshop colour once per landscape or edited swatch.
  const ridgeColors=[];
  function ridgeTint(id){
    const hex=U_SCENES[id].ridgeTint;
    if(ridgeColors[id]?.hex!==hex)ridgeColors[id]={hex,color:uPigment(hex)};
    return ridgeColors[id].color;
  }
  const depthVertex=`
  precision highp float;
  in vec3 pos;
  in vec2 uv;
  in float material;
  uniform bool instanced;
  in mat3 iModel;
  in vec3 iOffset;
  uniform mat3 model,lightFrame;
  uniform vec3 offset,lightCenter;
  out vec2 tex;
  out vec2 materialInfo;
  ${globalThis.ubMaterialParts}
  ${globalThis.ubLivingVerts||'vec3 livingPosition(vec3 p,inout vec3 n,float m,vec2 v,vec3 o){return p;}'}
  void main(){
    vec3 localNormal=vec3(0.,1.,0.);
    vec3 anchor=instanced?iOffset:offset;
    vec3 castPoint=livingPosition(pos,localNormal,material,uv,anchor);
    vec3 q=lightFrame*(((instanced?iModel:model)*castPoint+anchor)-lightCenter);
    gl_Position=vec4(q*2.,1.);
    materialInfo=materialParts(material);tex=uv;
    #ifdef UB_SPRAYS
      if(material>=42.&&material<43.)tex*=vec2(.5,1./3.);
    #endif
  }`;
  // Closed surfaces need no fragment work for a depth-only draw. Keep the
  // same vertex program so the light and view still agree on moving geometry.
  const solidDepth=`
  precision highp float;
  out vec4 pixel;
  void main(){pixel=vec4(1.);}`;
  const depthFragment=`
  precision highp float;
  in vec2 tex;
  in vec2 materialInfo;
  uniform sampler2D foliage,fallenLeaves;
  ${globalThis.ubSceneCoverage}
  out vec4 pixel;
  void main(){
    if(uncovered())discard;
    float mat=mod(floor(materialInfo.x+.5),32.);
    // Sand slopes receive the shadows of plants and rocks. Their own broad
    // penumbra is resolved from the continuous terrain normals. A stretched
    // triangle facing away from the key would otherwise shadow its whole cell.
    if(mat==31.&&materialInfo.y<.157)discard;
    if((mat>7.5&&mat<8.5)||(mat>11.5&&mat<12.5)||(mat>28.5&&mat<29.5))discard;
    if(mat>9.5&&mat<11.5){
      float a=mat<10.5?texture(foliage,tex).a:texture(fallenLeaves,tex).a;
      if(a<.42)discard;
    }
    pixel=vec4(1.);
  }`;
  // Test visibility before the expensive wet, shaded and lit surface pass.
  // Alpha-to-coverage and leaf silhouettes must agree in both passes.
  const viewDepth=`
  precision highp float;
  in vec2 tc;
  in vec2 materialInfo;
  uniform sampler2D foliage,fallenLeaves;
  uniform float opacity;
  ${globalThis.ubSceneCoverage}
  out vec4 pixel;
  void main(){
    if(uncovered())discard;
    float mat=mod(floor(materialInfo.x+.5),32.);
    float a=1.;
    if(mat>9.5&&mat<11.5){
      a=mat<10.5?texture(foliage,tc).a:texture(fallenLeaves,tc).a;
      #ifdef LEAF_COVERAGE
        a=smoothstep(.135,.62,a);
        if(a<.01)discard;
      #else
        if(a<.36)discard;
        a=1.;
      #endif
    }
    pixel=vec4(0.,0.,0.,a*opacity);
  }`;
  // Keep the projection, depth reconstruction and filter kernels in live
  // scene coordinates. Only texture lookups address the larger backing store.
  function setBounds(b,width,height,capacityW,capacityH){
    b[0]=width/capacityW;b[1]=height/capacityH;b[2]=.5/capacityW;b[3]=.5/capacityH;
  }
  const screenSource=`
    precision highp float;
    uniform sampler2D colorMap;
    uniform vec4 bounds;
    in vec2 view;
    out vec4 pixel;
    vec2 storageUV(vec2 uv,vec4 rect){
      return clamp(uv*rect.xy,rect.zw,rect.xy-rect.zw);
    }
    vec3 sceneColor(vec2 uv){return texture(colorMap,storageUV(uv,bounds)).rgb;}`;
  const presentFragment=`${screenSource}
    void main(){pixel=vec4(sceneColor(view*.5+.5),1.);}`;
  // Threshold in scene colour before a separable blur on a sixth-resolution
  // buffer. Only bright reflected light and emissive paint reach this pass.
  const gleamFragment=`
    ${screenSource}
    uniform vec2 spread;
    uniform float extractLight;
    vec3 bright(vec2 uv){
      vec3 c=sceneColor(uv);
      float peak=max(max(c.r,c.g),c.b);
      float y=dot(c,vec3(.243,.671,.086));
      return c*c*smoothstep(.57,.98,.61*peak+.39*y);
    }
    void main(){
      vec2 uv=view*.5+.5;
      if(extractLight>.5){
        vec2 d=spread;
        vec3 a=bright(uv+vec2(-d.x,d.y))+bright(uv+d);
        vec3 b=bright(uv-d)+bright(uv+vec2(d.x,-d.y));
        pixel=vec4((a+b+bright(uv))*.2,1.);
      }else{
        vec3 c=sceneColor(uv)*.227027;
        c+=(sceneColor(uv+1.384615*spread)+sceneColor(uv-1.384615*spread))*.316216;
        c+=(sceneColor(uv+3.230769*spread)+sceneColor(uv-3.230769*spread))*.070270;
        pixel=vec4(c,1.);
      }
    }`;
  // Reconstruct nearby surfaces from scene depth. Ambient occlusion stays
  // local to the same metre of track so an overlapping distant branch cannot
  // darken the sky or leave a trail behind the moving ball.
  const finalFragment=`
    ${screenSource}
    uniform highp sampler2D zMap;
    uniform sampler2D gleamMap;
    uniform vec4 gleamBounds;
    uniform vec4 finishArt;
    uniform vec4 projection;
    uniform vec2 stepUV;
    uniform float sharpen;
    vec3 surface(vec2 p){
      float z=projection.w/(texture(zMap,storageUV(p,bounds)).r*2.-1.-projection.z);
      return vec3((p*2.-1.)/projection.xy,1.)*z;
    }
    vec3 tangent(vec3 a,vec3 b){return abs(a.z)<abs(b.z)?a:b;}
    float proximity(vec2 uv){
      vec3 p=surface(uv);
      if(p.z>32.)return 1.;
      vec2 x=vec2(stepUV.x,0.),y=vec2(0.,stepUV.y);
      vec3 dx=tangent(p-surface(uv-x),surface(uv+x)-p);
      vec3 dy=tangent(p-surface(uv-y),surface(uv+y)-p);
      vec3 raw=cross(dy,dx);
      vec3 n=raw*inversesqrt(max(1.e-16,dot(raw,raw)));
      float occlusion=0.;
      vec2 reach=.5*projection.xy/p.z;
      // Two interleaved rings, fixed in screen space to avoid temporal noise.
      vec2 dir=vec2(.966,.259);
      for(int i=0;i<12;i++){
        float radius=(i%2==0)?.103:.33;
        vec2 deltaUV=dir*min(reach*radius,stepUV*28.);
        vec3 delta=surface(uv+deltaUV)-p;
        float len=max(.001,length(delta));
        float w=1.-smoothstep(.087,.64,len);
        occlusion+=max(0.,dot(n,delta)/len-.10)*w;
        dir=mat2(.8660254,.5,-.5,.8660254)*dir;
      }
      return 1.-min(.28,occlusion*.096)*(1.-smoothstep(16.,32.,p.z));
    }
    float light(vec3 c){return dot(c,vec3(.299,.587,.114));}
    // Approximate a Catmull-Rom reconstruction in five filtered reads.
    // Combine the positive centre taps, omit the four low-weight corners
    // and normalize the kernel. Clamp overshoot at the edge of the ball.
    vec3 reconstruct(vec2 uv){
      vec2 f=fract(uv/stepUV-.5),r=1.-f;
      vec2 a=.5*f*r*r,b=.5*r*f*f,core=1.+a+b;
      vec2 second=f*(.5+f*(2.-1.5*f));
      vec2 middle=uv+stepUV*(second/core-f);
      vec2 start=uv-stepUV*(1.+f),end=uv+stepUV*(2.-f);
      vec3 c=sceneColor(middle);
      vec3 l=sceneColor(vec2(start.x,middle.y));
      vec3 h=sceneColor(vec2(end.x,middle.y));
      vec3 u=sceneColor(vec2(middle.x,start.y));
      vec3 v=sceneColor(vec2(middle.x,end.y));
      vec3 lift=core.y*(a.x*(c-l)+b.x*(c-h))+core.x*(a.y*(c-u)+b.y*(c-v));
      lift/=1.-(a.x+b.x)*(a.y+b.y);
      vec3 detail=c-.25*(l+h+u+v);
      lift+=detail*sharpen*.43;
      return c+clamp(lift,vec3(-.052),vec3(.052));
    }
    vec3 resolveEdges(vec2 uv){
      vec3 center=sceneColor(uv);
      vec2 d=stepUV*.85;
      float nw=light(sceneColor(uv+vec2(-d.x,d.y)));
      float ne=light(sceneColor(uv+d));
      float sw=light(sceneColor(uv-d));
      float se=light(sceneColor(uv+vec2(d.x,-d.y)));
      float lo=min(min(nw,ne),min(sw,se)),hi=max(max(nw,ne),max(sw,se));
      float range=hi-lo;
      if(sharpen>0.&&range<.21){
        // Keep the native edge filter along hard foreground silhouettes.
        center=mix(reconstruct(uv),center,smoothstep(.04,.21,range));
      }
      if(range<max(.044,hi*.14)){
        // Suppress isolated high-frequency mineral sparkles at a silhouette.
        float peak=abs(light(center)-.25*(nw+ne+sw+se));
        if(finishArt.x>.0&&peak>.31)return mix(center,sceneColor(uv+d*.55),.15);
        return center;
      }
      // Follow the edge tangent. Limit the filter to two pixels and reject
      // samples that cross the local contrast envelope (e.g. fine leaf tips).
      vec2 direction=vec2(sw+se-nw-ne,nw+sw-ne-se);
      vec2 tap=stepUV*clamp(direction/(min(abs(direction.x),abs(direction.y))+.038),-2.,2.);
      vec3 a=.5*(sceneColor(uv+tap*.25)+sceneColor(uv-tap*.25));
      vec3 b=.5*a+.25*(sceneColor(uv+tap*.68)+sceneColor(uv-tap*.68));
      float l=light(b);
      return mix(center,(l<lo||l>hi)?a:b,.63*smoothstep(.04,.18,range));
    }
    void main(){
      vec2 uv=view*.5+.5;
      vec3 color=resolveEdges(uv)*proximity(uv);
      if(finishArt.x>0.){
        vec3 halo=texture(gleamMap,storageUV(uv,gleamBounds)).rgb;
        color+=halo*(1.-color)*finishArt.x;
        // A soft toe keeps the edge of the riding surface legible at night.
        float luma=light(color);
        float toe=(1.-smoothstep(.045,.35,luma))*finishArt.y;
        float clear=(1.-finishArt.z)*(1.-finishArt.y);
        // Preserve the diffuse toe and snow detail while separating
        // neighbouring mid-tones. The shoulder rolls off at both ends.
        color+=color*(1.-color)*(color-.43)*(.33*clear);
        color=mix(color,vec3(luma),.037*finishArt.z-.041*clear);
        color+=vec3(.007,.015,.022)*toe;
        color*=1.-.045*smoothstep(.42,1.52,dot(view,view))*finishArt.w;
      }
      pixel=vec4(color,1.);
    }`;
  const uniforms=values=>Object.fromEntries(Object.entries(values).map(([k,value])=>[k,{value}]));
  function update(u,data){for(const key in data)u[key].value=data[key]}
  const vert=s=>s.replace(/attribute /g,'in ').replace(/varying /g,'out ');
  const frag=s=>s.replace(/varying /g,'in ').replace(/texture2D\(/g,'texture(')
    .replace('precision highp float;','precision highp float;\nout vec4 pixel;')
    .replace(/gl_FragColor/g,'pixel');


  class SceneScale {
    constructor(gl){
      this.gl=gl;this.ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
      this.state=UBlood.block(10);this.reset();
    }
    reset(){
      if(this.pending)this.gl.deleteQuery(this.pending);
      this.pending=null;this.scale=1;this.wait=6;this.frames=0;
      const s=this.state.view();s.fill(0);s[0]=1;
    }
    get settling(){return this.enabled&&(this.frames<40||this.wait>6)}
    resize(w,h,riding){
      const g=this.gl,ext=this.ext;
      this.enabled=!!ext&&!!riding&&Math.min(w,h)>600;
      if(!this.enabled){this.reset();return 1}
      this.frames++;
      let elapsed=0;
      if(this.pending&&g.getQueryParameter(this.pending,g.QUERY_RESULT_AVAILABLE)){
        elapsed=g.getParameter(ext.GPU_DISJOINT_EXT)?-1:g.getQueryParameter(this.pending,g.QUERY_RESULT)/1e6;
        g.deleteQuery(this.pending);this.pending=null;
      }
      const s=this.state;
      this.scale=UBlood.check(UBlood.e.ub_scale(s.p,s.n,Math.min(w,h),elapsed));
      if(s.view()[3])this.wait=s.view()[3];
      return this.scale;
    }
    begin(){
      if(!this.enabled||--this.wait>0||this.pending)return false;
      const g=this.gl,q=g.createQuery();
      if(!q){this.ext=null;return false;}
      g.beginQuery(this.ext.TIME_ELAPSED_EXT,q);
      this.pending=q;this.wait=6;
      return true;
    }
    end(){this.gl.endQuery(this.ext.TIME_ELAPSED_EXT)}
    dispose(){this.reset();this.state.dispose()}
  }

  const valid=id=>Number.isInteger(id)&&id>=0&&id<17;
  // Both startup paths must compile the exact same material variants.
  function materialPrograms(r,source,garden,surveyed){
    const foliage=garden?{UB_SPRAYS:1}:{};
    const vs=vert(source.VERT),fs=frag(source.FRAG);
    const options={UB_QUALITY:1,...foliage,...(r.textureSlots>=(surveyed?16:11)?{UB_NOISE_TILE:1}:{}),
      ...(surveyed?{UB_SURVEY:1}:{}),...(r.samples>1?{LEAF_COVERAGE:1}:{})};
    const color=(key,extra)=>r.compile(key,vs,fs,{...options,...extra});
    const panMaterial=()=>color('salt crust',{UB_PAN:1,UB_NO_ROCK:1,UB_NO_REEF:1,UB_NO_ECOLOGY:1,UB_HOME:16});
    const preset=(id,companion=null)=>{
      const flags={UB_HOME:id};
      let omit=0;
      if(id<14){flags.UB_NO_DESERT=1;omit|=1<<31}
      if(id!==13){flags.UB_NO_REEF=1;omit|=7<<27}
      if(id===0||id>=14){flags.UB_NO_ECOLOGY=1;omit|=4095<<13}
      if(id===0)flags.UB_NO_ROCK=1;
      // A single colour program can represent the frontier and its
      // successor. Prune only features absent from both. The fast ground
      // and canopy passes are still exact specialisations of the first.
      const pair=valid(companion)&&companion!==id;
      const paint=pair?{UB_FIRST:id,UB_NEXT:companion}:flags;
      let pairOmit=0;
      if(pair){
        if(id<14&&companion<14){paint.UB_NO_DESERT=1;pairOmit|=1<<31}
        if(id!==13&&companion!==13){paint.UB_NO_REEF=1;pairOmit|=7<<27}
        if(id>=14&&companion>=14){paint.UB_NO_ECOLOGY=1;pairOmit|=4095<<13}
      }
      const set={home:id,companion:pair?companion:null,pairOmit,omit,
        local:color('biome '+id,paint),ground:null,scenery:null};
      if(id!==16){
        set.scenery=color('foliage '+id,{...flags,UB_SCENERY:1,UB_NO_ECOLOGY:1,UB_NO_DESERT:1});
        set.ground=color('terrain '+id,{...flags,UB_GROUND:1,...(id?{UB_EARTH:1}:{})});
      }
      return set;
    };
    return {foliage,vs,options,color,panMaterial,preset};
  }

  class RenderPass {
    static prime(gl,source,id,garden,scans,upcoming){
      if(!valid(id))return null;
      const api=UBGPU.Device.forParallelCompile(gl);
      if(!api)return null;
      try{
        const surveyed=scans&&api.textureSlots>=15;
        const material=materialPrograms(api,source,garden,surveyed);
        const region=material.preset(id,upcoming),pan=id===16||upcoming===16?material.panMaterial():null;
        // Submit now, but defer status checks and reflection to programsReady.
        gl.flush();
        return {api,material,region,pan,garden,surveyed};
      }catch(error){api.dispose();throw error}
    }
    constructor(d,source,primed){
      this.gl=d.gl;this.canvas=d.canvas;
      this.api=primed?.api??new UBGPU.Device(d.gl);
      try{this.init(d,source,primed)}
      catch(err){this.dispose();throw err}
    }
    init(d,source,primed){
      const r=this.api;
      this.serial=0;this.commands=[];this.casters=[];this.farCasters=[];this.translucent=[];
      this.clipped=[];this.clippedLight=[];this.clippedBlend=[];this.grouped=[];
      this.ops=UBlood.block(4); // Eight 32-bit pass IDs
      const small=this.small=UBlood.small;
      const maps={},garden=d.textures.garden;
      for(const [i,name] of ['wood','bark','floorMap','patina','foliage','canopyMap','fallenLeaves'].entries()){
        maps[name]=r.texture(i===4&&garden?garden:d.textures[i],{repeat:true,mips:true,aniso:i===3||i===4&&garden?1:small?4:8});
      }
      const scans=Object.entries(d.textures.detail||{});
      const surveyed=scans.length===5&&scans.every(([,im])=>im)&&r.textureSlots>=15;
      // Embedded assets are only hints until the optional images decode.
      if(primed&&(primed.region.home!==d.initialBiome||primed.garden!==!!garden||primed.surveyed!==surveyed)){
        this.releaseRegion(primed.region);primed.pan?.dispose();primed=null;
      }
      const {foliage,vs,options,color,panMaterial,preset}=primed?.material??materialPrograms(r,source,garden,surveyed);
      if(surveyed)for(const [name,image] of scans)maps[name]=r.texture(image,{repeat:true,mips:true,aniso:small?2:4,flip:true});
      maps.groveMap=r.texture(new Uint8Array(128*128*4).fill(255),{width:128,height:128});
      if(options.UB_NOISE_TILE)
        maps.noiseAtlas=r.texture(UBRender.noise(d.cloudData),{width:256,height:256,repeat:true,mips:true});
      this.cloud=r.texture(d.cloudData,{width:128,height:128,repeat:true});
      this.maps=maps;
      // Two squares in one depth texture leave the material sampler budget
      // intact. Retry at the phone size if a large framebuffer cannot fit.
      this.target=r.target('light');
      const allocate=(near,far)=>{
        this.target.size(near+far,near);
        this.res=near;this.farRes=far;
      };
      const size=small||r.maxTextureSize<3072?1024:2048;
      try{allocate(size,size/2)}
      catch(err){
        try{
          if(size===1024)throw err;
          allocate(1024,512);
        }catch(_){allocate(1024,0)}
      }
      const depth=this.target.depth,width=this.res+this.farRes;
      const shadowAtlas=[this.res/width,this.farRes/width,this.farRes/this.res,this.farRes?1/this.farRes:0];
      this.lightSnap=new Float32Array(2);this.farSnap=new Float32Array(2);
      this.frame=new Float32Array(9);this.center=[0,0,0];
      this.farFrame=new Float32Array(9);this.farCenter=[0,0,0];
      const u=this.params=uniforms({...maps,reflectionSky:this.cloud,instanced:false,model:null,normalMat:null,offset:null,tint:null,eye:null,right:null,up:null,
        forward:null,sun:null,projection:null,opacity:1,lodWeight:1,shadow:0,waterPatch:[0,0,0,0],time:0,inside:0,rain:0,
        groundWet:0,opening:0,marine:null,ambientTone:null,keyTone:null,lightingPhase:null,desertLight:0,
        keyLight:null,ambientLight:null,bedLight:null,fillLight:null,horizonLight:null,zenithLight:null,lampLight:null,
        poolHorizon:null,poolZenith:null,groveTile:null,shadeFocus:null,floodTile:null,lightDepth:depth,lightFrame:this.frame,
        farLightCenter:this.farCenter,farLightFrame:this.farFrame,farLightSnap:this.farSnap,shadowAtlas,
        lightCenter:this.center,lightSnap:this.lightSnap,shadowStep:0,shadowAspect:0,breeze:null,contactBall:null,trailInk:null,beading:0,ecology:null,climateA:null,climateB:null,realmLight:null,cloudDeck:null,
        realmBed:null,realmEdge:null,realmFilm:null,realmAccent:null,realmHaze:null,realmFill:null,
        bounceLow:new Float32Array(4),bounceHigh:new Float32Array(4),directColor:new Float32Array(4),
        airColor:new Float32Array(4),rayColor:new Float32Array(4),glowPoint:null,glowTint:null});
      const coverage=r.samples>1;
      const screen=vert(source.SKYV);
      this.depthMat=r.compile('sun masks',depthVertex,depthFragment,foliage);
      this.solidLight=r.compile('sun depth',depthVertex,solidDepth,foliage);
      this.preZ=r.compile('view masks',vs,viewDepth,options);
      this.solidView=r.compile('view depth',vs,solidDepth,options);
      this.panMaterial=panMaterial;
      if(d.textures.ranges)this.horizon=r.texture(d.textures.ranges);
      this.skyU=uniforms({eventSky:null,salar:null,horizonMap:this.horizon||this.cloud,rangeRows:null,foothills:null,skyWeather:null,skyArt:null,skyBeam:null,skyRanges:null,skyGrade:0,cloudDeck:null,right:null,up:null,forward:null,sun:null,moon:null,sunTint:null,horizon:null,zenith:null,mist:null,
        cloudBase:null,cloudRim:null,marine:null,marineEye:null,lens:null,rain:0,inside:0,time:0,opening:0,clouds:0,night:0,solar:0,lunar:0,cloudMap:this.cloud});
      u.horizonMap=this.skyU.horizonMap;u.salar=this.skyU.salar;
      this.sky=r.compile('sky',screen,frag(source.SKYF));
      this.present=r.compile('adaptive resolve',screen,presentFragment);
      this.presentU=uniforms({colorMap:null,bounds:new Float32Array(4)});
      if(!small&&coverage&&r.maxSamples>=2){
        this.scaleControl=new SceneScale(this.gl);
        this.beauty=r.target('scene',Math.min(4,r.maxSamples));
        this.gleam=[r.target('bloom'),r.target('bloom')];
        this.gleamU=uniforms({colorMap:null,bounds:null,spread:[0,0],extractLight:0});
        this.blur=r.compile('bloom',screen,gleamFragment);
        this.postU=uniforms({colorMap:null,zMap:null,projection:null,stepUV:null,sharpen:0,gleamMap:null,
          bounds:new Float32Array(4),gleamBounds:new Float32Array(4),finishArt:[0,0,0,0]});
        this.post=r.compile('resolve',screen,finalFragment);
      }
      // Share a single shader program between blended, ordinary and
      // depth-equal draws. Only GL state differs for these variants.
      this.general=()=>this.opaque??=color('all biomes');
      this.zeroPool=[0,0,0,0];
      const id=d.initialBiome;
      if(valid(id)){
        this.regions=new Map([[id,primed?.region??preset(id)]]);
        Object.assign(this,this.regions.get(id));
        this.warmRegions=()=>{
          this.warmRegions=null;
          this.preparingRegions=r.ready([this.general()]).then(()=>{this.preparingRegions=null});
        };
        this.prepareRegion=next=>{
          if(!valid(next)||this.regions.has(next)||this.loading||this.failedRegion===next)return;
          this.warmRegions?.();
          if(this.preparingRegions)return;
          for(const [key,set] of this.regions)if(key!==this.home){
            this.releaseRegion(set);this.regions.delete(key);
          }
          const set=preset(next);
          this.loading=r.ready([set.local,set.scenery,set.ground]).then(ok=>{
            this.loading=null;
            if(ok&&!this.retired)this.regions.set(next,set);
            else{this.failedRegion=next;this.releaseRegion(set)}
          });
        };
      }
      if(id===16||this.companion===16)this.pan=primed?.pan??this.panMaterial();
      r.targetPass(null);
      this.programsReady=r.ready([this.local||this.general(),this.scenery,this.ground,this.sky,this.depthMat,this.solidLight,
        this.preZ,this.solidView,this.pan,this.blur,this.post,this.present]);
    }
    releaseRegion(set){for(const key of ['local','scenery','ground'])set[key]?.dispose()}
    upload(h){
      h.geometry=new UBGPU.Geometry(h);
      if(h.panCount&&!this.pan){
        this.pan=this.panMaterial();
        if(this.api.parallel)this.api.ready([this.pan]);
      }
      if(h.materials&(this.companion==null?this.omit:this.pairOmit))this.warmRegions?.();
    }
    begin(w,h,c,grove,riding,sceneW=w,sceneH=h){
      if(this.canvas.width!==w)this.canvas.width=w;
      if(this.canvas.height!==h)this.canvas.height=h;
      this.serial++;this.view=c;
      this.usePost=!!this.beauty&&w*h<=3200000;
      const scale=this.scaleControl?.resize(sceneW,sceneH,this.usePost&&riding)??1;
      if(this.usePost){
        try{
          const width=Math.round(sceneW*scale),height=Math.round(sceneH*scale);
          const bw=Math.ceil(width/6),bh=Math.ceil(height/6),gw=Math.ceil(w/6),gh=Math.ceil(h/6);
          this.beauty.size(width,height,w,h);
          for(const target of this.gleam)target.size(bw,bh,gw,gh);
          setBounds(this.postU.bounds.value,width,height,w,h);
          setBounds(this.postU.gleamBounds.value,bw,bh,gw,gh);
          update(this.postU,{colorMap:this.beauty.color,zMap:this.beauty.depth,gleamMap:this.gleam[0].color,
            sharpen:1.35*(1-scale),stepUV:[1/width,1/height]});
        }catch(error){
          console.warn('Underbough: using direct antialiasing',error);
          this.usePost=false;this.beauty.dispose();this.beauty=null;
          for(const target of this.gleam)target.dispose();
        }
      }
      this.sceneWidth=this.usePost?this.beauty.width:sceneW;
      this.sceneHeight=this.usePost?this.beauty.height:sceneH;
      this.reduced=!this.usePost&&(sceneW<w||sceneH<h);
      if(this.reduced){
        // A single colour texture survives every downshift and recovery on
        // this display. Neither shadow tile nor the canvas is reallocated.
        const {colorMap,bounds}=this.presentU;
        if(this.presentW!==w||this.presentH!==h){
          if(colorMap.value)this.api.freeTexture(colorMap.value);
          colorMap.value=this.api.texture(null,{width:w,height:h,opaque:true});
          this.presentW=w;this.presentH=h;
        }
        setBounds(bounds.value,sceneW,sceneH,w,h);
      }
      this.commands.length=this.translucent.length=this.casters.length=this.farCasters.length=0;
      const u=this.params,l=c.weather;
      if(grove!==this.grove){
        this.grove=grove;
        if(grove)this.api.updateTexture(this.maps.groveMap,128,grove.packed);
      }
      const art=l.world,neutral=[0,0,0];
      this.crossing=false;
      if(this.regions&&art){
        if(art.a===art.b&&this.home!==art.a&&this.regions.has(art.a))Object.assign(this,this.regions.get(art.a));
        // A driver without background compilation can block on all three
        // optional variants. The shared program already covers the full ride.
        this.crossing=this.companion!=null&&(art.a===this.home||art.a===this.companion)&&
          (art.b===this.home||art.b===this.companion)&&
          (!c.marine[0]||this.home===13||this.companion===13);
        if(!this.crossing&&art.b!==this.home&&(!riding||this.api.parallel))this.prepareRegion(art.b);
      }
      this.panView=art?.a===16&&art.b===16&&!art.canopy&&c.marine[0]===0;
      this.atHome=!!this.local&&(!art||(art.a===this.home&&art.b===this.home))&&(this.home===13||c.marine[0]===0);
      const climates=art?[art.mist,art.storm,art.dust,art.frost]:[0,0,0,0];
      if(this.usePost){
        const power=art?.shimmer??0;
        this.postU.finishArt.value=art?[.081+.136*power+.043*c.marine[0]+l.night*.049,
          l.night,art.storm,.52+l.night*.48]:[0,0,0,0];
      }
      const deck=art?.deck??[0,0,1,0];
      const drift=(l.cloudTime??c.time)*(art ? .72+.48*art.wind : 1);
      const cloudDeck=[deck[0]+drift*.00088,deck[1]-drift*.00054,deck[2],deck[3]];
      update(u,{cloudDeck,contactBall:l.contact??[0,0,0,0],trailInk:l.ink??[0,0,0,0],beading:l.beading??0,breeze:[art?.wind??0,art&&!l.reduced?1:0],
        ecology:art?[art.a,art.b,art.t,1]:[0,0,0,0],
        climateA:art?[art.direct,art.softness,art.canopy,art.wind]:[1,0,0,0],
        climateB:climates,realmLight:[art?.gloss??0,art?.shimmer??0,c.clouds,this.small?1:0],
        glowPoint:art?.lamp?.position??this.zeroPool,glowTint:art?.lamp?.color??neutral,
        realmBed:art?.bed??neutral,realmEdge:art?.edge??neutral,realmFilm:art?.film??neutral,
        realmAccent:art?.accent??neutral,realmHaze:art?.haze??neutral,realmFill:art?.fill??neutral});
      update(u,{eye:c.eye,right:c.right,up:c.up,forward:c.f,sun:c.sun,marine:c.marine,
        projection:c.gpuView.slice(45,49),opening:c.opening,rain:c.rain,
        time:c.time,inside:c.inside,groundWet:c.ground,ambientTone:l.ambient,keyTone:l.key,
        lightingPhase:[l.light,l.night],desertLight:Math.min(1,Math.max(0,l.aridity||0)),
        poolHorizon:l.horizon,poolZenith:l.zenith,shadeFocus:grove?.focus??this.zeroPool,
        floodTile:grove?.floodTile??this.zeroPool,groveTile:[grove?.x||0,grove?.z||0,1/96,grove?1:0]});
      UBRender.radiance(u);
      const relief=art?U_SCENES[art.a].height*(1-art.t)+U_SCENES[art.b].height*art.t:0;
      const coast=id=>id===9||id===12?1:0;
      const peaks=id=>id===3?.95:id===7?1:0;
      const skyRanges=art?[relief,coast(art.a)*(1-art.t)+coast(art.b)*art.t,peaks(art.a)*(1-art.t)+peaks(art.b)*art.t,l.aridity||0]:this.zeroPool;
      const trail=c.grove?.route,skyGrade=trail?trail.pitch+trail.step/trail.period:.27;
      const salt=art&&this.horizon?+(art.a===16)*(1-art.t)+(art.b===16?art.t:0):0;
      const salar=[skyGrade,relief,salt,l.solar];
      this.skyU.salar.value=salar;
      const rows=art&&this.horizon?[U_SCENES[art.a].horizon,U_SCENES[art.b].horizon,art.t,1]:this.zeroPool;
      const foothills=art?UBForm.mix(ridgeTint(art.a),ridgeTint(art.b),art.t):[1,1,1];
      foothills.push(art?bm(U_SCENES[art.a].ridgeDetail,U_SCENES[art.b].ridgeDetail,art.t):0);
      update(this.skyU,{eventSky:l.eventSky??[0,0,0,0],cloudDeck,skyWeather:climates,skyRanges,rangeRows:rows,foothills,skyGrade,skyArt:[art?.wind??1,art?.shimmer??0,art?.canopy??0,art?1:0],skyBeam:c.sun,
        right:c.right,up:c.up,forward:c.f,sun:c.skySun,marine:c.marine,marineEye:c.eye,
        moon:l.moon,sunTint:l.sunTint,horizon:l.horizon,zenith:l.zenith,mist:l.mist,cloudBase:l.cloudBase,cloudRim:l.cloudRim,
        night:l.night,solar:l.solar,lunar:l.lunar,lens:[c.fx,c.fy],rain:c.rain,inside:c.inside,time:l.cloudTime??c.time,opening:c.opening,clouds:c.clouds});
      const data=c.gpuView;
      for(let i=0;i<3;i++)this.center[i]=data[i+33];
      for(let i=0;i<9;i++)this.frame[i]=data[i+36];
      u.shadowStep.value=data[49];u.shadowAspect.value=data[50];
      this.lightSnap[0]=data[52];this.lightSnap[1]=data[53];
      if(this.farRes){
        for(let i=0;i<3;i++)this.farCenter[i]=data[i+54];
        for(let i=0;i<9;i++)this.farFrame[i]=data[i+57];
        this.farSnap[0]=data[66];this.farSnap[1]=data[67];
      }
    }
    submit(h,t,z,visible){
      const entry={h,t,z};
      if(visible&&(h.materials&this.omit))this.atHome=false;
      if(visible&&(h.materials&this.pairOmit))this.crossing=false;
      if(visible)(t.transparent?this.translucent:this.commands).push(entry);
      if(t.noCaster||t.shadow||t.pool||t.alpha<.995||t.radius>115)return;
      if(t.cast===false||t.cast===undefined&&!this.canShade(t))return;
      let caster=entry;
      if(t.sphere){
        // One true silhouette. Paint seams never enter either sun volume.
        const shell=this.ballDepth??=this.makeBallDepth(t.sphere);
        caster={h,z,geometry:shell.geometry,t:{...t,m:shell.model,count:shell.count}};
      }
      const tiles=t.sunTiles??2;
      if(tiles&2)this.casters.push(caster);
      if(!(tiles&4))return;
      // Retain full tree and landmark silhouettes. Tiny ground plants form
      // the tail of the detail buffer and only need the close projection.
      if(h.understory!=null&&h.understory<t.from+t.count){
        if(t.from<h.understory)this.farCasters.push({h,z,t:{...t,count:h.understory-t.from}});
      }else this.farCasters.push(caster);
    }
    makeBallDepth(radius){
      const mesh=UBRender.orb(radius);
      return {geometry:new UBGPU.Geometry(mesh),count:mesh.count,model:[1,0,0,0,1,0,0,0,1]};
    }
    canShade(t){
      return !!(UBRender.projectObject(this.view,t,2,true)&2);
    }
    indexView(source,indices){return new UBGPU.Geometry(null,source,indices)}
    // A forest cell spans both banks. Cull each small, wind-padded box
    // against this frame's view before either colour or depth is submitted.
    // Concatenate surviving index runs in source order. The prefix table
    // maps both ends of a partial ground-cover draw across the removed runs.
    clip(list,out,light=false){
      out.length=0;
      for(const entry of list){
        const {h,t}=entry;
        // Custom silhouettes and partial packet views have their own
        // triangle order. Their indices must never be treated as packets.
        if(!h.groups||!(t.stationary||t.fixed)||entry.geometry||(light===2&&t.farInside)||(!light&&t.nearest>110)){out.push(entry);continue;}
        const state=h.geometry.userData;
        let batch;
        if(t.fixed){
          // A single plant mesh has many placements. Keep the fully visible
          // ones in the original instance batch. Reserve separate index
          // views only for placements with substantial off-screen geometry.
          const pool=state[light===2?'farClusters':'clusters']??=[];
          if(pool.frame!==this.serial){pool.frame=this.serial;pool.used=0;}
          if(pool.used>=16){out.push(entry);continue;}
          batch=pool[pool.used]??={ends:new Uint16Array(h.groups.length/6+1)};
          this.visibility(batch,h,t.offset,light,t.m);
          if(batch.total===h.count){out.push(entry);continue;}
          if(batch.total)pool.used++;
        }else{
          batch=state[light===2?'farPackets':light?'lightPackets':'packets']??={ends:new Uint16Array(h.groups.length/6+1)};
          if(batch.frame!==this.serial){
            batch.frame=this.serial;batch.offset=t.offset;
            this.visibility(batch,h,t.offset,light);
          }
          if(batch.total===h.count||batch.offset!==t.offset){out.push(entry);continue;}
        }
        const {ends,total,sourceStart}=batch,size=h.packetSize;
        const rebase=i=>{
          if(!total||i>=h.count)return total;
          const k=Math.floor(i/size);
          return Math.min(ends[k]+i-k*size,ends[k+1]);
        };
        const from=rebase(t.from),count=rebase(t.from+t.count)-from;
        if(!light)this.hidden+=t.count-count;
        // Keep the explicit geometry flag for the same material and batch
        // decisions, even when the range can use the original vertex order.
        if(count)out.push({h,t:{...t,from:from+(sourceStart??0),count},z:entry.z,
          geometry:sourceStart==null?batch.geometry:h.geometry});
      }
      return out;
    }
    visibility(batch,h,offset,light,model=null){
      const c=this.view,eye=light?this.params.lightCenter.value:c.eye;
      const frame=light?this.params.lightFrame.value:null;
      const ends=batch.ends,size=h.packetSize;
      const total=batch.total=UBRender.packets(h,offset,eye,c,frame,model,batch,light===2);
      if(!total||total===h.count||!batch.last)return;
      // Only the final packet can be short. If all visible elements fit
      // in the minimum number of consecutive packets, draw the source span.
      let start=0,hi=ends.length-1;
      if(!ends[1])while(hi-start>1){
        const mid=(start+hi)>>1;
        if(ends[mid])hi=mid;else start=mid;
      }
      // Prefix changes skipped during a direct draw must reach the compact
      // index buffer the next time the visible packets have gaps.
      if(batch.sourceStart!=null){
        batch.first=Math.min(batch.first,batch.pendingFirst);
        batch.last=Math.max(batch.last,batch.pendingLast);
      }
      if(ends[start+Math.ceil(total/size)]===total){
        batch.sourceStart=start*size;
        batch.pendingFirst=batch.first;batch.pendingLast=batch.last;
        return;
      }
      batch.sourceStart=null;
      if(!batch.geometry)batch.geometry=this.indexView(h.geometry,new Uint16Array(h.count));
      const array=batch.geometry.index;
      for(let k=batch.first;k<batch.last;k++){
        if(ends[k+1]===ends[k])continue;
        const first=k;
        while(k+1<batch.last&&ends[k+2]!==ends[k+1])k++;
        const start=first*size,end=Math.min(h.count,(k+1)*size);
        if(h.index)array.set(h.index.subarray(start,end),ends[first]);
        else for(let j=start,i=ends[first];j<end;j++)array[i++]=j;
      }
      batch.geometry.markChanged(ends[batch.first],ends[batch.last]);
    }
    group(list,light){
      const ready=this.grouped,table=UBRender.batch.reserve(list.length*8);
      ready.length=0;
      const a=table.view(),token={};
      for(let i=0;i<list.length;i++){
        const {h,t,geometry}=list[i],k=i*4;
        a[k]=0;
        if(!t.fixed||t.coverage!==1||t.mask!==1||t.transparent||t.opacity!==1||t.from||t.count!==h.count||geometry)continue;
        const state=h.geometry.userData;
        if(state.token!==token){state.token=token;state.key=i+1}
        a[k]=state.key;a[k+1]=+(t.nearest<62&&t.radius<185);
      }
      const n=UBlood.check(UBlood.e.ub_batches(table.p,table.n,+light));
      for(let i=0;i<list.length;i++){
        const count=a[i*4+2];
        if(!count)continue;
        const entry=list[i];
        if(count===1){ready.push(entry);continue}
        const source=entry.h.geometry,side=light===2?3:a[i*4+1];
        const bins=source.userData.batches??=[];
        const group=bins[side]??=new UBGPU.Geometry(null,source,source.index,true);
        const last=group.last??=[],data=group.instances;
        for(let j=0,k=i;j<count;j++,k=a[k*4+3]-1){
          const t=list[k].t;
          if(last[j]===t)continue;
          last[j]=t;
          const at=j*24;
          data.set(t.m,at);data.set(t.n,at+9);data.set(t.offset,at+18);data.set(t.tint,at+21);
          group.markChanged(at,at+24);
        }
        last.length=count;group.instanceCount=count;
        ready.push({h:entry.h,t:entry.t,geometry:group});
      }
      if(ready.length!==n)throw Error('Incomplete instance stream');
      return ready;
    }
    renderList(list,sky){
      if(sky)this.hidden=0;
      const light=sky?0:list===this.farCasters?2:1;
      const solid=this.group(this.clip(list,sky?this.clipped:this.clippedLight,light),light);
      const end=solid.length;
      if(sky)for(const e of this.clip(this.translucent,this.clippedBlend))solid.push(e);
      const n=solid.length,queue=UBRender.plan.reserve(26*n+4),data=queue.view();
      for(let i=0,p=0;i<n;i++,p+=12){
        const {h,t,z,geometry}=solid[i];
        data[p]=(h.solidView?1:0)|(h.solidLight?2:0)|(h.timber?4:0)|(h.scenery?8:0)|(geometry?16:0);
        data[p+1]=t.nearest;data[p+2]=t.radius;data[p+3]=t.coverage;data[p+4]=t.mask;
        data[p+5]=t.from;data[p+6]=t.count;data[p+7]=h.count;data[p+8]=h.panCount;
        data[p+9]=h.landCount;data[p+10]=h.leafCount;data[p+11]=z||0;
      }
      const mode=sky?1|(this.usePost||this.small?2:0)|(this.panView?4:0)|(this.atHome?8:0)|
        (this.ground?16:0)|(this.home===0?32:0):0;
      const count=UBlood.check(UBlood.e.ub_draws(queue.p,queue.n,end,mode));
      const paint=sky?(this.atHome||this.crossing?this.local:this.general()):null;
      const programs=[this.depthMat,this.solidLight,this.solidView,this.preZ,paint,paint,
        this.scenery,this.scenery,this.ground,this.pan,paint];
      let draws=0;
      for(let i=0,p=n*12;i<count;i++,p+=4){
        const id=data[p+1];
        if(id===11){this.api.screen(this.sky,this.skyU,11);continue}
        const entry=solid[data[p]];
        if(id<2||id>3)draws++;
        this.api.issue(programs[id],this.params,id,entry.geometry||entry.h.geometry,entry.t,data[p+2],data[p+3]);
      }
      return draws;
    }
    finish(stats){
      const timed=this.scaleControl?.begin();
      try{this.renderFrame(stats)}
      finally{if(timed)this.scaleControl.end()}
    }
    renderFrame(stats){
      const r=this.api,post=+!!this.usePost,ops=this.ops;
      const n=UBlood.check(UBlood.e.ub_graph(ops.p,8,post,+(post&&this.postU.finishArt.value[0]>0)));
      // Copy the pass IDs before executing commands. A mesh queue
      // allocation during a draw can grow the heap and invalidate its view.
      const graph=this.graph??=new Int32Array(8);
      graph.set(new Int32Array(UBlood.e.memory.buffer,ops.p,n));
      let shadows=0,farShadows=0;
      for(let i=0;i<n;i++){
        const op=graph[i];
        switch(op){
          case 4:{
            // Clear once. Redraw both tiles with the same time and sun,
            // then restore the close projection before the scene samples it.
            r.targetPass(this.target,1);
            if(this.farRes)r.shadowTile(0,this.res);
            shadows=this.renderList(this.casters,false);
            if(this.farRes){
              const {lightFrame,lightCenter}=this.params;
              r.shadowTile(this.res,this.farRes);
              lightCenter.value=this.farCenter;lightFrame.value=this.farFrame;
              try{farShadows=this.renderList(this.farCasters,false)}
              finally{lightCenter.value=this.center;lightFrame.value=this.frame}
            }
            break;
          }
          case 5:
            r.targetPass(post?this.beauty:null,2);
            if(this.reduced)this.gl.viewport(0,0,this.sceneWidth,this.sceneHeight);
            stats.draws=this.renderList(this.commands,true);
            if(this.reduced){
              r.copyScene(this.presentU.colorMap.value,this.sceneWidth,this.sceneHeight);
              r.targetPass(null);r.screen(this.present,this.presentU);
            }
            break;
          case 6:this.beauty.resolve();break;
          case 7:case 8:case 9:{
            const [a,b]=this.gleam,src=op===7?this.beauty:op===8?a:b;
            const spread=op===7?[1.57/src.width,1.57/src.height]:op===8?[1/src.width,0]:[0,1/src.height];
            const bounds=(op===7?this.postU.bounds:this.postU.gleamBounds).value;
            update(this.gleamU,{colorMap:src.color,bounds,spread,extractLight:+(op===7)});
            r.targetPass(op===8?b:a);r.screen(this.blur,this.gleamU);break;
          }
          case 10:
            this.postU.projection.value=this.params.projection.value;
            r.targetPass(null);r.screen(this.post,this.postU);break;
          default:throw Error('Invalid Blood render pass');
        }
      }
      stats.sceneWidth=this.sceneWidth;stats.sceneHeight=this.sceneHeight;
      stats.contactOcclusion=!!post;
      stats.visibleTriangles=stats.triangles-this.hidden/3;
      stats.shadowDraws=shadows+farShadows;stats.farShadowDraws=farShadows;
      stats.shadowSize=this.res;stats.farShadowSize=this.farRes;stats.shadowReused=false;
    }
    dispose(){
      if(this.retired)return;
      this.retired=true;this.scaleControl?.dispose();this.ops?.dispose();
      this.ballDepth?.geometry.dispose();this.api.dispose();this.regions?.clear();
    }
  }
  return RenderPass;
})();
