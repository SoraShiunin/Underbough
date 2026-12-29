// Narrow WebGL2 binding for the Blood renderer. The device owns driver
// objects and uploads. All draw ranges and pipeline IDs come from Wasm.
globalThis.UBGPU=(()=>{
  'use strict';
  const locations={pos:0,corner:0,norm:1,color:2,uv:3,material:4,iModel:5,iNormal:8,iOffset:11,iTint:12};
  const perObject=new Set(['model','normalMat','offset','tint','instanced','opacity','lodWeight','shadow','waterPatch']);
  const instanceAttributes=new Set(['model','normalMat','offset','tint']);
  const zero=[0,0,0,0];
  const unitMatrix=[1,0,0,0,1,0,0,0,1];

  // Reflection order varies with the driver and which maps a variant uses.
  // Keep shared maps on the same units across depth, terrain and foliage.
  // Sky and post reuse units from the scene. Resolve overlaps at link time.
  const samplerUnit={
    groveMap:0,lightDepth:1,reflectionSky:2,wood:3,bark:4,floorMap:5,patina:6,foliage:7,
    canopyMap:8,fallenLeaves:9,noiseAtlas:10,cliffColor:11,cliffNormal:12,mineralMap:13,
    loamMap:14,coverMap:15,cloudMap:2,horizonMap:15,colorMap:0,zMap:1,gleamMap:13
  };
  function assignUnits(samplers,limit){
    const used=new Set();
    for(const s of samplers){
      const slot=samplerUnit[s.key];
      if(slot<limit&&!used.has(slot)){s.slot=slot;used.add(slot)}
    }
    let spare=0;
    for(const s of samplers)if(s.slot===undefined){
      while(used.has(spare))spare++;
      if(spare>=limit)throw Error('Insufficient fragment texture units');
      s.slot=spare++;
    }
  }

  // Different Blood programs often need identical fixed-function state.
  const TEST=1,OFFSET=2,EQUAL=4,WRITE_Z=8,WRITE_COLOR=16,BLEND=32,COVERAGE=64;
  function pipelineBits(id,samples){
    const covered=id===5||id===7,blend=id===10;
    const coverage=samples>1&&(id===3||id>=4&&id<=7);
    return (id!==12?TEST:0)|(id<2?OFFSET:0)|(covered?EQUAL:0)|
      (!covered&&!blend&&id<11?WRITE_Z:0)|(id>=4?WRITE_COLOR:0)|
      (blend?BLEND:0)|(coverage?COVERAGE:0);
  }
  function toggle(g,flag,on){if(on)g.enable(flag);else g.disable(flag)}

  // A root owns vertex streams. Index clips and repeated placements
  // borrow those streams. Deleting a root retires its dependent VAOs.
  class Geometry {
    constructor(mesh,parent=null,index=null,instances=false){
      this.parent=parent;
      this.children=new Set();
      this.userData={};
      this.disposed=false;
      this.dirty=0;this.dirtyFrom=0;
      if(parent){
        parent.children.add(this);
        this.shape=parent.shape;this.shade=parent.shade;
      }else{
        this.shape=mesh.data;this.shade=mesh.shade;this.stream=!!mesh.streaming;
      }
      this.index=index||mesh?.index||null;
      this.instances=instances?new Float32Array(24*64):null;
      this.instanceCount=0;
    }
    retire(){
      if(this.disposed)return;
      this.disposed=true;
      for(const child of this.children)child.retire();
      this.children.clear();this.parent?.children.delete(this);
      const g=this.g;
      if(g&&!g.isContextLost()){
        if(this.vao)g.deleteVertexArray(this.vao);
        for(const buffer of this.owned||[])g.deleteBuffer(buffer);
      }
      this.vao=this.shape=this.shade=this.index=this.instances=this.owned=this.userData=null;
      this.parent=null;
    }
    dispose(){this.retire()}
    // Element offsets internally, byte offsets at the WebGL boundary.
    // Merge edits until a draw actually binds this view, even across frames.
    markChanged(first,end){
      if(first>=end)return;
      this.dirtyFrom=this.dirty?Math.min(first,this.dirtyFrom):first;
      this.dirty=Math.max(this.dirty,end);
    }
    bind(g){
      if(this.disposed)throw Error('Stale GPU mesh');
      if(!this.vao)return this.upload(g); // Upload leaves this VAO bound with the latest data.
      g.bindVertexArray(this.vao);
      if(this.dirty){
        if(this.parent){
          const first=this.dirtyFrom,src=this.instances||this.index;
          const target=this.instances?g.ARRAY_BUFFER:g.ELEMENT_ARRAY_BUFFER;
          if(this.instances)g.bindBuffer(target,this.transforms);
          g.bufferSubData(target,first*src.BYTES_PER_ELEMENT,src,first,this.dirty-first);
        }else{
          g.bindBuffer(g.ARRAY_BUFFER,this.vertices);
          g.bufferSubData(g.ARRAY_BUFFER,0,this.shape,0,this.dirty);
        }
        this.dirty=0;
      }
    }
    upload(g){
      if(this.parent&&!this.parent.vao)this.parent.upload(g);
      this.g=g;this.owned=[];
      this.vao=g.createVertexArray();
      if(!this.vao)throw Error('No vertex array');
      g.bindVertexArray(this.vao);
      const bind=(target,src,shared,dynamic=false)=>{
        const id=shared||g.createBuffer();
        if(!id)throw Error('No vertex storage');
        g.bindBuffer(target,id);
        if(!shared){
          this.owned.push(id);
          g.bufferData(target,src,dynamic?g.DYNAMIC_DRAW:g.STATIC_DRAW);
        }
        return id;
      };
      const attribute=(id,n,bytes,off,kind=g.FLOAT,perInstance=false)=>{
        g.enableVertexAttribArray(id);
        g.vertexAttribPointer(id,n,kind,false,bytes,off);
        if(perInstance)g.vertexAttribDivisor(id,1);
      };
      this.vertices=bind(g.ARRAY_BUFFER,this.shape,this.parent?.vertices,this.stream);
      attribute(0,3,24,0);attribute(3,2,24,12);attribute(4,1,24,20);
      if(this.shade){
        this.paint=bind(g.ARRAY_BUFFER,this.shade,this.parent?.paint);
        const b=this.shade.BYTES_PER_ELEMENT,kind=b===2?g.SHORT:g.FLOAT;
        attribute(1,3,6*b,0,kind);attribute(2,3,6*b,3*b,kind);
      }
      if(this.index)this.elements=bind(g.ELEMENT_ARRAY_BUFFER,this.index,this.instances?this.parent.elements:null,!!this.parent);
      if(this.instances){
        this.transforms=bind(g.ARRAY_BUFFER,this.instances,null,true);
        for(let i=0;i<8;i++)attribute(5+i,3,96,12*i,g.FLOAT,true);
      }
      this.dirty=0;
    }
  }

  class Program {
    constructor(device,name,vs,fs,defines){
      const g=this.g=device.gl;
      this.name=name;this.device=device;
      this.p=g.createProgram();
      if(!this.p)throw Error('Shader allocation failed');
      device.programs.add(this);
      const header='#version 300 es\n'+Object.entries(defines||{}).map(([k,v])=>'#define '+k+' '+v+'\n').join('');
      this.stages=[];
      for(const [type,body] of [[g.VERTEX_SHADER,vs],[g.FRAGMENT_SHADER,fs]]){
        const stage=g.createShader(type);
        g.shaderSource(stage,header+body);g.compileShader(stage);
        this.stages.push(stage);g.attachShader(this.p,stage);
      }
      for(const [name,slot] of Object.entries(locations))g.bindAttribLocation(this.p,slot,name);
      g.linkProgram(this.p);
    }
    get ready(){
      const ext=this.device.parallel;
      return this.dead||!ext||this.linked||this.g.getProgramParameter(this.p,ext.COMPLETION_STATUS_KHR);
    }
    link(){
      if(this.linked)return;
      if(this.dead)throw Error('Retired GPU program '+this.name);
      const g=this.g,p=this.p;
      if(!g.getProgramParameter(p,g.LINK_STATUS)){
        const log=[g.getProgramInfoLog(p),...this.stages.map(s=>g.getShaderInfoLog(s))].filter(Boolean).join('\n');
        throw Error('Blood shader '+this.name+' failed to link. '+log.slice(0,1500));
      }
      this.dropStages();
      this.scene=[];this.draw=[];this.samplers=[];
      const n=g.getProgramParameter(p,g.ACTIVE_UNIFORMS);
      for(let i=0;i<n;i++){
        const info=g.getActiveUniform(p,i),key=info.name.replace(/\[0\]$/,'');
        const loc=g.getUniformLocation(p,info.name),u={key,loc,kind:info.type};
        if(info.type===g.SAMPLER_2D||info.type===g.SAMPLER_2D_SHADOW)this.samplers.push(u);
        else (perObject.has(key)?this.draw:this.scene).push(u);
      }
      assignUnits(this.samplers,this.device.textureSlots);
      // Both the sun and surface vertices read placement from the instance
      // buffer. Keep the instanced selector and fragment uniforms live.
      this.batchDraw=this.draw.filter(u=>!instanceAttributes.has(u.key));
      this.linked=true;
    }
    dropStages(){
      const g=this.g;
      for(const s of this.stages){g.detachShader(this.p,s);g.deleteShader(s)}
      this.stages.length=0;
    }
    binding(uniform,value){
      const g=this.g,l=uniform.loc;
      switch(uniform.kind){
        case g.FLOAT:g.uniform1f(l,value);break;
        case g.FLOAT_VEC2:g.uniform2fv(l,value);break;
        case g.FLOAT_VEC3:g.uniform3fv(l,value);break;
        case g.FLOAT_VEC4:g.uniform4fv(l,value);break;
        case g.FLOAT_MAT3:g.uniformMatrix3fv(l,false,value);break;
        case g.INT:case g.BOOL:g.uniform1i(l,+value);break;
        default:throw Error('Unsupported shader uniform '+uniform.key);
      }
    }
    // Uniforms persist on their linked program. Camera and weather arrays
    // may be mutated in place or recreated, so compare the actual GPU values.
    sceneBinding(x,value){
      if(typeof value==='object'){
        let last=x.previous;
        if(!last||last.length!==value.length)last=x.previous=new Float32Array(value.length);
        else{
          let i=0;
          while(i<last.length&&Object.is(last[i],Math.fround(value[i])))i++;
          if(i===last.length)return;
        }
        last.set(value);
        this.binding(x,last);
      }else if(!Object.is(x.previous,value)){
        x.previous=value;
        this.binding(x,value);
      }
    }
    apply(u,serial,force){
      this.link();
      const g=this.g,d=this.device,switching=d.current!==this;
      if(switching){g.useProgram(this.p);d.current=this}
      const changed=this.serial!==serial||force;
      if(changed){
        for(const x of this.scene){
          const value=u[x.key]?.value;
          if(value==null)throw Error(this.name+' lacks '+x.key);
          this.sceneBinding(x,value);
        }
        this.serial=serial;
      }
      // A shader switch alone does not disturb the device's texture units.
      if(changed||this.textureSerial!==d.textureSerial||this.samplerSource!==u){
        for(let i=0;i<this.samplers.length;i++){
          const x=this.samplers[i],texture=u[x.key]?.value;
          if(!texture)throw Error(this.name+' lacks sampler '+x.key);
          d.bindTexture(x.slot,texture);
          if(!this.samplerSlots)g.uniform1i(x.loc,x.slot);
        }
        this.samplerSlots=true;
        this.samplerSource=u;this.textureSerial=d.textureSerial;
      }
    }
    object(t,instanced,light){
      for(const u of instanced?this.batchDraw:this.draw){
        let value;
        switch(u.key){
          case 'model':value=t.m||unitMatrix;break;
          case 'normalMat':value=t.n||unitMatrix;break;
          case 'offset':value=t.offset;break;
          case 'tint':value=t.tint;break;
          case 'instanced':value=instanced;break;
          case 'opacity':value=t.opacity;break;
          case 'lodWeight':value=light?t.coverage:t.mask;break;
          case 'shadow':value=t.shadow?1:0;break;
          case 'waterPatch':value=t.pool||zero;break;
        }
        // A batch may precede the first ordinary draw of the new frame.
        // Track the last write per field so a reused matrix is refreshed.
        if(u.previous===value&&(u.serial===this.serial||typeof value!=='object'))continue;
        u.previous=value;u.serial=this.serial;this.binding(u,value);
      }
    }
    dispose(){
      if(this.dead)return;
      this.dead=true;this.device.programs.delete(this);
      if(!this.g.isContextLost()){this.dropStages();this.g.deleteProgram(this.p)}
    }
  }

  class Target {
    constructor(api,kind,samples=0){
      this.api=api;this.g=api.gl;this.kind=kind;this.samples=samples;
      this.width=this.height=0;
      api.targets.add(this);
    }
    size(width,height,capacityW=width,capacityH=height){
      // A budget change only adjusts the viewport and MSAA resolve region.
      // Checking a new framebuffer mid-ride can drain all pending GPU work.
      if(capacityW!==this.capacityW||capacityH!==this.capacityH)this.allocate(capacityW,capacityH);
      this.width=width;this.height=height;
    }
    allocate(width,height){
      this.free();
      const g=this.g,shadow=this.kind==='light';
      const framebuffer=()=>{
        const f=g.createFramebuffer();
        if(!f)throw Error('Framebuffer creation failed');
        g.bindFramebuffer(g.FRAMEBUFFER,f);return f;
      };
      const validate=()=>{
        const code=g.checkFramebufferStatus(g.FRAMEBUFFER);
        if(code!==g.FRAMEBUFFER_COMPLETE)throw Error(this.kind+' framebuffer status '+code);
      };
      const attach=(depth,compare=false)=>{
        const tex=this.api.texture(null,{width,height,depth,compare});
        g.framebufferTexture2D(g.FRAMEBUFFER,depth?g.DEPTH_ATTACHMENT:g.COLOR_ATTACHMENT0,g.TEXTURE_2D,tex,0);
        return tex;
      };
      this.fbo=framebuffer();
      if(shadow){g.drawBuffers([g.NONE]);g.readBuffer(g.NONE)}
      else this.color=attach(false);
      if(shadow||this.samples)this.depth=attach(true,shadow);
      validate();
      if(this.samples){
        this.msaa=framebuffer();
        const renderbuffer=(attachment,format)=>{
          const b=g.createRenderbuffer();g.bindRenderbuffer(g.RENDERBUFFER,b);
          g.renderbufferStorageMultisample(g.RENDERBUFFER,this.samples,format,width,height);
          g.framebufferRenderbuffer(g.FRAMEBUFFER,attachment,g.RENDERBUFFER,b);
          return b;
        };
        this.colors=renderbuffer(g.COLOR_ATTACHMENT0,g.RGBA8);
        this.depths=renderbuffer(g.DEPTH_ATTACHMENT,g.DEPTH_COMPONENT24);
        validate();
      }
      this.capacityW=width;this.capacityH=height;
    }
    resolve(){
      const g=this.g,w=this.width,h=this.height;
      g.bindFramebuffer(g.READ_FRAMEBUFFER,this.msaa);g.bindFramebuffer(g.DRAW_FRAMEBUFFER,this.fbo);
      g.blitFramebuffer(0,0,w,h,0,0,w,h,g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT,g.NEAREST);
    }
    free(){
      const g=this.g;
      if(!g.isContextLost()){
        for(const f of [this.msaa,this.fbo])if(f)g.deleteFramebuffer(f);
        for(const b of [this.colors,this.depths])if(b)g.deleteRenderbuffer(b);
      }
      for(const t of [this.color,this.depth])if(t)this.api.freeTexture(t);
      this.msaa=this.fbo=this.colors=this.depths=this.color=this.depth=null;
      this.width=this.height=this.capacityW=this.capacityH=0;
    }
    dispose(){this.free();this.api.targets.delete(this)}
  }

  class Device {
    // On synchronous drivers leave all setup to the normal initialization.
    static forParallelCompile(gl){
      const ext=gl.getExtension('KHR_parallel_shader_compile');
      return ext&&!gl.isContextLost()?new Device(gl,ext):null;
    }
    constructor(gl,parallel=gl.getExtension('KHR_parallel_shader_compile')){
      const g=this.gl=gl;
      this.ext=g.getExtension('EXT_texture_filter_anisotropic');
      this.anisotropy=this.ext?Math.min(8,g.getParameter(this.ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)):1;
      this.parallel=parallel;
      this.programs=new Set();this.targets=new Set();this.textures=new Set();
      this.bound=[];this.textureSerial=0;this.serial=0;this.state=-1;
      this.textureSlots=g.getParameter(g.MAX_TEXTURE_IMAGE_UNITS);
      this.maxTextureSize=g.getParameter(g.MAX_TEXTURE_SIZE);
      this.samples=g.getParameter(g.SAMPLES);
      this.pipelines=Array.from({length:13},(_,id)=>pipelineBits(id,this.samples));
      this.maxSamples=g.getParameter(g.MAX_SAMPLES);
      g.disable(g.CULL_FACE);g.disable(g.SCISSOR_TEST);g.depthFunc(g.LEQUAL);
      g.blendEquation(g.FUNC_ADD);g.blendFuncSeparate(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA,g.ONE,g.ONE_MINUS_SRC_ALPHA);
      g.clearDepth(1);g.clearColor(0,0,0,1);
      this.screenVAO=g.createVertexArray();g.bindVertexArray(this.screenVAO);
      this.full=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,this.full);
      g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW);
      g.enableVertexAttribArray(0);g.vertexAttribPointer(0,2,g.FLOAT,false,0,0);
      g.bindVertexArray(null);
    }
    compile(name,vs,fs,defines){return new Program(this,name,vs,fs,defines)}
    ready(list){
      const set=[...new Set(list.filter(Boolean))];
      return new Promise(resolve=>{
        const poll=()=>{
          if(this.retired||this.gl.isContextLost()||set.some(p=>p.dead)){resolve(false);return}
          if(!set.every(p=>p.ready)){setTimeout(poll,8);return}
          try{for(const p of set)p.link();resolve(true)}
          catch(err){console.warn('Underbough shader setup',err);resolve(false)}
        };
        poll();
      });
    }
    target(kind,samples){return new Target(this,kind,samples)}
    bindTexture(i,t){
      if(this.bound[i]===t)return;
      const g=this.gl;
      g.activeTexture(g.TEXTURE0+i);g.bindTexture(g.TEXTURE_2D,t);this.bound[i]=t;
      this.textureSerial++;
    }
    texture(source,opt={}){
      const g=this.gl,t=g.createTexture(),m=g.TEXTURE_2D;
      if(!t)throw Error('Texture allocation failed');
      this.textures.add(t);this.bindTexture(0,t);
      const filter=opt.depth&&!opt.compare?g.NEAREST:g.LINEAR,wrap=opt.repeat?g.REPEAT:g.CLAMP_TO_EDGE;
      g.texParameteri(m,g.TEXTURE_WRAP_S,wrap);g.texParameteri(m,g.TEXTURE_WRAP_T,wrap);
      g.texParameteri(m,g.TEXTURE_MAG_FILTER,filter);g.texParameteri(m,g.TEXTURE_MIN_FILTER,opt.mips?g.LINEAR_MIPMAP_LINEAR:filter);
      if(opt.depth){
        g.texStorage2D(m,1,g.DEPTH_COMPONENT24,opt.width,opt.height);
        if(opt.compare){
          g.texParameteri(m,g.TEXTURE_COMPARE_MODE,g.COMPARE_REF_TO_TEXTURE);
          g.texParameteri(m,g.TEXTURE_COMPARE_FUNC,g.LEQUAL);
        }
      }else if(!source){
        // The alpha:false default framebuffer can only copy into RGB.
        g.texStorage2D(m,1,opt.opaque?g.RGB8:g.RGBA8,opt.width,opt.height);
      }else{
        g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,!!opt.flip);
        g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
        g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL,g.NONE);
        if(opt.width)g.texImage2D(m,0,g.RGBA8,opt.width,opt.height,0,g.RGBA,g.UNSIGNED_BYTE,source);
        else g.texImage2D(m,0,g.RGBA8,g.RGBA,g.UNSIGNED_BYTE,source);
        if(opt.flip)g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,false);
        if(opt.mips)g.generateMipmap(m);
        if(this.ext&&opt.aniso>1)g.texParameterf(m,this.ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(this.anisotropy,opt.aniso));
      }
      return t;
    }
    updateTexture(tex,side,pixels){
      const g=this.gl;
      g.activeTexture(g.TEXTURE0);this.bindTexture(0,tex);
      g.texSubImage2D(g.TEXTURE_2D,0,0,0,side,side,g.RGBA,g.UNSIGNED_BYTE,pixels);
    }
    copyScene(tex,w,h){
      const g=this.gl;
      g.activeTexture(g.TEXTURE0);this.bindTexture(0,tex);
      g.copyTexSubImage2D(g.TEXTURE_2D,0,0,0,0,0,w,h);
    }
    freeTexture(tex){
      if(!this.textures.delete(tex))return;
      if(!this.gl.isContextLost())this.gl.deleteTexture(tex);
      for(let i=0;i<this.bound.length;i++)if(this.bound[i]===tex)this.bound[i]=null;
      this.textureSerial++;
    }
    targetPass(dest,clear=0){
      const g=this.gl;
      this.serial++;this.state=-1;
      g.bindFramebuffer(g.FRAMEBUFFER,dest?(dest.msaa||dest.fbo):null);
      g.viewport(0,0,dest?dest.width:g.drawingBufferWidth,dest?dest.height:g.drawingBufferHeight);
      if(clear){
        g.depthMask(true);g.colorMask(true,true,true,true);
        g.clear(clear===1?g.DEPTH_BUFFER_BIT:g.DEPTH_BUFFER_BIT|g.COLOR_BUFFER_BIT);
      }
    }
    shadowTile(x,size){
      // Same framebuffer and pipeline, a different light view.
      this.serial++;
      this.gl.viewport(x,0,size,size);
    }
    pipeline(id){
      const next=this.pipelines[id];
      if(this.state===next)return;
      // Reassert all fields on a new target, including masks changed by clear.
      const g=this.gl,changed=this.state===-1?-1:this.state^next;
      if(changed&TEST)toggle(g,g.DEPTH_TEST,next&TEST);
      if(changed&OFFSET){
        toggle(g,g.POLYGON_OFFSET_FILL,next&OFFSET);
        if(next&OFFSET)g.polygonOffset(1.2,1.5);
      }
      if(changed&EQUAL)g.depthFunc(next&EQUAL?g.EQUAL:g.LEQUAL);
      if(changed&WRITE_Z)g.depthMask(!!(next&WRITE_Z));
      if(changed&WRITE_COLOR){
        const color=!!(next&WRITE_COLOR);
        g.colorMask(color,color,color,color);
      }
      if(changed&BLEND)toggle(g,g.BLEND,next&BLEND);
      if(changed&COVERAGE)toggle(g,g.SAMPLE_ALPHA_TO_COVERAGE,next&COVERAGE);
      this.state=next;
    }
    issue(program,uniforms,id,geo,t,start,count){
      this.pipeline(id);
      program.apply(uniforms,this.serial,false);
      program.object(t,!!geo.instances,id===0);
      const g=this.gl;
      geo.bind(g);
      if(geo.instances){
        if(geo.index)g.drawElementsInstanced(g.TRIANGLES,count,g.UNSIGNED_SHORT,start*2,geo.instanceCount);
        else g.drawArraysInstanced(g.TRIANGLES,start,count,geo.instanceCount);
      }else if(geo.index)g.drawElements(g.TRIANGLES,count,g.UNSIGNED_SHORT,start*2);
      else g.drawArrays(g.TRIANGLES,start,count);
    }
    screen(program,uniforms,id=12){
      const g=this.gl;
      this.pipeline(id);program.apply(uniforms,this.serial,true);
      g.bindVertexArray(this.screenVAO);g.drawArrays(g.TRIANGLES,0,3);
    }
    dispose(){
      if(this.retired)return;
      this.retired=true;
      const g=this.gl;
      for(const p of this.programs)p.dispose();
      for(const t of this.targets)t.dispose();
      for(const tex of this.textures)this.freeTexture(tex);
      if(g.isContextLost())return;
      g.bindFramebuffer(g.FRAMEBUFFER,null);g.bindVertexArray(null);g.useProgram(null);
      g.deleteBuffer(this.full);g.deleteVertexArray(this.screenVAO);
      g.depthMask(true);g.colorMask(true,true,true,true);g.depthFunc(g.LEQUAL);
      g.disable(g.BLEND);g.disable(g.SAMPLE_ALPHA_TO_COVERAGE);g.disable(g.POLYGON_OFFSET_FILL);
      g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,false);g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL,g.BROWSER_DEFAULT_WEBGL);
      g.activeTexture(g.TEXTURE0);
    }
  }
  return {Device,Geometry};
})();
