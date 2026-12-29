// UMesh stores an integer material/UV tag and a blend weight in one
// attribute. Split them in the vertex stage. Interpolating a packed 7.0
// can yield 6.999999, turning bare stone into a nearly 1.0 finish.
// The tag is constant per triangle. The weight must still vary across it.
globalThis.ubMaterialParts=`
  vec2 materialParts(float value){
    float tag=floor(value+.0001);
    return vec2(tag,max(0.,value-tag));
  }`;

// Distance transitions stay in the depth buffer. Positive weights keep the
// first part of the same stable sample sequence, negative weights the last.
// Opposite sides of one transition own exactly one sample even on an overlap.
// No frame counter, camera velocity or random re-seeding enters the pattern.
globalThis.ubSceneCoverage=`
  uniform float lodWeight;
  bool uncovered(){
    if(abs(lodWeight)>=1.)return false;
    vec2 p=mod(floor(gl_FragCoord.xy),128.);
    float rank=fract(52.982*fract(dot(p,vec2(.06711056,.00583715))+.5));
    return lodWeight>0.?rank>=lodWeight:rank<1.+lodWeight;
  }`;

// The depth and colour passes share the same deformation. Anchors are stored
// in blade UV.y. Flight feathers and ray fins use distance from the shoulder.
globalThis.ubLivingVerts=`
  uniform float time;
  uniform vec2 breeze;uniform vec4 contactBall;
  vec3 livingPosition(vec3 p,inout vec3 localN,float packedMat,vec2 coord,vec3 anchor){
    if(breeze.y<.5)return p;
    float mat=mod(floor(packedMat+.0001),32.),mark=fract(packedMat);
    if((mat==3.&&mark>.31&&mark<.39)||(mat==27.&&packedMat>32.)){
      float weight=smoothstep(.18,1.,clamp(coord.y,0.,1.));
      float kelp=step(23.,mat);
      float reach=mix(.054,.176,kelp)*min(1.7,breeze.x+kelp*.41);
      float wave=time*mix(1.92,.93,kelp)+p.x*.41+p.z*.34;
      float d=(.66*sin(wave)+.34*sin(wave*.79+time*.97+p.y*.46))*weight*reach;
      p.x+=d;p.z+=d*.33;
      if(contactBall.w>0.){
        vec3 delta=p+anchor-contactBall.xyz;
        float falloff=1.-smoothstep(.06,1.77,dot(delta,delta));
        float bend=contactBall.w*falloff*weight;
        p.xz+=bend*vec2(sign(delta.x)*.42,.37);
        p.y-=bend*.32;
      }
      localN.y+=d*localN.x*.53;
    }else if(mat==10.&&mark>.18){
      float weight=coord.y-(mark-.1875)/.1875;
      float gust=time*1.63+(anchor.x+p.x)*.36+(anchor.z+p.z)*.22;
      float sway=sin(gust)*weight*.136*min(1.7,breeze.x);
      p.x+=sway;p.z+=sway*.46;
    }else if(mat==29.){
      p.x+=.107*sin(time*6.37+3.1*coord.x-coord.y*4.2)*smoothstep(.0,.56,coord.y);
    }else if(mat==7.&&mark>.914&&mark<.96){
      bool fin=mark>.926&&mark<.936;
      bool insect=mark>=.936;
      float beat=fin?1.87:insect?(mark>.945?6.8:23.):4.69;
      float span=abs(p.x),join=fin?.26:.066;
      float amt=max(0.,span-join);
      float phase=time*beat+anchor.z*.16+anchor.x*.31;
      float a=sin(phase-amt*(fin?.91:.58))*(fin?.24:insect?.61:.24);
      if(!fin&&!insect)a*=.25+.75*smoothstep(-.4,.32,sin(phase*.23));
      float co=cos(a),si=sin(a)*sign(p.x);
      p.x+=sign(p.x)*amt*(co-1.);p.y+=amt*abs(sign(p.x))*sin(a);
      localN.xy=mat2(co,si,-si,co)*localN.xy;
    }
    return p;
  }
`;

// These uniforms are bound only by the Blood WebGL2 pass. Other renderers use
// the same terrain meshes, lamp direction and time-varying artist palette.
globalThis.ubTerrainQuality=`
  uniform vec4 floodTile;
  float regionWeight(float id){
    #ifdef UB_NEXT
      // The window can contain either endpoint alone, or a blend in
      // either direction. Resolve the same weights as the shared program.
      float t=(ecology.x==float(UB_NEXT)?1.-ecology.z:0.)+
              (ecology.y==float(UB_NEXT)?ecology.z:0.);
      return (id==float(UB_FIRST)?1.-t:id==float(UB_NEXT)?t:0.)*ecology.w;
    #elif defined(UB_HOME)
      return id==float(UB_HOME)?ecology.w:0.;
    #else
      vec2 k=1.-step(vec2(.49),abs(ecology.xy-id));
      return mix(k.x,k.y,ecology.z)*ecology.w;
    #endif
  }
  float thinSeam(float x,float width,float footprint){
    return 1.-smoothstep(width*.3,width+footprint,abs(x));
  }
  // Geometry is in metres. Coordinates stay attached to the ground across
  // all LOD changes. Adjacent projections use independent, filtered samples.
  #ifdef UB_SURVEY
    uniform sampler2D cliffColor,cliffNormal,loamMap,coverMap,mineralMap;
  #endif
  float earthValue(vec3 a){return dot(a,vec3(.276,.575,.149));}
  float fieldNoise(vec2 p){
    #ifdef UB_NOISE_TILE
    // The same wrapped scalar field is shared by the forest floor, rock,
    // foam, sand and salt. The blue channel includes the wind seam blend.
    return texture2D(noiseAtlas,p*.04565).b;
    #else
    vec2 uv=p*.0913;
    vec3 n=texture2D(reflectionSky,uv).rgb;
    // The wind channel wraps only horizontally. Tie both sides of each
    // vertical wrap into the periodic density before using it as relief.
    n.b=mix(n.r,n.b,smoothstep(.0,.053,abs(fract(uv.y+.5)-.5)));
    return clamp(.5+(n.b-.5)*.72+(n.r-.5)*.49+(n.g-.53)*.39,.0,1.);
    #endif
  }
  // One texel carries both the weathered height and a separate moisture
  // field. The latter breaks up snow, scree, forest clearings and reef flats.
  vec2 divideField(vec2 p){
    #ifdef UB_NOISE_TILE
      return texture2D(noiseAtlas,p).ab;
    #else
      vec2 f=texture2D(reflectionSky,p).rg;
      return vec2(1.-abs(2.*f.r-1.),f.g);
    #endif
  }
  // Face-weighted, world-locked samples. Oblique walls get two views
  // of the same rock, so a steep bank cannot smear a height map flat.
  vec2 slopeField(vec3 point,vec3 w){
    // Break the alignment between atlas rows and the terraces. Each plane
    // has its own bearing, including on slopes facing along the route.
    vec2 side=mat2(.8,.6,-.6,.8)*point.zy;
    vec2 top=mat2(.96,-.28,.28,.96)*point.xz;
    vec2 front=mat2(.6,-.8,.8,.6)*point.xy;
    return w.x*divideField(side+vec2(.17,.61))+
           w.y*divideField(top)+w.z*divideField(front+vec2(.53,.07));
  }
  vec3 hillside(vec3 base,inout vec3 n,float bank,float gain){
    float snow=regionWeight(7.),pan=regionWeight(16.),sand=regionWeight(14.);
    float rust=regionWeight(6.)+regionWeight(15.),basalt=regionWeight(12.);
    float rock=regionWeight(3.)+basalt,heath=regionWeight(9.),reef=regionWeight(13.);
    float grove=clamp(1.-snow-pan-sand-rust-rock-heath-reef,0.,1.);
    float fan=smoothstep(178.,252.,bank);
    float ridge=mix(1.,fan,pan),ice=snow+pan;
    vec3 w=n*n;w*=w;w/=max(.001,w.x+w.y+w.z);
    vec3 land=wp+vec3(0.,.071*wp.x+.103*wp.z,0.);
    vec2 fault=slopeField(land*vec3(.0048,.0038,.0056),w);
    vec2 shards=slopeField(land*vec3(.0161,.0113,.0146)+.041*(fault.y-.5),w);
    vec2 grit=slopeField(land*vec3(.031,.024,.038)+vec3(.26,.65,.42),w);
    float v=.56*fault.x+.29*shards.x+.15*grit.x;
    float cov=.56*fault.y+.30*shards.y+.14*grit.y;
    float broken=smoothstep(.32,.68,.53*shards.x+.31*grit.x+.16*grit.y);
    float ledge=smoothstep(.04,.47,1.-n.y+.34*(v-.45));
    float scale=mix(1.,.32,grove+.74*sand);
    float y=wp.y+.051*wp.x+.093*wp.z+2.9*(fault.y-.5)+.78*(shards.y-.5);
    vec2 wall=vec2(wp.z-.53*wp.x+.61*shards.x,y);
    float cracks=.79+.51*(grit.y-.5)+.34*broken;
    float relief=3.21*(fault.x-.5)+1.08*(shards.x-.5)+.22*(grit.x-.5);
    // The projected fracture height also drives light on the slope.
    // Avoid a separate, single-axis normal map drifting across the folds.
    #ifdef UB_SURVEY
      if(grove+sand<.99){
        vec3 sampleAt=vec3(wp.x+.41*shards.x,y,wp.z+.43*shards.y)*vec3(.032,.024,.033);
        float c=earthValue(w.x*texture2D(cliffColor,sampleAt.zy).rgb+
          w.y*texture2D(cliffColor,sampleAt.xz).rgb+w.z*texture2D(cliffColor,sampleAt.xy).rgb);
        cracks*=clamp(.24+1.93*c,.52,1.51);
        relief+=.17*(cracks-.96);
      }
    #endif
    vec3 dx=dFdx(wp),dy=dFdy(wp);
    vec3 u=cross(dy,n),t=cross(n,dx);
    float area=dot(dx,u);
    vec3 grade=sign(area)*(dFdx(relief)*u+dFdy(relief)*t)/max(abs(area),.00001);
    // At a grazing angle a single pixel may cover metres of rock. Fade
    // the relief gradient there before its 2x2 derivative becomes a stripe.
    float footprint=max(dot(dx,dx),dot(dy,dy));
    grade*=scale*inversesqrt((1.+dot(grade,grade)*3.46)*(1.+footprint*4.8));
    vec3 color=C;
    float cut=smoothstep(.29,.69,.66*v+.34*cov);
    float stratum=.33+.52*broken+.15*cut;
    if(ice>.001){
      // Exposed spurs run down through the snow. Salt gives way to a
      // violet mineral apron before the shaded folds of the basin wall.
      float bare=smoothstep(.36,.63,.24*ledge+.49*(1.-v)+.32*(1.-cov)+.18*(.5-broken));
      vec3 slate=mix(vec3(.228,.265,.367),vec3(.503,.453,.481),pan);
      vec3 frost=mix(vec3(.68,.765,.891),vec3(1.,.978,.911),cut+.15*broken);
      vec3 crag=mix(frost,slate*cracks,bare*(.89+.10*ledge));
      color=mix(color,crag,ice*ridge);
      color*=1.-pan*(1.-fan)*(.11+.29*(1.-cov)+.13*(.5-v));
    }
    if(rock+heath>.001){
      vec3 stone=mix(vec3(.348,.375,.419),vec3(.17,.201,.232),basalt);
      float cap=regionWeight(3.)*smoothstep(103.,232.,bank);
      float snowline=smoothstep(.47,.67,.67*v+.33*cov+.13*(1.-ledge)-.09*ledge);
      stone=mix(stone,vec3(.785,.852,.948),cap*snowline);
      vec3 moss=mix(vec3(.346,.387,.199),vec3(.333,.426,.206),heath);
      float turf=smoothstep(.27,.65,cov+.14*broken-.52*ledge-.18*rock);
      color=mix(color,mix(stone*(.49+.72*cracks),moss*(.65+.54*cut),turf),.88*(rock+heath));
    }
    if(rust>.001){
      vec2 beds=divideField(wall*vec2(.0031,.037)+vec2(0.,fault.x*.021));
      float pale=smoothstep(.56,.81,beds.x+.1*shards.x);
      vec3 clay=mix(vec3(.415,.179,.129),vec3(.84,.515,.322),beds.y);
      clay=mix(clay,vec3(.934,.715,.509),pale*.73)*(.46+.57*cracks);
      color=mix(color,clay,.8*rust);
    }
    if(sand>.001){
      vec2 wind=divideField(vec2(wp.x+.41*wp.z+2.4*fault.x,wp.z)*vec2(.017,.002));
      float shadow=smoothstep(-.46,.31,n.x-.24*(wind.x-.5));
      vec3 dune=mix(vec3(.573,.297,.184),vec3(.979,.724,.405),shadow);
      color=mix(color,dune*(.84+.26*wind.y+.08*grit.x),sand*.79);
    }
    if(grove+reef>.001){
      vec2 crowns=divideField(wp.xz*.052+wp.y*.014);
      float tuft=smoothstep(.31,.76,.55*crowns.x+.30*grit.x+.15*shards.y);
      float groveEdge=smoothstep(.22,.62,cov+.27*tuft-.29*ledge);
      vec3 leaf=mix(vec3(.062,.147,.097),vec3(.319,.443,.178),tuft);
      leaf+=vec3(.169,.146,.018)*(regionWeight(2.)+.54*regionWeight(8.));
      leaf=mix(leaf,mix(vec3(.393,.123,.064),vec3(.878,.417,.114),tuft),regionWeight(4.));
      leaf=mix(leaf,mix(vec3(.119,.143,.269),vec3(.403,.332,.609),tuft),regionWeight(10.));
      color=mix(color,leaf,grove*groveEdge*.89);
      color=mix(color,mix(vec3(.086,.181,.227),vec3(.263,.605,.535),tuft*cov+.47*ledge),reef*.91);
      color*=1.+(grove+reef)*(.38*(crowns.y-.5)+.25*(tuft-.5));
    }
    float power=gain*smoothstep(51.,109.,bank);
    float contrast=(.92*(v-.5)+.34*(stratum-.69)+.18*(grit.y-.5))*(1.-.73*sand);
    color*=1.+contrast*(.41+.59*ridge);
    n=normalize(n-grade*(.79+.31*ledge)*ridge*power);
    return max(vec3(.015),mix(base,color,clamp(power,0.,1.)));
  }
  vec2 groundWarp(vec2 p){
    return vec2(fieldNoise(p*.095),fieldNoise(p.yx*.187-7.))-.5;
  }
  vec3 gritScan(vec2 p){
    #ifdef UB_SURVEY
      return texture2D(mineralMap,p).rgb;
    #else
      return vec3(.64,.48,.32)*(.76+.3*fieldNoise(p)+.23*fieldNoise(p*6.));
    #endif
  }
  // Apply the cliff normal in the same tangent frame as its colour. The
  // projection fades through the crown, where loose material has collected.
  vec3 outcrop(vec3 rock,inout vec3 n,float sediment){
    #ifdef UB_SURVEY
    vec2 p=wp.xz;
    // Two oblique cuts through the same baked relief field. Use the blue
    // and alpha channels together so a crack also changes the local grain.
    // These projections stay independent on a flat top and on a cliff.
    float zoom=1.-smoothstep(27.,136.,depth);
    vec2 cleave=divideField(vec2(p.x-.38*p.y,wp.y+.29*p.y)*vec2(.024,.037));
    vec2 split=divideField(vec2(p.y+.32*p.x,wp.y-.44*p.x)*vec2(.057,.041)+.47);
    float beds=cleave.y,erosion=split.y;
    float planeCut=.68*cleave.x+.32*split.x;
    float y=wp.y+.057*p.x+.019*p.y+.47*(beds-.5)+.113*(erosion-.5)+.097*(planeCut-.46);
    float broad=regionWeight(15.);
    float plane=.154+.086*(1.-sediment)+.043*(1.-broad);
    float granite=regionWeight(3.),igneous=clamp(granite+regionWeight(12.),0.,1.);
    float chalk=regionWeight(9.),tilt=igneous*.61+chalk*.23;
    plane*=1.-.31*chalk;
    vec2 X=vec2(p.y+tilt*wp.y,y-tilt*p.y)*plane+vec2(.073*beds,.083*planeCut);
    vec2 Z=vec2(p.x-tilt*wp.y,y+tilt*p.x)*plane+vec2(.5,.12*fieldNoise(p*.035));
    float side=smoothstep(-.49,.49,abs(n.z)-abs(n.x)),cap=smoothstep(.57,.98,abs(n.y));
    vec3 shale=mix(texture2D(cliffColor,X).rgb,texture2D(cliffColor,Z).rgb,side);
    vec3 coarse=gritScan(p*.26+groundWarp(p)*.18);
    vec3 detail=texture2D(cliffColor,vec2(p.x-p.y*.68,y)*.611).rgb;
    float crag=clamp(.19+earthValue(shale)*2.12,.29,1.66);
    float chips=clamp(.39+1.49*earthValue(detail),.56,1.52);
    float dust=clamp(.31+1.39*earthValue(coarse),.59,1.53);
    // Granite and cooled lava fracture in several orientations. Cross
    // their bedding with an oblique mineral face to remove false strata.
    vec2 crossCut=vec2(.83*p.x+.54*p.y,.71*wp.y+.46*p.x-.52*p.y);
    float cleft=clamp(.24+1.99*earthValue(texture2D(cliffColor,
      crossCut*plane*.82+vec2(.51,.21)).rgb),.39,1.52);
    crag=mix(crag,.32*crag+.56*cleft+.12,igneous+.64*chalk);
    // Talus gathers at the shoulder. Keep fractured stone running over
    // the crown instead of fading the entire upper half to smooth dust.
    float top=mix(dust,.48*dust+.52*cleft,igneous+.35*(1.-igneous));
    vec3 col=rock*mix(crag*mix(1.,chips,zoom*.53),top,cap);
    col=mix(col,col*vec3(1.11,1.01,.92),sediment*(.24+.56*beds));
    float joints=smoothstep(.57,.84,planeCut+.083*(chips-1.));
    float basin=smoothstep(.21,.57,planeCut);
    float edge=smoothstep(.47,.67,planeCut)*(1.-joints);
    float weight=.56+.44*zoom;
    col*=1.+weight*(.34*(beds-.5)+.26*(erosion-.5)-.47*joints+.137*edge-.14*(1.-basin));
    if(granite>.001){
      float quartz=smoothstep(.66,.83,split.x+.16*(beds-.5))*(1.-joints);
      float matting=smoothstep(.46,.79,erosion+.27*(beds-.5)+.25*(n.y-.63));
      col=mix(col,col*vec3(.69,.75,.49),granite*matting*.76);
      col+=granite*vec3(.13,.129,.114)*quartz*weight;
    }
    // A broad seam bends across the whole formation, finer cracks within.
    float layers=fieldNoise(vec2(.02*(p.x+p.y),y*.62));
    float strata=fieldNoise(vec2(.058*(p.x-p.y),y*1.83));
    col*=1.+sediment*((layers-.53)*.39+(strata-.51)*.23)*(1.-cap);
    // A broad vein survives the filtered scan at distance. Keep
    // orientation and scale in world metres as the viewer approaches.
    float fold=smoothstep(.24,.74,.47*planeCut+.41*erosion+.12*beds);
    col*=1.+igneous*(1.-zoom)*(.54*(fold-.5)+.19*(basin-.5));
    if(broad>.001){
      // Pale ash seams and violet iron beds follow the same eroded
      // strata across adjacent towers, parting along the fault.
      float bed=fract(.129*y+.17*beds+.035*strata+.013*erosion);
      float ash=smoothstep(.35,.391,bed)*(1.-smoothstep(.436,.53,bed));
      float rust=smoothstep(.56,.68,bed)*(1.-smoothstep(.73,.88,bed));
      float ledge=broad*(1.-cap);
      col*=1.+ledge*rust*vec3(-.26,-.33,.16);
      col=mix(col,vec3(.95,.74,.53)*(.42+.51*crag),ash*ledge*(.38+.39*layers));
    }
    // Steep joints cast narrow lips even on softly interpolated caps.
    // Filter the height signal before taking its screen-space gradient.
    float h=.14*planeCut+.043*joints-.029*edge-.026*chips;
    vec3 sx=dFdx(wp),sy=dFdy(wp),a=cross(sy,n),b=cross(n,sx);
    float jac=dot(sx,a);
    vec3 gap=sign(jac)*(dFdx(h)*a+dFdy(h)*b)/max(abs(jac),.00001);
    float footprint=max(dot(sx,sx),dot(sy,sy));
    gap*=inversesqrt((1.+dot(gap,gap)*3.1)*(1.+footprint*8.));
    float tooth=zoom*(1.-smoothstep(.007,.112,footprint));
    if(tooth>.001){
      vec2 nx=texture2D(cliffNormal,X).rg*2.-1.,nz=texture2D(cliffNormal,Z).rg*2.-1.;
      vec3 grad=mix(vec3(0.,nx.y,nx.x),vec3(nz,0.),side);
      gap+=(grad-n*dot(n,grad))*(.77-.17*sediment)*tooth*(1.-cap);
    }
    n=normalize(n+gap*weight);
    return mix(rock,col,.82+.18*zoom);
    #else
    return rock;
    #endif
  }
  vec3 routeSkin(vec3 old,vec3 localColor,vec2 p,vec3 n,bool path,float amount,inout float gloss){
    if(ecology.w<.5)return old;
    float autumn=regionWeight(4.),heath=regionWeight(9.),birch=regionWeight(2.);
    float basalt=regionWeight(12.),granite=regionWeight(3.),shale=regionWeight(6.);
    float moss=regionWeight(1.),silver=regionWeight(10.),bamboo=regionWeight(8.);
    float pool=regionWeight(5.)+regionWeight(11.),snow=climateB.w,sea=marine.x;
    float field=1.-regionWeight(0.);
    if(field<=0.)return old;
    vec2 warp=groundWarp(p),q=p+warp*.25;
    float eroded=fieldNoise(p*.38+warp*.53);
    // The path carries its local wear coordinate, from bare centre to the
    // exact bank. Break up the interior of the blend with the same erosion
    // map that paints the surrounding terrain. Neither endpoint can drift.
    float margin=path?clamp(tc.x,0.,1.):1.;
    float crumbs=fieldNoise(q*1.14);
    float spread=clamp(1.55*warp.x+1.86*(eroded-.5)+.84*(crumbs-.5),-1.48,1.48);
    float bank=smoothstep(.02,.98,margin+margin*(1.-margin)*spread);
    float patches=smoothstep(.32,.68,eroded*.43+warp.x*.35+crumbs*.37+.133*bank);
    float closeUp=1.-smoothstep(9.,44.,depth);
    vec3 dust=gritScan(q*.315);
    float grit=clamp(.15+1.69*earthValue(dust),.45,1.57);
    float rock=smoothstep(.28,.92,granite+shale+basalt);
    vec3 base=localColor;
    if(rock>.001){
      // Bedrock and gravel share an uninterrupted mineral palette.
      vec3 slate=vec3(.47,.481,.467)+vec3(.154,.127,.097)*eroded;
      slate=mix(slate,vec3(.212,.245,.268)+.112*eroded,basalt);
      slate=mix(slate,vec3(.547,.337,.218)+vec3(.21,.17,.13)*eroded,shale);
      float vein=fieldNoise(q*vec2(.88,.31)+vec2(warp.y,eroded)*.27);
      float plane=smoothstep(.28,.68,patches*.64+.37*bank+.23*(vein-.5));
      float splits=smoothstep(.67,.89,vein)*closeUp;
      float flake=earthValue(localColor);
      // Interleaved fines and clasts disrupt the smooth road-like strip.
      float scree=earthValue(gritScan(mat2(.51,.28,-.28,.51)*q+vec2(.81,1.15)));
      float fleck=smoothstep(.49,.74,scree+.17*eroded);
      vec3 bed=slate*(.49+.87*flake)*(.61+.53*grit)+slate*closeUp*.21*fleck;
      bed=mix(bed,slate*vec3(.95,.922,.84)*grit,plane*.89);
      bed*=1.+closeUp*(.78*(scree-.49)+.23*(vein-.5));
      bed=mix(bed,bed*vec3(1.15,1.07,.91),bank*patches*granite);
      bed+=vec3(.13,.135,.13)*granite*splits*max(.12,grit-.6);
      if(granite>.001){
        // Dry sedge on level shoulders gives way to bare jointed stone.
        // This moisture field is independent of the trail's wear mask.
        vec2 till=divideField(vec2(q.x-.36*q.y,q.y+.7*wp.y)*.019);
        float meadow=.37*till.y+.26*vein+.18*eroded+.19*scree;
        float turf=smoothstep(.36,.58,meadow+.14*(till.x-.47));
        float shelf=smoothstep(.64,.953,n.y+.29*(till.y-.5)-.13*(till.x-.44));
        // Follow the same rock fissures on both sides of the trail. Some
        // sedge creeps toward the centre while streaks of stone cut out
        // across the grass, without another texture lookup or geometry.
        float seam=smoothstep(.35,.64,.41*vein+.39*eroded+.2*crumbs);
        float sedge=mix(bank*bank,1.-(1.-bank)*(1.-bank),seam);
        float pocket=shelf*smoothstep(.29,.49,meadow)*mix(.12*seam,.76+.24*seam,sedge);
        vec3 tussock=mix(vec3(.217,.249,.159),vec3(.447,.476,.207),turf);
        tussock=mix(tussock,vec3(.516,.424,.255),smoothstep(.59,.84,till.x)*turf);
        tussock*=clamp(.38+.45*grit+.53*scree+.39*(eroded-.5),.44,1.46);
        bed=mix(bed*vec3(.846,.87,.913),tussock,granite*pocket*.97);
      }
      bed*=1.+shale*(.071+.18*grit)-.21*basalt*patches;
      base=mix(base,bed,rock);
    }
    if(field-rock-sea-snow>.001){
      // Three scales of material. Bare compacted loam along the line of
      // travel, interleaved colonies, and a humid, dark litter layer beyond.
      vec3 forest=vec3(.36,.242,.159),cover=vec3(.237,.337,.139),mud=vec3(.50,.37,.254);
      #ifdef UB_SURVEY
        forest=texture2D(loamMap,q*.297).rgb;
        cover=texture2D(coverMap,mat2(.194,.093,-.093,.194)*q).rgb;
      #endif
      float lichen=smoothstep(.014,.093,cover.g-cover.r+.014);
      float plants=clamp(.12+.67*bank+.38*moss+.37*heath+.06*bamboo-.26*pool-.18*autumn,0.,1.);
      float duff=earthValue(forest),splash=smoothstep(.21,.43,duff);
      vec3 loam=forest*vec3(1.32,1.39,1.47)+vec3(.068,.057,.043);
      vec3 worn=mix(mud,vec3(.531,.426,.263),moss+bamboo)*grit;
      worn+=vec3(.12,.111,.089)*birch;
      worn=mix(worn,vec3(.48,.424,.31)*grit,heath);
      loam=mix(loam,loam*vec3(1.47,.801,.409),autumn);
      vec3 leaf=mix(loam,worn,clamp(.85-.45*bank-.47*patches-.29*splash,0.,1.));
      vec3 understory=cover*vec3(.96,1.24,.847)+.036;
      understory=mix(understory,localColor*vec3(.78,1.02,.68),moss*.42+bamboo*.19);
      understory=mix(understory,vec3(.302,.299,.165)*(.56+1.24*earthValue(cover)),heath*.81);
      leaf=mix(leaf,understory,plants*clamp(.12+.61*patches+.41*lichen+.19*bank,0.,1.));
      // Wind-polished clearings meander within the same playable width.
      float clearing=(1.-bank*.93)*(.57+.43*eroded);
      float meadow=birch+.6*bamboo+.44*moss+.72*heath+.42*autumn;
      leaf=mix(leaf,worn*vec3(1.37,1.26,1.09),clearing*meadow*.66);
      vec3 green=mix(vec3(.384,.51,.146),vec3(.135,.284,.11),moss+.38*bamboo);
      green=mix(green,vec3(.398,.44,.173),heath);
      leaf=mix(leaf,green*(.46+.33*grit+.83*earthValue(cover)),
        (birch+.64*bamboo+.76*moss+.71*heath)*(.17+.37*lichen+.21*patches)*bank);
      // Root beds and dry banks collect litter between islands of leaves.
      float hollow=smoothstep(.26,.64,.65*eroded+.36*lichen-.24*warp.y);
      leaf*=1.+bank*(.33*(hollow-.54)+.22*(grit-1.)+.25*(splash-.5));
      leaf+=autumn*splash*vec3(.24,.074,.009)*(.36+.51*bank);
      vec3 mudflat=mix(loam*vec3(.85,.96,.78),vec3(.388,.31,.215)*grit,.51);
      if(pool>.001){
        // Wet silt lies in irregular low patches between tussocks. Keep
        // the centre legible and leave the actual slicks to their own pass.
        float runnel=fieldNoise(q*vec2(.39,.84)+warp*.51);
        float fringe=smoothstep(.35,.73,.45*patches+.31*lichen+.35*bank+.32*(runnel-.5));
        float inlet=smoothstep(.59,.73,.54*runnel+.42*eroded+.19*(dust.g-.21)+.16*bank);
        gloss=pool*inlet*(.71-.38*fringe)*smoothstep(.65,.94,n.y);
        vec3 silt=mudflat*vec3(.91,.93,.97)*(.79+.51*eroded);
        vec3 mossBank=understory*vec3(.98,.93,.87)*(.89+.21*runnel);
        mossBank=mix(mossBank,silt,.17*bank+.12*regionWeight(11.));
        leaf=mix(leaf,mix(silt,mossBank,fringe*.9)*(1.-.41*gloss),pool);
      }
      vec3 nightMoss=leaf*vec3(.62,.84,1.21)+vec3(.049,.073,.116);
      nightMoss+=vec3(.049,.248,.232)*splash*smoothstep(.55,.79,eroded)*(.31+lightingPhase.y);
      base=mix(base,mix(leaf,nightMoss,silver),clamp(field-rock-sea-snow,0.,1.));
    }
    if(snow>.001){
      float wind=fieldNoise(vec2(q.x*.62+q.y*.22,q.y*.16));
      float crest=clamp(.22+.39*wind+.41*eroded+.22*(grit-1.),0.,1.);
      vec3 ice=mix(vec3(.294,.561,.746),vec3(.979,.991,1.),crest);
      ice*=.84+.27*earthValue(localColor);
      float scree=smoothstep(.73,.97,bank*.24+.81*patches)*smoothstep(.0,.53,1.1-n.y);
      base=mix(base,mix(ice,dust*.67,scree*.71),snow);
    }
    if(sea>.001){
      float wave=dot(p,vec2(.73,.34))+.22*eroded+.49*warp.y;
      float ridges=sin(wave*20.+1.32*sin(wave*4.1)+4.67*warp.x)*closeUp*
        smoothstep(.19,.65,eroded)*(1.-smoothstep(5.,17.,depth));
      vec3 sand=vec3(.612,.569,.427)*(.93+.19*eroded+.16*(grit-1.)+.067*ridges);
      vec3 rubble=vec3(.405,.448,.325)*(.52+1.08*earthValue(localColor))*grit;
      base=mix(base,mix(sand,rubble,patches*(.15+.81*bank)),sea);
    }
    base*=.87+.28*eroded;
    return mix(old,base*(1.-groundWet*.22),clamp(field*(.72+.28*amount),0.,1.));
  }
  vec3 playaSand(vec3 old,inout vec3 n,float kind,float amount,inout float gloss,inout vec4 rock){
    if(ecology.w<.5||amount<.24)return old;
    vec2 p=wp.xz,warp=groundWarp(p),q=p+warp*.184;
    float pan=fieldNoise(q*.158+warp*.31),lobe=fieldNoise(q*.65);
    float mineral=fieldNoise(q*2.7),high=fieldNoise(q*8.6);
    float nearDetail=1.-smoothstep(8.,39.,depth);
    // Road uses the same world coordinates as the adjoining fans.
    float verge=tc.y< -1000.?1.:clamp(tc.x,0.,1.);
    float shoulder=smoothstep(.02,.98,verge+verge*(1.-verge)*(1.73*warp.y+.94*(lobe-.5)));
    vec3 chips=gritScan(q*.27);
    float stones=clamp(earthValue(chips)*2.02,.37,1.66);
    vec3 pigment;
    if(kind<.5){
      float y=dot(p,vec2(.827,.321))+.68*warp.x+.27*warp.y+.14*lobe;
      float cycles=y*29.31+1.23*sin(y*3.4+5.*pan)+1.03*sin(p.y*.93+.27*mineral);
      float drift=smoothstep(.35,.68,.59*pan+.33*lobe+.23*warp.y+.13*shoulder);
      float footprint=max(fwidth(cycles),.001);
      float reach=nearDetail*drift*(1.-smoothstep(.71,3.8,footprint));
      float ripples=sin(cycles)+.18*sin(cycles*2.+.55);
      n=normalize(n+vec3(.118,0.,.061)*ripples*reach);
      float lee=smoothstep(-.44,.37,n.x+.065*warp.x);
      pigment=mix(vec3(.62,.298,.128),vec3(.942,.773,.509),.084+.48*pan+.25*warp.x+.33*lee);
      float grains=.947+.139*(lobe-.1)+.21*(high-.5)*nearDetail+.13*(stones-1.);
      pigment*=grains+reach*.091*cos(cycles)+.098*(mineral-.5);
    }else if(kind<1.5){
      float fan=smoothstep(.22,.72,.72*pan+.53*warp.y+.48*(lobe-.5)+.2*shoulder);
      float clay=fieldNoise(q*vec2(.63,.094)+warp*.51);
      vec3 base=mix(vec3(.482,.267,.165),vec3(.692,.462,.302),.23+.72*clay+.41*warp.x);
      vec3 slip=mix(vec3(.462,.229,.161),vec3(.679,.428,.32),pan);
      pigment=mix(base,slip,fan*.81);
      float flakes=earthValue(gritScan(mat2(.726,.319,-.319,.726)*q))-.49;
      float bits=clamp(.24+.27*fan+.42*shoulder+.29*mineral,0.,1.);
      pigment*=1.+bits*(stones-1.)+.53*flakes*nearDetail+.093*(high-.5)+.19*(lobe-.5);
      pigment+=vec3(.061,.046,.039)*smoothstep(.62,.85,mineral);
      if(n.y<.85)rock=vec4(base,1.);
    }else{
      // Capillary brine sits between rough, uplifted edges of salt polygons.
      float salt=fieldNoise(q*vec2(.29,.81)+warp*.72);
      vec2 edgeWarp=vec2(noise(q*3.97),noise(q*5.26+7.82))-.5;
      float line=saltSeam(p*.616+warp*.52+vec2(lobe,mineral)*.098+.053*edgeWarp);
      float size=fwidth(line);
      float crust=1.-smoothstep(.022,.106+size,line);
      float fracture=1.-smoothstep(.003,.018+size,line);
      float recede=nearDetail*(1.-smoothstep(.043,.21,size));
      float water=smoothstep(.472,.694,.58*pan+.21*lobe+.34*salt+.21*warp.x)*(1.-.93*crust);
      water*=1.-smoothstep(38.,124.,depth);
      vec3 silt=mix(vec3(.619,.547,.486),vec3(.811,.796,.749),.76*salt+.41*mineral);
      pigment=silt*(.76+.18*stones+.102*lobe+.061*high);
      pigment+=vec3(.127,.146,.173)*(crust-1.42*fracture)*recede*(.39+.74*high);
      pigment=mix(pigment,vec3(.307,.439,.487)*(.81+.22*salt),water*.78);
      gloss=water;
    }
    return mix(old,pigment*(1.-.14*groundWet),smoothstep(.26,.76,amount));
  }
  vec3 movingWater(vec3 paint,inout vec3 n){
    vec2 p=wp.xz;
    float sea=regionWeight(9.)+regionWeight(12.);
    float reed=regionWeight(5.)+regionWeight(11.);
    float t=time*(.73+.33*climateA.w);
    vec2 flow=p*vec2(.48,1.43)-t*vec2(.18,.37);
    vec2 ripple=vec2(fieldNoise(flow),fieldNoise(flow.yx*1.72+vec2(.4*t,.3*t)))-.5;
    vec2 breakUp=vec2(fieldNoise(p*2.17+t*.18),fieldNoise(p.yx*3.24-t*.11))-.5;
    float scale=1.-smoothstep(11.,45.,depth);
    vec2 swell=vec2(fieldNoise(p*vec2(.173,.38)-t*.086),fieldNoise(p.yx*.64+t*.037))-.5;
    vec2 offset=(swell*.115*sea+ripple*(.09+.18*scale)+breakUp*.135*scale*scale)*
      (.83+.53*sea+.61*rain-.16*reed)*(.69+.31*scale);
    float shoal=1.-smoothstep(.17,1.81,min(tc.x,tc.y));
    n=normalize(mix(n,vec3(0.,1.,0.),.85)+vec3(offset.x,0.,offset.y));
    vec3 water=mix(vec3(.063,.157,.142),realmFilm*.51,.44);
    vec3 tide=mix(vec3(.021,.259,.367),vec3(.082,.683,.653),.23+.72*shoal+.23*swell.x);
    water=mix(water,tide,sea);
    vec3 channel=mix(vec3(.029,.364,.326),vec3(.107,.566,.498),regionWeight(5.));
    water=mix(water,channel*(.87+.28*swell.x+.23*shoal),reed);
    float spring=regionWeight(14.);
    if(spring>.02){
      vec3 shoalTint=mix(vec3(.023,.381,.429),vec3(.271,.709,.588),.73*shoal+.24*swell.x);
      water=mix(water,shoalTint*(.94+.23*ripple.x+.16*breakUp.x),spring);
    }
    return mix(water,paint*.58,shoal*.51)*(.97+.24*ripple.x*scale+.19*swell.x);
  }
  // Seamless world-space grain on solid props, fading out as the projected
  // footprint shrinks. Keep the ceramic, animal bodies and authored scans clean.
  vec3 habitatPatina(vec3 color,inout vec3 n,float mat,float mark){
    bool crystal=mat==7.&&mark>.079&&mark<.32;
    if(ecology.w<.5||depth>(crystal?136.:55.)||!(mat==0.||mat==1.||mat==3.||mat==7.||mat==28.))return color;
    if(mat==7.&&mark>.31)return color;
    float fade=crystal?1.-smoothstep(42.,135.,depth):1.-smoothstep(13.,54.,depth);
    vec2 p=wp.xz+wp.y*vec2(.71,-.26);
    vec2 wall=vec2(dot(wp.xz,vec2(.726,.688)),wp.y);
    float high=noise(p*13.8),wide=noise(p*1.72);
    float grain=high-.5;
    vec3 outColor=color;
    float emboss=.0;
    if((mat==3.||mat==1.)&&mark>.25&&mark<.27){
      // Silky vertical fibres and a pale bloom on the cane's raised rim.
      float fibre=noise(wall*vec2(36.,.89)+wide*.38);
      float ridges=noise(vec2(7.7*wall.x+.17*wide,wall.y*.38));
      float joint=smoothstep(.19,.62,abs(n.y));
      outColor=mix(color*(.73+.26*fibre+.29*ridges),color*1.28+vec3(.11,.08,.013),joint*.83);
      emboss=.0022*fibre+.006*ridges;
    }else if(mat==3.){
      // Soft variegation and slight edge discolouration across the canopy.
      float leaf=.67*wide+.33*high;
      outColor*=.84+.32*leaf;
      outColor+=vec3(.064,.046,.006)*smoothstep(.59,.87,leaf)*max(n.y,0.);
      if(mark>.31&&mark<.39){
        float side=abs(tc.x*2.-1.);
        float rib=thinSeam(side,.065,fwidth(side));
        float phase=(tc.y-.19*side+.041*sin(tc.y*6.28))*54.;
        float visible=1.-smoothstep(.56,2.4,fwidth(phase));
        float vein=thinSeam(sin(phase),.084,.07)*visible;
        outColor*=1.-.17*side+.21*vein+.26*rib;
        outColor+=vec3(.043,.061,.012)*rib;
        emboss=.0024*vein+.0065*rib;
      }
    }else if(mat==28.){
      // Rims of corallites catch the light while the central cup stays dark.
      float cells=noise(p*24.6+.38*wide);
      float cup=smoothstep(.59,.79,cells);
      float lip=thinSeam(cells-.59,.074,.044);
      float pores=1.-smoothstep(9.,27.,depth);
      outColor*=.81+.29*wide+pores*(.22*lip-.43*cup);
      outColor+=vec3(.097,.058,.021)*smoothstep(.48,.71,high);
      emboss=(.005*lip-.012*cup)*pores+.011*high;
    }else if(mat==1.){
      if(mark<.21||mark>.24){
        // Cambium under the ridges of the outer bark. Use longitudinal
        // coordinates on curved branches, and a wall projection on twigs.
        vec2 st=materialInfo.x>31.5?tc*vec2(3.13,5.6):wall;
        float bole=noise(st*vec2(3.7,.67));
        float flake=noise(vec2(13.71*st.x+1.24*bole,1.94*st.y));
        float breakage=smoothstep(.48,.8,.67*flake+.26*bole+.19*grain);
        outColor*=vec3(1.09,1.03,.96)*(.84+.23*bole+.16*flake-.27*breakage);
        float damp=regionWeight(5.)+regionWeight(11.)+.53*regionWeight(0.)+.47*regionWeight(1.);
        float lichen=smoothstep(.54,.84,.59*wide+.21*high+.31*max(n.y,0.));
        outColor=mix(outColor,outColor*.52+vec3(.114,.162,.051),damp*lichen);
        emboss=.011*flake+.023*bole-.016*breakage;
      }else emboss=.002*grain;
    }else{
      float ledge=regionWeight(6.)+.29*regionWeight(9.)+regionWeight(15.);
      if(ledge>.01){
        float band=wp.y*12.7+wall.x*.68+1.6*wide+.79*grain;
        float lamina=.55*sin(band)+.31*sin(band*2.9)+.14*sin(band*5.7);
        float strata=1.-smoothstep(.51,2.4,fwidth(band));
        outColor*=1.+ledge*lamina*.21*strata*(1.-abs(n.y)*.71);
      }
      float pale=regionWeight(2.);
      if(pale>.001&&mat==0.){
        float scar=smoothstep(.68,.82,noise(wall*vec2(2.17,24.3)+wide));
        outColor=mix(outColor,outColor*.48,pale*scar*(1.-abs(n.y)));
      }
      float darkStone=regionWeight(3.)+regionWeight(12.);
      if(darkStone>.001){
        float quartz=smoothstep(.73,.88,high)*smoothstep(.39,.54,wide);
        float pits=1.-smoothstep(.18,.32,high);
        outColor+=darkStone*(vec3(.14,.155,.16)*quartz-color*.23*pits);
      }
      float moss=regionWeight(1.)+regionWeight(5.)+regionWeight(11.);
      if(moss>.001){
        float spall=smoothstep(.49,.69,.79*wide+.21*high)*max(0.,n.y);
        outColor=mix(outColor,realmFill*.56,moss*spall*.42);
      }
      float pan=regionWeight(16.),ice=climateB.w+pan;
      if(ice>.01||mark>.08){
        // Fractures inside the body of the crystal have a blue internal
        // edge. Fine inclusion bands follow the tilted cleavage planes.
        vec2 seam=vec2(wp.x-.69*wp.z+.19*wp.y,wp.y+.27*wp.z);
        vec2 chips=divideField(seam*.099+vec2(.11,.41));
        vec2 planes=divideField(vec2(wp.z+.28*wp.x,wp.y-.58*wp.x)*.038+.013*chips.y);
        float strata=fieldNoise(vec2(seam.x*.43,seam.y*2.7+.3*wide));
        float frost=smoothstep(.38,.78,.26*high+.31*chips.y+.32*planes.y+.24*max(0.,n.y));
        float fissure=.66*planes.x+.34*chips.x;
        float breakLine=thinSeam(fissure-.43,.026,.023);
        float facet=thinSeam(fissure-.504,.03,.021);
        outColor*=.61+.28*chips.x+.25*strata+.28*planes.x-.21*breakLine;
        vec3 glint=mix(vec3(.74,.936,1.),vec3(1.,.876,.786),pan);
        outColor=mix(outColor,glint,frost*.37);
        outColor+=glint*(.16*facet+.075*grain);
        emboss=.034*chips.x-.018*breakLine+.019*strata+.003*grain+.061*planes.x;
      }else{
        float nick=smoothstep(.59,.77,wide*.62+high*.38);
        emboss=.012*wide+.004*high-.011*nick;
        outColor*=.92+.19*wide-.14*nick;
      }
    }
    // Reconstruct shallow local relief from the same material samples.
    // Lighting, including the sun direction, controls the resulting ridges.
    vec3 dx=dFdx(wp),dy=dFdy(wp),u=cross(dy,n),v=cross(n,dx);
    float det=dot(dx,u);
    vec3 grad=sign(det)*(dFdx(emboss)*u+dFdy(emboss)*v)/max(abs(det),.000001);
    n=normalize(n-grad*inversesqrt(1.+dot(grad,grad))*fade*.67);
    return mix(color,outColor,fade);
  }
  // Approximate the reflected grove using the vertical projections of its
  // canopy and stilt roots. A root near the ray also dims the water behind it.
  vec2 floodCover(vec2 p){
    vec2 relative=p-floodTile.xy,uv=relative*floodTile.z;
    vec2 edge=abs(relative-shadeFocus.zw);
    vec2 hit=texture2D(groveMap,uv).ba;
    return vec2(hit.x,1.-hit.y)*(1.-smoothstep(13.,17.,max(edge.x,edge.y)));
  }
  vec3 currentLight(vec3 surface,vec3 n,vec3 v,float mat,float mark,float visibility){
    if(ecology.w<.5||!(mat==5.||mat==7.||mat==28.))return surface;
    float nv=clamp(dot(n,v),0.,1.);
    float rim=fifth(1.-nv);
    float night=lightingPhase.y;
    // Local, opaque films on the sloping trail. The meniscus is geometry,
    // so the compact renderer retains the footprint without reflections.
    if(mat==7.&&mark>.961){
      bool ice=mark>.968&&mark<.977;
      bool dust=mark>.977&&mark<.986;
      bool glow=mark>.986;
      vec2 uv=tc*vec2(1.11,1.36);
      float drift=ice?0.:time*.24;
      float grain=fieldNoise(uv*3.1+vec2(.21*drift,-.29*drift));
      float fine=noise(uv*vec2(13.,37.)+grain*4.);
      float swell=sin(uv.y*21.+grain*11.+uv.x*9.-drift*2.);
      float ripple=sin(uv.y*36.+grain*19.+uv.x*12.-drift*3.+swell*1.4)*.58+fine*.59-.295;
      if(dust)return surface*(.85+.24*fine+.061*ripple);
      if(ice){
        float cracks=1.-smoothstep(.0,.029,abs(grain-.47));
        return surface*(.76+.32*grain)+vec3(.69,.87,.96)*(.28*cracks+.18*rim+.055*fine)*(1.-.67*night);
      }
      if(glow){
        float vein=1.-smoothstep(.01,.101,abs(grain+.047*ripple-.49));
        return surface*(.73+.33*grain)+vec3(.17,.61,.89)*vein*(.27+.32*night+.11*ripple);
      }
      vec3 lens=normalize(n+vec3((grain-.5)*.24,0.,.044*ripple));
      vec3 R=reflect(-v,lens);
      vec3 reflection=mix(poolHorizon,poolZenith,smoothstep(.03,.78,R.y));
      float flare=pow(max(0.,dot(R,sun)),98.)*visibility;
      float reach=smoothstep(.29,.81,ripple)*smoothstep(.46,.79,fine);
      return mix(surface*(.81+.24*grain),reflection,.104+.51*rim+.054*ripple)
             +keyTone*lightingPhase.x*(.84*flare+.28*reach);
    }
    bool crystal=mat==7.&&mark>.079&&mark<.32;
    if(crystal&&mark>.14&&mark<.18){
      vec2 facet=vec2(wp.x+wp.z*.67,wp.y+.43*wp.z);
      float seams=fieldNoise(facet*.77+wp.xz*.08);
      float ice=regionWeight(7.);
      float cracks=1.-smoothstep(.0,.021,abs(seams-.47));
      float stria=noise(vec2(facet.x*1.89+seams*2.,facet.y*.48));
      surface*=.82+.27*seams+.13*stria;
      surface+=vec3(.61,.87,1.)*(.105*cracks+.049*stria+.15*rim)*ice*(1.-.63*night);
    }
    bool river=mat==5.;
    if(river||crystal){
      vec3 R=reflect(-v,n);
      float ocean=regionWeight(9.)+regionWeight(12.);
      float close=1.-smoothstep(.0,3.53,min(tc.x,tc.y));
      vec2 uv=R.xz*(.327/(max(0.,R.y)+.375))*cloudDeck.z+cloudDeck.xy;
      float clouds=texture2D(reflectionSky,uv).r;
      vec3 sky=mix(poolHorizon,poolZenith,smoothstep(.02,.85,R.y));
      sky=mix(sky,poolHorizon,smoothstep(.48,.74,clouds-cloudDeck.w)*.54);
      vec2 canopy=wp.xz*.052+R.xz*(.31+.44*R.y);
      float leaves=texture2D(canopyMap,canopy).r;
      vec3 shore=mix(realmBed*.32,realmFill*.51,leaves)*ambientTone;
      float wetland=regionWeight(5.)+regionWeight(11.);
      float reach=mix(.051,.41*close+.23*leaves,climateA.z);
      reach=mix(reach,.16*close+.21*(1.-leaves)-.052,wetland);
      float window=smoothstep(-.06,.21,R.y-reach*(1.-ocean));
      vec3 reflection=mix(shore,sky,window);
      reflection=mix(reflection,reflection*vec3(.67,1.,.89),wetland*.77);
      reflection=mix(reflection,vec3(.085,.47,.59)*marine.z,marine.x);
      float fres=crystal?.031+.29*rim:.083+.62*rim+.097*ocean+.103*wetland;
      surface=mix(surface,reflection,clamp(fres,0.,.88));
      float glint=pow(max(0.,dot(R,sun)),crystal?94.:163.)*visibility*lightingPhase.x;
      surface+=glint*keyTone*(.41+.62*realmLight.x);
      if(crystal&&mark>.18)surface+=rim*realmEdge*.091;
      if(river){
        vec2 p=wp.xz;
        float tide=fieldNoise(p*.58+vec2(-time*.14,.12*time));
        float fine=fieldNoise(p*2.31+vec2(.12*time,-time*.13));
        float surge=noise(p*vec2(.91,.34)+vec2(.43*time,.11*time));
        float lace=noise(p*vec2(4.7,7.1)+fine*2.+time*.13);
        float wave=(tc.x+time*.94+1.83*tide+.93*surge+.44*fine)*2.33;
        float runup=pow(max(0.,sin(wave)),3.)*(1.-smoothstep(.1,6.6,tc.x));
        runup*=smoothstep(.21,.72,.47*lace+.38*surge+.36*fine);
        float edge=1.-smoothstep(.032,.19+.42*ocean,min(tc.x,tc.y)+.24*(tide-.5));
        float foam=(edge*.49+.89*runup*ocean+.36*ocean*max(.0,tide+fine-1.18));
        if(ocean*floodTile.w>.001&&depth<39.){
          float rock=floodCover(p+vec2(fine-.5,surge-.5)*.49).x;
          float swell=rock+.044*sin(time*1.77+p.y*.19)+.13*(tide-.5);
          float fringe=smoothstep(.04,.31,rock)*(1.-smoothstep(.59,.87,rock));
          float comb=smoothstep(.21,.89,cos(swell*23.-time*1.95+1.81*fine));
          float brash=smoothstep(.28,.72,.56*lace+.44*fine);
          float shoal=fringe*ocean*(1.-smoothstep(20.,39.,depth));
          foam+=shoal*(.046+.53*comb+.41*brash);
          surface+=shoal*vec3(.024,.121,.092)*ambientTone;
        }
        float white=clamp(foam*(.41+.79*fine)*(.36+1.29*ocean+.18*rain),0.,.94);
        white*=1.-smoothstep(22.,76.,depth);
        surface=mix(surface,vec3(.791,.884,.852)*ambientTone*(.64+.44*visibility),white);
        if(wetland*floodTile.w>.001&&depth<36.){
          // Use root positions for reflected silhouettes and the short
          // wave train only. The light pass already shades the water.
          vec2 bend=R.xz+vec2(fine-.5,lace-.5)*.093;
          vec2 woody=floodCover(p+bend*1.03);
          vec2 trunk=floodCover(p+bend*2.39);
          vec2 overhead=floodCover(p+bend*(3.74/max(.33,R.y+.27)));
          float shade=clamp(.65*overhead.y+.24*trunk.y+.41*woody.x+.29*trunk.x,0.,1.);
          vec2 base=floodCover(p);
          float detail=wetland*(1.-smoothstep(15.,36.,depth));
          float d=base.x;
          float roll=sin(26.4*d+1.41*time+2.87*fine);
          float ring=smoothstep(.72,.97,roll)*smoothstep(.047,.3,d)*(1.-smoothstep(.54,.91,d));
          vec3 glade=mix(poolHorizon,poolZenith,.42)*vec3(.61,.79,.78);
          vec3 cover=mix(glade,shore*.74,smoothstep(.19,.62,shade+.19*(lace-.5)));
          // Warm mirror fragments among the reflected trunks, modulated by
          // the shared wave field so the banks continue across the seams.
          float sheets=smoothstep(.55,.78,.62*fine+.42*lace);
          surface=mix(surface,cover,detail*(.12+.19*rim+.25*shade));
          surface+=glade*sheets*detail*(.29+.48*visibility)*(1.-.67*shade);
          surface+=glade*detail*ring*(.094+.37*lace)*(.4+.6*visibility);
          surface+=vec3(.046,.27,.25)*ring*detail*night;
        }
        if(wetland*night>.005){
          float plankton=smoothstep(.59,.83,tide+.23*surge-.16);
          float glimmer=smoothstep(.68,.92,lace)*smoothstep(.28,.65,fine);
          vec3 lanterns=mix(vec3(.39,.53,.17),vec3(.083,.61,.49),regionWeight(11.));
          surface+=lanterns*night*wetland*(.097*plankton+.67*glimmer)*(.37+.63*close)*(1.-smoothstep(13.,31.,depth));
        }
      }
    }
    #if !defined(UB_HOME) || UB_HOME == 1
    if(mat==7.&&mark>.76&&mark<.87&&regionWeight(1.)>.001){
      // White water streaks down the rock in several streams, with
      // persistent dark channels and a turbulent foot at each impact.
      float across=wp.z+.47*wp.x;
      float flow=wp.y+time*4.85;
      float vein=noise(vec2(across*3.1,wp.y*.29));
      vec2 q=vec2(across+.09*vein,flow);
      float jets=noise(q*vec2(16.7,.74));
      float air=noise(q*vec2(8.9,1.97)+jets*.41);
      float eddy=fieldNoise(wp.xz*1.64+vec2(time*.31,time*-.18));
      float drop=smoothstep(.819,.824,mark),surge=smoothstep(.844,.85,mark);
      float foam=smoothstep(.36,.88,.34*jets+.38*air+.41*vein+.39*surge);
      vec3 falls=mix(vec3(.092,.34,.36),vec3(.88,.965,.949),foam);
      vec3 pool=mix(vec3(.032,.219,.216),vec3(.19,.62,.538),eddy);
      pool+=mix(poolHorizon,poolZenith,.42)*(.37*rim+.42*smoothstep(.62,.87,eddy));
      vec3 fresh=mix(pool,falls,drop)*(.22+.78*ambientTone)*(.74+.26*visibility);
      surface=mix(surface,fresh*(1.-.63*night),.87);
    }
    #endif
    if(mat==7.&&mark>.47&&mark<.74){
      float shimmer=.87+.13*sin(wp.x*2.64+wp.z*.97+time*1.71+wp.y);
      if(mark>.51&&mark<.53){
        float spores=noise(wp.xz*17.82+wp.y*.87);
        float under=smoothstep(-.4,.51,-n.y);
        float fractal=fieldNoise(wp.xz*2.8+wp.y*.66);
        surface*=.69+.41*fractal;
        #if !defined(UB_HOME) || UB_HOME == 10
        if(mark<.52&&under>.01&&depth<46.){
          // Radial lamellae meet the offset stalk in model space. Long
          // and short ridges split at the lip of each translucent cap.
          vec2 off=lp.xz-vec2(1.13,-.09);
          float r=length(off);
          float phase=atan(off.y,off.x)*47.+.41*sin(r*2.23)+.48*fractal;
          float gill=.5+.5*cos(phase);
          float crease=smoothstep(.4,.96,gill)+smoothstep(2.,4.,r)*.51*smoothstep(.18,.81,-cos(phase));
          float clear=under*smoothstep(.73,1.69,r)*(1.-smoothstep(19.,46.,depth));
          surface*=1.-clear*.26*crease;
          surface+=clear*vec3(.36,.79,.92)*(.07+.34*night)*(.37+.64*(1.-crease));
        }
        #endif
        surface+=mix(C,vec3(.31,.91,1.),.59*under)*(.11+.48*night)*(.57+.43*under)*shimmer;
        surface+=vec3(.55,.89,1.)*smoothstep(.78,.96,spores)*(.24+.67*night);
      }else surface+=C*(.14+.74*night)*shimmer*(.83+.18*rim);
    }
    if(mat==7.&&mark>.34&&mark<.41){
      float emission=smoothstep(.57,.84,noise(wp.xz*7.1+wp.y));
      surface+=realmAccent*.55*emission*night;
    }
    if(mat==28.&&night>.001){
      // Sparse colonies on real reef faces. Both projections use vertical
      // detail so an upright pier cannot turn a pinprick into a light bar.
      vec2 reefFace=vec2(.73*wp.x+.68*wp.z,wp.y+.27*wp.z);
      float colony=fieldNoise(reefFace*.91+wp.xz*.37);
      float spore=noise(reefFace*24.9+wp.zx*8.6);
      float dots=smoothstep(.62,.85,spore)*smoothstep(.42,.71,colony);
      float aspect=.48+.52*abs(n.y);
      surface+=vec3(.069,.38,.42)*night*aspect*(.13*colony+dots)*(1.-smoothstep(15.,42.,depth));
    }
    return surface;
  }
  // Reuse the broad canopy shade already computed for the surface.
  // Single shadow texels and artificial openings used to stretch into
  // bright, moving lines between the rider and the trees.
  vec3 scatterAir(vec3 lit,vec3 v,float sky){
    if(ecology.w<.5||inside>.92)return lit;
    float len=length(wp-eye),distanceFade=1.-exp(-.042*max(0.,len-1.6));
    float low=1.-smoothstep(.05,.46,abs(v.y));
    float path=distanceFade*smoothstep(5.5,16.,len);
    float toward=clamp(dot(-v,sun),0.,1.);
    float cos2=toward*toward;
    float glade=climateA.z*lightingPhase.x*(1.-marine.x)*(1.-rain*.91);
    float phase=rayColor.w+.53*cos2*cos2*cos2+glade*(.114+.69*cos2);
    float openSky=.28+.66*sky;
    float fill=mix(.55,openSky*openSky,smoothstep(.0,.56,glade));
    vec3 scatter=rayColor.rgb*(fill*phase*path);
    float peak=max(scatter.r,max(scatter.g,scatter.b));
    lit+=scatter*(1.-lit*.83)/(1.+1.68*glade*peak);
    return mix(lit,airColor.rgb,airColor.w*low*distanceFade);
  }
`;
