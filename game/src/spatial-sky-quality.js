// Blood WebGL2 sky pass. Reuse the weather palette and the renderer's seeded
// cloud field. All detail moves in world or sky coordinates, never on screen.
globalThis.ubWatershed = `
  uniform sampler2D horizonMap;
  uniform vec4 salar;
  // The ridgelines contain no sky. A short overlap closes the cylinder.
  // Premultiply before fading so that thin peaks retain their edge colour.
  vec4 watershed(float u,float v,float row){
    float y=(row*339.+6.+clamp(v,0.,1.)*324.)/1024.;
    vec4 a=texture2D(horizonMap,vec2(.934*u,y));
    a.a=smoothstep(.18,.87,a.a);
    a.rgb*=a.a;
    if(u<.065){
      vec4 b=texture2D(horizonMap,vec2(.934*(1.+u),y));
      b.a=smoothstep(.18,.87,b.a);
      b.rgb*=b.a;
      a=mix(b,a,smoothstep(.0,.065,u));
    }
    return a;
  }
  float ridgeAzimuth(vec2 d,vec2 eyeXZ,float pan){
    float angle=atan(d.x,d.y);
    float drift=.032*sin(eyeXZ.x*.002)*d.y-.018*sin(eyeXZ.y*.0012)*d.x;
    return fract(angle*.47746483+.528+.36*pan+drift+.024*sin(angle*5.));
  }
  // A separate angular frequency, range and parallax for the foothills.
  // Use the same coordinates in the reflection on the salt flats.
  vec2 spurView(vec2 d,vec2 eyeXZ,float level,float height){
    float angle=atan(d.x,d.y);
    vec2 shift=sin(eyeXZ*.0021);
    float u=angle*.318309886+.183+.052*dot(shift,vec2(d.y,-d.x))+.026*sin(angle*3.);
    float reach=height*(.59+.079*d.x+.048*sin(angle*5.));
    return vec2(fract(u),1.-(level+.069)/(reach+.069));
  }
  vec3 salarSlope(vec3 c){
    // Windblown gypsum on the high ridges, violet strata beneath.
    vec3 stone=vec3(.195,.109,.173)*max(0.,c.b-c.r)*2.1;
    return c*vec3(1.02,.92,.89)+stone;
  }
`;
globalThis.ubQualitySky = `precision highp float;varying vec2 view;
  uniform vec3 right,up,forward,sun,moon,sunTint;
  uniform vec3 horizon,zenith,mist,cloudBase,cloudRim,marine,marineEye;
  uniform vec4 eventSky;uniform vec2 lens;uniform float rain,inside,time,opening,clouds,night,solar,lunar;
  uniform sampler2D cloudMap;
  uniform vec4 rangeRows,foothills;
  uniform vec4 skyWeather,skyArt,cloudDeck,skyRanges;
  uniform float skyGrade;
  uniform vec3 skyBeam;

  // The field's sheared blue streaks repeat in x only. Ease them into the
  // periodic red density at the v wrap, including on the moving surface.
  vec2 field(vec2 uv){
    vec2 sampleRB=texture2D(cloudMap,uv).rb;
    float seam=abs(fract(uv.y+.5)-.5);
    return vec2(sampleRB.x,mix(sampleRB.x,sampleRB.y,smoothstep(.004,.064,seam)));
  }

  // A folded ribbon against the geomagnetic sky. Its lower edge stays
  // brighter than the upper veil and the whole curtain passes behind clouds.
  vec3 polarLight(vec3 ray){
    float angle=atan(ray.x,ray.z);
    float phase=angle*3.4+time*.044;
    float base=.14+.092*sin(phase)+.043*sin(phase*2.35+.63*sin(time*.18));
    float above=ray.y-base;
    float wash=smoothstep(-.046,.028,above)*exp(-max(0.,above)*6.81);
    vec2 filament=field(vec2(angle*3.72+time*.013,ray.y*.14+.41));
    float strand=.32+.68*smoothstep(.15,.83,filament.x+.22*filament.y);
    return mix(vec3(.11,.88,.61),vec3(.39,.23,.91),smoothstep(.0,.32,above))*wash*strand;
  }
  ${globalThis.ubWatershed}
  // Row three is a second aspect of the alpine strip, seen over the
  // salar. Cross-fade neighbouring views without sliding the skyline.
  vec4 ridgeView(float u,float v,float row){
    if(row<2.5){
      vec4 r=watershed(u,v,row);
      if(row>1.5){
        // The distant canopy follows the season of the living trees. On
        // the exposed basalt coast the same relief reads as slate headland.
        float tone=dot(r.rgb,vec3(.29,.57,.14));
        float mineral=1.-smoothstep(.36,.63,foothills.g);
        float strength=.45+.45*mineral;
        r.rgb=mix(r.rgb,tone*foothills.rgb*1.49,strength);
      }
      return r;
    }
    vec4 r=watershed(fract(u+.36),v,0.);
    return vec4(salarSlope(r.rgb),r.a);
  }
  // Two ranges beyond the outermost 460 m terrain. Direction on a unit
  // circle is seamless across north, even when the camera rolls past 180°.
  // The farther watershed has less parallax and a cooler aerial tint.
  vec3 ranges(vec3 sky,vec3 ray){
    float reach=skyRanges.x;
    if(reach<=.001||abs(ray.y)>.62)return sky;
    vec2 d=normalize(ray.xz);
    // The entire valley descends with the route. A flat panorama creates a
    // wall across the far end of the downhill run and vanishes in reverse.
    float level=ray.y/length(ray.xz)+skyGrade*d.y;
    if(level>reach*1.54)return sky;
    float coast=1.-skyRanges.y*smoothstep(-.075,.33,d.x);
    float height=reach*coast;
    if(height<.0001)return sky;
    if(rangeRows.w>.5){
      float u=ridgeAzimuth(d,marineEye.xz,0.);
      float v=1.-(level+.037)/(height+.037);
      if(v<=0.)return sky;
      vec4 ridge=ridgeView(u,v,rangeRows.x);
      if(rangeRows.x!=rangeRows.y)
        ridge=mix(ridge,ridgeView(u,v,rangeRows.y),rangeRows.z);
      float day=solar*(1.-.53*rain),lowSun=1.-smoothstep(.07,.51,sun.y);
      vec3 light=mix(vec3(.18,.256,.43),mix(vec3(1.09,1.08,1.06),vec3(1.27,.735,.505),lowSun),day);
      float shade=dot(d,skyBeam.xz);
      light*=1.+.063*day*shade;
      float fog=clamp(.07+.35*v*v+.51*rain+.14*skyWeather.y+.17*skyWeather.z,.04,.94);
      vec3 slopes=mix(ridge.rgb*light,mix(horizon,mist,.33)*ridge.a,fog);
      float fade=coast*(1.-smoothstep(.034,.18,-level));
      sky=sky*(1.-ridge.a*fade)+slopes*fade;
      if(v>.19&&foothills.w>.001){
        vec2 st=spurView(d,marineEye.xz,level,height);
        if(st.y>.0&&st.y<1.){
          vec4 spur=ridgeView(st.x,st.y,rangeRows.x);
          if(rangeRows.x!=rangeRows.y)
            spur=mix(spur,ridgeView(st.x,st.y,rangeRows.y),rangeRows.z);
          vec3 slope=spur.rgb*light*(.5+.57*foothills.rgb);
          float nearAir=clamp(.05+.22*st.y*st.y+.48*rain+.11*skyWeather.y+.14*skyWeather.z,.04,.89);
          vec3 rim=mix(slope,mist*spur.a,nearAir);
          sky+=(rim-sky*spur.a)*min(1.,foothills.w)*coast*(1.-smoothstep(.89,1.,st.y));
        }
      }
      return sky;
    }
    vec2 p=d+marineEye.xz*.000139;
    vec2 grain=texture2D(cloudMap,p*.46+vec2(.31,.61)).rb;
    vec2 ridge=texture2D(cloudMap,p*1.32+vec2(.23,.89)).rb;
    vec2 ledge=texture2D(cloudMap,p*3.79).rb;
    float teeth=texture2D(cloudMap,p*7.83).r;
    float crest=height*(.049+.69*grain.x+.51*ridge.x+.13*ledge.x+.099*(teeth-.5));
    float alpine=skyRanges.z;
    crest+=height*alpine*(.2+.49*abs(ridge.x-ridge.y)+.16*ledge.y);
    float air=(1.-smoothstep(.0,.63,rain)*.6)*coast*(1.-smoothstep(.08,.31,-level));
    float rim=1.-smoothstep(crest-.0022,crest+.0022,level);
    vec3 stone=mix(vec3(.48,.56,.67),vec3(.76,.55,.49),skyRanges.w);
    float fold=texture2D(cloudMap,p*1.83+vec2(ray.y*1.39,ray.y*.34)).r;
    vec3 sunlit=mix(stone,vec3(.92,.805,.696),.22+.25*dot(d,skyBeam.xz));
    vec3 farRock=horizon*sunlit*(.79+.31*fold);
    float frost=skyRanges.z*smoothstep(.47,.80,level/max(.009,height)+.34*fold-.21*ridge.y);
    farRock=mix(farRock,horizon*(.96+.16*fold),frost);
    sky=mix(sky,farRock,(.48+.38*alpine)*rim*air);
    vec2 q=d+marineEye.xz*.000351;
    float foothill=texture2D(cloudMap,q*.66+vec2(.31,.48)).r;
    float closeHeight=height*(.047+.52*foothill+.11*ledge.y+.085*ridge.y-.022*teeth);
    float foot=1.-smoothstep(closeHeight-.0018,closeHeight+.0018,level);
    vec3 nearRock=mix(mist,stone*horizon*(.71+.28*fold+.13*ridge.y),.82);
    return mix(sky,nearRock,(.61+.17*alpine)*foot*air);
  }
  vec3 openSky(vec3 ray){
    float d=length(ray-sun),m=length(ray-moon);
    float y=clamp((ray.y+.19)/1.19,0.,1.);
    float storm=max(rain,skyWeather.y*.67)*(1.-.78*night);
    // The descent exposes a band below horizontal. Keep the warm air there,
    // with deeper blue emerging quickly above the distant ridge.
    float height=max(0.,ray.y+.24);
    float h=(1.-exp(-2.74*height))*1.0346;
    vec3 low=mix(horizon,mist,.22*(1.-night))*(1.-.31*storm);
    vec3 sky=mix(low,zenith*(1.-.23*storm),h)*(1.-inside*.085);
    float shine=solar*(1.-rain*.79)*(.61+.39*opening);
    sky+=sunTint*(.118*exp(-d*d*3.1)+.20*exp(-d*9.))*shine;

    if(skyArt.w>.5){
      float dusk=1.-smoothstep(.01,.37,sun.y);
      float halo=exp(-d*3.21)*solar*(1.-storm)*(.67+.33*(1.-skyArt.z));
      sky+=sunTint*halo*(.094+.24*dusk+.10*skyWeather.z);
      if(skyWeather.w*night>.005&&ray.y>-.05)
        sky+=polarLight(ray)*skyWeather.w*night*1.24*(1.-skyWeather.y*.71);
      float lum=skyArt.y*night*smoothstep(-.13,.14,ray.y);
      sky+=vec3(.086,.048,.174)*lum;
      float dust=skyWeather.z*(.14+.68*skyWeather.y)*exp(-max(0.,ray.y)*3.3);
      sky=mix(sky,mix(mist,cloudRim,.22),dust*.69);
      float clear=solar*(1.-storm)*smoothstep(.17,.55,sun.y);
      // A cool upper sky above a thin sunlit layer of dust or sea mist.
      vec3 blue=mix(vec3(.092,.392,.752),vec3(.094,.365,.691),skyWeather.z);
      sky=mix(sky,blue,clear*smoothstep(-.21,.45,ray.y)*(.38+.27*skyWeather.z));
      sky=mix(sky,low,skyWeather.x*.45*exp(-5.41*max(0.,ray.y+.15)));
    }
    float body=0.,wisp=0.;
    if(ray.y>-.19){
      vec2 plane=ray.xz*(.275/(y+.155)),sk=plane*cloudDeck.z+cloudDeck.xy;
      vec2 high=vec2(.73*sk.x+.68*sk.y,-.68*sk.x+.73*sk.y);
      float shore=smoothstep(-.19,.075,ray.y);
      // Stretched cirrus behind the denser layer.
      vec2 veil=field(high*vec2(.76,1.52)+vec2(.263,-.152));
      wisp=smoothstep(.48,.81,.62*veil.y+.38*veil.x)*shore*(.19+.23*opening)*(1.-rain);
      sky=mix(sky,mist,wisp);

      // Two rotated scales erode the silhouette. Fade the finest one as
      // perspective compresses the distant billows against the horizon.
      vec2 roll=field(high*2.83+vec2(.39,.17))-.5;
      vec2 puff=field(sk*6.43+roll*.049)-.5;
      vec2 filaments=field(sk*15.3+roll*.135+puff*.062)-.5;
      vec2 uv=sk+roll*.036+(puff*.016+filaments*.006)*shore;
      vec2 layer=texture2D(cloudMap,uv).rg;
      float edge=layer.r+.19*roll.y+.09*roll.x+shore*(.092*puff.y+.063*puff.x);
      edge+=shore*shore*(.051*filaments.x+.027*filaments.y);
      float threshold=.625-.189*clouds+.092*opening-.065*rain-.049*skyWeather.w*skyWeather.y;
      threshold+=cloudDeck.w*(1.-.83*skyWeather.y);
      float thickness=edge-threshold;
      body=smoothstep(-.042,.086,thickness)*(.925+.07*rain)*shore*(1.-inside*.26);

      // Compare density one step toward the light with the visible column.
      // The upper contours catch warm direct light over a cooler shaded core.
      vec3 light=mix(mix(sun,moon,night),skyBeam,skyArt.w);
      vec2 toward=light.xz-plane*((light.y+.37)*2.8);
      vec2 offset=toward*(.054/(.45+length(toward)));
      float cover=texture2D(cloudMap,uv+offset).r;
      float head=texture2D(cloudMap,uv+offset*.39+puff*.008).r;
      float farCover=texture2D(cloudMap,uv+offset*1.73).r;
      float relief=clamp((edge-.43*head-.38*cover-.19*farCover)*2.95,-.43,.49);
      float scatter=smoothstep(-.061,.014,thickness)*(1.-smoothstep(.03,.126,thickness));
      float core=smoothstep(.05,.29,thickness);
      float lit=.48+.31*layer.g-.28*core+relief*(1.-.43*rain);
      lit+=.30*solar*exp(-d*2.7)+.21*lunar*exp(-m*3.);
      vec3 shade=cloudBase*(1.-.38*storm);
      vec3 rim=mix(cloudRim,mist,.27*(1.-night))*(1.-.28*storm);
      float noon=solar*smoothstep(.13,.56,sun.y)*(1.-storm)*skyArt.w;
      shade=mix(shade,sky*.78+vec3(.124,.109,.089),.47*noon);
      rim=mix(rim,vec3(1.,.992,.98),.59*noon);
      vec3 cloud=mix(shade,rim,clamp(lit+.12*scatter+filaments.x*shore*.14,0.,1.));
      cloud=mix(cloud,low,(1.-shore)*.55);
      sky=mix(sky,cloud,body);
    }

    float window=(1.-body*.985)*(1.-rain*.94);
    float disc=1.-smoothstep(.0041,.0055,d);
    sky+=(disc*.91+exp(-d*83.)*.21)*window*sunTint*solar*smoothstep(-.01,.018,ray.y);
    if(eventSky.y>.001){
      float a=eventSky.y*window;
      float u=mix(.47,eventSky.z,eventSky.w);
      if(eventSky.x<1.5){
        float shift=(u-.5)*.064;
        float mask=length(ray-sun+vec3(shift,shift*.26,0.));
        sky+=vec3(1.,.75,.48)*a*exp(-abs(d-.009)*312.);
        sky=mix(sky,vec3(.035,.047,.061),a*(1.-smoothstep(.007,.008,mask)));
      }else if(eventSky.x<2.5){
        vec2 v=vec2(atan(ray.x,ray.z),ray.y);
        float lane=floor((v.x+2.13*v.y)*3.29);
        float timing=fract(5.3*u+lane*.316);
        float along=fract((v.x+2.13*v.y)*3.29)-.5;
        float trail=v.y-.63+timing*.79;
        float glint=exp(-abs(along)*96.-abs(trail)*31.);
        sky+=vec3(.98,.85,.67)*a*(glint*3.1+step(0.,trail)*exp(-abs(along)*157.-abs(trail)*10.));
      }else if(eventSky.x<3.5){
        float x=atan(ray.x,ray.z),curtain=.13+.067*sin(4.2*x+u*5.)+.035*cos(x*9.);
        float glow=exp(-abs(ray.y-curtain)*mix(13.,4.7,step(curtain,ray.y)));
        float stepLight=.6+.4*sin(193.*x+7.*sin(x*21.+u*9.));
        sky+=mix(vec3(.12,.81,.65),vec3(.47,.19,.87),smoothstep(.09,.49,ray.y))*a*glow*stepLight*.72;
      }
    }
    if(lunar>.005&&ray.y>.035){
      float glow=(1.-body*.95)*(1.-min(rain*.92,.88))*lunar*smoothstep(.035,.14,ray.y);
      float moonBody=(1.-smoothstep(.0096,.0125,m))*(.21+.79*smoothstep(.004,.0085,length(ray-moon+vec3(.011,-.003,.002))));
      float crater=texture2D(cloudMap,(ray.xz-moon.xz)*62.+.5).r;
      sky+=vec3(.69,.80,1.)*glow*(.15*exp(-m*24.)+.054*exp(-m*7.9)+.88*moonBody*(.81+.22*crater));
      vec2 stars=ray.xz*(2.45/(.42+y))+vec2(.037,.433);
      sky+=vec3(.54,.65,1.)*texture2D(cloudMap,stars).a*(.56+.31*skyWeather.z)*glow*(1.-wisp*.57);
      if(skyArt.w>.5){
        float arc=ray.y-.36+.33*ray.x-.19*ray.z;
        float belt=exp(-arc*arc*39.)*glow*(1.-.81*skyArt.z)*(1.-wisp);
        vec2 nebula=field(stars*.37+vec2(.17,.61));
        sky+=vec3(.116,.111,.202)*belt*smoothstep(.14,.79,nebula.y+.17*nebula.x);
      }
    }
    return sky;
  }

  vec3 submergedSky(vec3 ray){
    float ceiling=smoothstep(-.19,.36,ray.y);
    float depth=1./(.80+marine.y*.021);
    vec3 light=normalize(skyBeam);
    float sunward=max(0.,dot(ray,light));
    vec3 sea=mix(vec3(.026,.135,.216),vec3(.105,.495,.56),ceiling);
    if(ray.y<.34&&ray.y>-.51){
      // Reefs below the open-water surface. The two shelves have different
      // centres so that they part as the rider changes heading.
      vec2 dir=normalize(ray.xz);
      vec2 bed=field(dir*.32+marineEye.xz*.00013),shelf=field(dir*1.17+marineEye.xz*.00051);
      vec2 tip=field(dir*4.4+marineEye.xz*.0015);
      vec2 rim=vec2(-.163,-.224)+.185*bed+.074*shelf+.021*tip;
      vec2 crest=1.-smoothstep(rim-.028,rim+.026,vec2(ray.y));
      float layer=(.28*crest.x+.28*crest.y)*smoothstep(-.51,-.14,ray.y);
      sea=mix(sea,vec3(.039,.162,.213)*(.54+.36*foothills.rgb+.4*tip.y),layer*min(1.,foothills.w));
    }

    // Two crossing wave fields on the moving, world-anchored surface. The
    // softly limited grazing projection keeps small glints off the horizon.
    vec2 p=(marineEye.xz+ray.xz*(marine.y/max(.105,ray.y+.158)))*.009;
    vec2 swell=field(p+vec2(.006,-.003)*time*(1.+skyWeather.y*.83))-.5;
    vec2 q=vec2(.8*p.x+.6*p.y,.8*p.y-.6*p.x);
    vec2 ripple=field(q*1.83+swell*.07+vec2(-.006,.004)*time)-.5;
    float fold=swell.y+.55*ripple.y+.24*ripple.x;
    float glint=smoothstep(.086,.39,fold)+.27*smoothstep(.23,.41,-fold);
    float skin=smoothstep(-.055,.23,ray.y)*depth;
    float snell=smoothstep(.635,.694,ray.y+.093*fold);
    vec3 outside=mix(horizon,zenith,smoothstep(.67,.97,ray.y));
    sea=mix(sea,mix(outside,vec3(.19,.62,.71),.37),snell*depth*.72);
    sea+=vec3(.18,.35,.32)*skin*(glint+.38*swell.x)*(.27+.73*marine.z);

    // Scattered light converges toward the weather light. Stretch the
    // texture along the shafts so the bands stay soft through camera turns.
    vec2 fan=vec2((ray.x*light.y-ray.y*light.x)/max(.37,light.y-ray.y*.72),ray.y*.085);
    vec2 beams=field(fan+vec2(marineEye.z*.00023,time*.006+.072));
    float shaft=.62*smoothstep(.39,.75,beams.x)+.38*smoothstep(.43,.87,beams.y);
    float haze=smoothstep(-.30,.16,ray.y)*(1.-smoothstep(.42,.85,ray.y));
    sea+=vec3(.16,.42,.41)*shaft*haze*(.23+.77*sunward*sunward)*depth;
    sea+=vec3(.29,.48,.42)*pow(sunward,9.)*smoothstep(-.16,.41,ray.y);
    sea=mix(sea,sea*vec3(.48,.67,.91),night);
    return sea*(.25+.75*marine.z);
  }

  void main(){
    vec3 ray=normalize(forward+view.x*right/lens.x+view.y*up/lens.y);
    vec3 sky=vec3(0.);
    if(marine.x<1.)sky=ranges(openSky(ray),ray);
    if(marine.x>.001)sky=mix(sky,submergedSky(ray),marine.x);
    gl_FragColor=vec4(sky,1.);
  }`;
