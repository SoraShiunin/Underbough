// Atmosphere is presentation only. The original seed and active run time survive
// pauses and hollow handoffs. A Time Trial has the same dry light on every replay.
const SKY_CYCLE=258;
const SKY_DAY={horizon:[.698,.797,.862],zenith:[.214,.419,.680],mist:[.847,.893,.925],
  cloudBase:[.547,.624,.694],cloudRim:[.995,.966,.896],ambient:[1,1,1],key:[1,1,1],light:1,night:0};
const SKY_DUSK={horizon:[.81,.49,.35],zenith:[.218,.289,.478],mist:[.717,.557,.555],
  cloudBase:[.373,.337,.44],cloudRim:[.887,.604,.467],ambient:[.94,.83,.88],key:[1.22,.81,.56],light:.66,night:.12};
const SKY_NIGHT={horizon:[.146,.212,.302],zenith:[.027,.058,.132],mist:[.267,.336,.475],
  cloudBase:[.097,.143,.232],cloudRim:[.306,.374,.529],ambient:[.55,.65,.82],key:[.49,.65,1.02],light:.25,night:1};
const SKY_DAWN={horizon:[.89,.60,.44],zenith:[.184,.294,.512],mist:[.756,.631,.615],
  cloudBase:[.42,.414,.533],cloudRim:[.929,.727,.565],ambient:[.94,.84,.91],key:[1.20,.91,.69],light:.63,night:.10};
const SKY_FIELDS=['horizon','zenith','mist','cloudBase','cloudRim','ambient','key'];
const weatherMix=(a,b,t)=>a+(b-a)*t;
const weatherRGB=(a,b,t)=>a.map((v,i)=>weatherMix(v,b[i],t));
// Water fills and drains on its own slower envelope. No route-dependent phase.
function trailWetness(time,rootSeed,rain){
  const u=USkyFrame;
  UBlood.check(UBlood.e.ub_moisture(u.p,u.n,time,0,rootSeed,rain));
  const v=u.view();
  return {ground:v[0],pools:v[1]};
}
const USkyPalette=[SKY_DAY,SKY_DUSK,SKY_NIGHT,SKY_DAWN];
const USkyPeriod=['Daylight','Dusk','Night','Dawn'],UAirLabel=['Clear','Cloud cover','Rain'];
function trailAtmosphere(seconds,distance,rootSeed,trial=false,menu=false,reduced=false,solarTime=null){
  const time=Math.max(0,Number(seconds)||0),u=USkyFrame;
  UBlood.check(UBlood.e.ub_weather(u.p,u.n,time,menu?110:distance||0,rootSeed,+(trial||menu),solarTime??time));
  const v=u.view(),a=USkyPalette[v[5]],b=USkyPalette[v[6]],e=v[7];
  const light=weatherMix(a.light,b.light,e),night=weatherMix(a.night,b.night,e);
  const atmosphere={opening:v[2],clouds:v[3],ground:v[0],pools:v[1],rain:v[4],period:USkyPeriod[v[8]],light,night,
    sun:[v[9],v[10],v[11]],moon:[v[12],v[13],v[14]],solar:v[15],lunar:smooth(.13,.74,night),
    sunTint:weatherRGB([1,.90,.70],v[17]<129?[1,.49,.27]:[1,.66,.36],v[16]),
    airLabel:UAirLabel[v[18]],cloudTime:reduced?0:time,reduced};
  // Give biome grading a working palette without changing the source colours.
  for(const name of SKY_FIELDS)atmosphere[name]=a===b?a[name].slice():weatherRGB(a[name],b[name],e);
  return atmosphere;
}
