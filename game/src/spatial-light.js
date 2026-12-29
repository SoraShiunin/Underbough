// Blood supplies per-view radiance. GLSL shades each visible fragment.
globalThis.ubLightQuality=`
  uniform highp sampler2DShadow lightDepth;
  uniform mat3 lightFrame,farLightFrame;
  uniform vec3 lightCenter,farLightCenter;
  uniform vec2 lightSnap,farLightSnap;
  // XY atlas width fractions, distant height fraction, distant texel step.
  uniform vec4 shadowAtlas;
  uniform float shadowStep,shadowAspect;
  uniform sampler2D reflectionSky;
  // climateA = directness, penumbra, canopy closure, wind
  // climateB = humidity, storm envelope, airborne dust, snow weight
  uniform vec4 ecology,climateA,climateB,realmLight,cloudDeck;
  uniform vec3 realmBed,realmEdge,realmFilm,realmAccent,realmHaze,realmFill,glowTint;
  uniform vec4 glowPoint;
  // Lighting colors are uniform across a frame. Decode them once, in the renderer.
  uniform vec3 keyLight,ambientLight,bedLight,fillLight,horizonLight,zenithLight,lampLight;
  uniform vec4 bounceLow,bounceHigh,directColor,airColor,rayColor;
  float regionWeight(float id);
  float cloudPass(vec3 world){
    if(ecology.w<.5)return 1.;
    vec2 ground=world.xz*.0039+.327*sun.xz/(max(0.,sun.y)+.375);
    float cover=texture2D(reflectionSky,ground*cloudDeck.z+cloudDeck.xy).r;
    float shade=smoothstep(.35,.68,cover+.12*realmLight.z-.06*opening-cloudDeck.w);
    return 1.-shade*(.12+.30*realmLight.z+.15*climateB.y)*(1.-marine.x*.73);
  }

  float sunWeight(vec3 relative,vec2 snap){
    // Fade about the continuously moving focus, sample on the snapped grid.
    // The guard band keeps all comparisons within the selected atlas tile.
    vec3 reach=abs(relative+vec3(snap,0.));
    return (1.-smoothstep(.31,.475,max(reach.x,reach.y)))*(1.-smoothstep(.37,.48,reach.z));
  }
  float closeSun(vec3 relative,vec3 n,float slope,float footprint){
    vec3 local=lightFrame*n;
    vec2 gradient=clamp(local.xy*(shadowAspect/max(.00068,-local.z)),vec2(-1.),vec2(1.));
    vec3 pos=relative+.5;
    pos.z-=.000082+.00025*slope;
    pos+=local*((.58+.86*slope)*64.*shadowStep);
    float radius=shadowStep*(1.+.82*climateA.y+1.23*footprint);
    vec2 d=vec2(.41,1.08)*radius,ortho=vec2(-d.y,d.x);
    vec3 a=vec3(d,dot(gradient,d)),b=vec3(ortho,dot(gradient,ortho));
    // Project the depth slope in tile coordinates before scaling the UVs.
    pos.x*=shadowAtlas.x;a.x*=shadowAtlas.x;b.x*=shadowAtlas.x;
    float lit=texture(lightDepth,pos-a)+texture(lightDepth,pos+a)+texture(lightDepth,pos-b)+texture(lightDepth,pos+b);
    if(realmLight.w<.5&&ecology.w>.5){
      vec3 c=(a+b)*.91,e=(a-b)*.91;
      lit+=.71*(texture(lightDepth,pos-c)+texture(lightDepth,pos+c)+texture(lightDepth,pos-e)+texture(lightDepth,pos+e));
      return (lit+1.42*texture(lightDepth,pos))/8.26;
    }
    return lit*.25;
  }
  float distantSun(vec3 relative,vec3 n,float slope){
    // 192 m span and 384 m depth. The comparison sampler already blends
    // four neighbouring depths per tap, so use a narrower filter out here.
    vec3 local=farLightFrame*n;
    vec2 gradient=clamp(local.xy*(.25/max(.000312,-local.z)),vec2(-1.),vec2(1.));
    vec3 pos=relative+.5;
    pos.z-=.00010+.00028*slope;
    pos+=local*((.50+.78*slope)*192.*shadowAtlas.w);
    vec2 d=vec2(.31,.65)*shadowAtlas.w*(1.+.38*climateA.y),ortho=vec2(-d.y,d.x);
    vec3 a=vec3(d*shadowAtlas.yz,dot(gradient,d));
    pos.xy=pos.xy*shadowAtlas.yz+vec2(shadowAtlas.x,0.);
    float lit=texture(lightDepth,pos-a)+texture(lightDepth,pos+a);
    if(realmLight.w>.5)return lit*.5;
    vec3 b=vec3(ortho*shadowAtlas.yz,dot(gradient,ortho));
    return (lit+texture(lightDepth,pos-b)+texture(lightDepth,pos+b))*.25;
  }
  float sunVisibility(){
    // Evaluate screen derivatives before taking divergent tile branches.
    vec3 dx=dFdx(wp),dy=dFdy(wp);
    vec3 inner=lightFrame*(wp-lightCenter);
    float closeWeight=sunWeight(inner,lightSnap);
    vec3 outer=vec3(0.);
    float farWeight=0.;
    if(closeWeight<.999&&shadowAtlas.w>0.){
      outer=farLightFrame*(wp-farLightCenter);
      // Keep the grazing-sun reach inside the populated scenery corridor.
      float horizon=1.-smoothstep(118.,158.,depth);
      farWeight=(1.-closeWeight)*sunWeight(outer,farLightSnap)*horizon;
    }
    if(closeWeight+farWeight<=.001)return 1.;
    vec3 face=cross(dx,dy);
    face*=inversesqrt(max(1.e-19,dot(face,face)));
    vec3 n=face*sign(dot(face,sun));
    float slope=1.-abs(dot(n,sun)),shade=0.;
    if(closeWeight>.001){
      float footprint=smoothstep(.04,.31,sqrt(max(dot(dx,dx),dot(dy,dy))));
      shade=closeWeight*(1.-closeSun(inner,n,slope,footprint));
    }
    // Complementary weights keep a shared caster from darkening twice.
    if(farWeight>.001)shade+=farWeight*(1.-distantSun(outer,n,slope));
    return 1.-shade*mix(.58,1.,climateA.x);
  }

  vec3 scannedNormal(vec3 axis,float height){
    // Surface-gradient bump mapping. Reject silhouettes and let the relief
    // fall away before a pixel footprint grows larger than the grain.
    vec3 dx=dFdx(wp),dy=dFdy(wp);
    vec3 u=cross(dy,axis),v=cross(axis,dx);
    float det=dot(dx,u);
    vec3 grad=(dFdx(height)*u+dFdy(height)*v)*sign(det)/max(1.e-9,abs(det));
    float area=max(dot(dx,dx),dot(dy,dy));
    float fade=(1.-smoothstep(.002,.021,area))*(1.-smoothstep(.27,.98,length(grad)));
    return normalize(axis-grad*fade);
  }

  vec3 linearPaint(vec3 a){return pow(max(a,vec3(0.)),vec3(2.2));}
  vec3 film(vec3 light){
    // Compress only bright reflections. Keep midtones and the ceramic stripe.
    vec3 d=max(light,vec3(0.)),k=max(d-.63,vec3(0.));
    return pow(min(d,vec3(.63))+.37*k/(k+.37),vec3(.45454545));
  }
  float fifth(float x){float u=x*x;return u*u*x;}
  vec3 daylight(vec3 albedo,vec3 n,vec3 v,float mat,float visibility,float canopyLight,
                float broad,float rough,float sheen,bool leaves,bool ceramic,float forestFloor){
    vec3 H=normalize(v+sun);
    float nv=clamp(dot(n,v),.001,1.),nl=clamp(dot(n,sun),0.,1.);
    float nh=max(dot(n,H),0.),vh=max(dot(v,H),0.);
    // GGX normal distribution with Smith visibility and Schlick Fresnel.
    float a=rough*rough,a2=a*a;
    float d=nh*nh*(a2-1.)+1.,distribution=a2/(3.141593*d*d);
    float gv=nl*sqrt(nv*nv*(1.-a2)+a2);
    float gl=nv*sqrt(nl*nl*(1.-a2)+a2);
    float F=.037+.963*fifth(1.-vh);
    float highlight=min(3.9,distribution*.5/max(gv+gl,.001)*F)*sheen;
    float sky=.5+.5*n.y;
    float sunPower=(.78+.55*canopyLight)*(1.+bounceHigh.w*(.13+.66*canopyLight*canopyLight));
    float occlusion=ceramic?1.:visibility;
    vec3 bounce=mix(bounceLow.rgb,bounceHigh.rgb,sky)*(.77+.23*broad)*(.85+.15*occlusion);
    if(ecology.w>.5)bounce*=.80+.20*occlusion;
    bounce+=vec3(.014,.025,.048)*bounceLow.w*(.46+.54*sky);
    vec3 paint=linearPaint(albedo);
    vec3 lit=paint*bounce;
    float back=0.;
    if(leaves){
      // A thin leaf transmits light from its reverse face and glows toward the sun.
      back=max(-dot(n,sun),0.)*.51+.22*pow(max(dot(-v,sun),0.),4.);
      lit+=paint*ambientLight*.18;
      nl=.23+.69*nl;
      if(ecology.w>.5){
        // Thin light catching the edges of leaves. Direct shadows still
        // come from the same depth map as the ground and ceramic.
        float translucency=smoothstep(.04,.62,dot(-v,sun));
        back+=translucency*(.42+.41*canopyLight)*lightingPhase.x;
        lit+=paint*ambientLight*vec3(.07,.085,.025)*sky;
      }
    }
    lit+=(paint*(nl*(1.-F)+back)+vec3(highlight*nl))*directColor.rgb*(sunPower*visibility);
    if(ecology.w>.5&&mat==2.&&materialInfo.y>.28){
      float amber=directColor.w*(1.-forestFloor);
      float pool=(.17+.83*visibility)*(.14+.86*canopyLight);
      float glaze=.024+.26*fifth(1.-nv);
      lit+=vec3(1.,.51,.19)*amber*(.064*pool+.039*sky)*paint;
      lit+=keyLight*vec3(1.,.79,.49)*glaze*amber*(.17+.83*pool)*(.42+.64*sky);
    }
    if(ceramic){
      // A glazed surface picks up the horizon, dark track and canopy above.
      vec3 R=reflect(-v,n);
      vec3 zenith=zenithLight,horizon=horizonLight;
      float skyBand=smoothstep(-.11,.12,R.y);
      vec3 skyCol=mix(horizon,zenith,smoothstep(.03,.94,R.y));
      float leavesAbove=texture2D(canopyMap,wp.xz*.014+R.xz*.24).r;
      float cirrus=texture2D(reflectionSky,R.xz*(.327/(max(.0,R.y)+.375))*cloudDeck.z+cloudDeck.xy).r-cloudDeck.w;
      skyCol=mix(skyCol,horizon*1.34,smoothstep(.47,.67,cirrus));
      skyCol*=mix(.29+.71*leavesAbove,1.,ecology.w>.5?1.-climateA.z:desertLight);
      skyCol=mix(skyCol,vec3(.043,.39,.52)*(.53+.62*cirrus)*marine.z,marine.x);
      vec3 ground=mix(vec3(.058,.071,.04),vec3(.38,.184,.073),desertLight);
      if(ecology.w>.5)ground=mix(ground,bedLight,.77);
      vec3 reflection=mix(ground*ambientLight,skyCol,skyBand);
      float rim=.085+.71*fifth(1.-nv);
      // Soft unglazed clay and a thin nacre layer respond to the same sky.
      if(sheen<.5)rim*=.19;
      if(sheen>1.25){
        float incidence=1.-nv;
        vec3 orient=.5+.5*cos(vec3(0.,2.094,4.189)+incidence*8.6);
        reflection*=mix(vec3(1.),.67+.88*orient,.68);
        lit+=orient*incidence*(.067+.19*incidence)*ambientLight;
        rim=.15+.81*fifth(incidence);
      }
      lit=mix(lit,reflection,rim);
      float horizonGloss=exp(-abs(R.y-.09)*11.)*skyBand;
      lit+=min(1.,sheen)*horizon*(.062*horizonGloss+.028*skyBand)*mix(.53,1.,visibility)*(1.-.77*marine.x);
      lit+=paint*(.057+.09*lightingPhase.y)*ambientLight;
      lit*=.70+.30*smoothstep(-.76,.29,n.y);
    }
    if(glowPoint.w>0.){
      vec3 L=glowPoint.xyz-wp;
      float radius2=glowPoint.w*glowPoint.w,d2=dot(L,L);
      float halo=1.-smoothstep(.0,radius2,d2);
      float response=max(.0,dot(n,L)*inversesqrt(max(d2,.001)));
      lit+=lampLight*halo*halo*(.13+.87*response)*(.037+paint*.26);
    }
    if(mat>30.5&&materialInfo.y>.319)lit*=.79;
    return film(lit);
  }
`;
