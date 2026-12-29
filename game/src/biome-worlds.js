// Journey art is indexed by the existing save ids. Nothing in this file draws
// from the route generator, advances the clock or changes a collision volume.
function uPigment(hex){
  const n=parseInt(hex,16);
  return [(n>>16)/255,((n>>8)&255)/255,(n&255)/255];
}
function uHabitat(mouth,bank,barrier,slick,air,swatches,weather){
  // Dark fracture, bed, body, exposed edge, accent, fine scatter, wet film,
  // atmospheric scatter and skylight bounce. Values are in the art palette.
  const [deep,bed,body,edge,accent,fleck,film,haze,fill]=swatches.split(' ').map(uPigment);
  const [wind,drizzle,canopy,volume,gloss,softness]=weather;
  return {mouth,bank,barrier,slick,air,deep,bed,body,edge,accent,fleck,film,haze,fill,
    wind,drizzle,canopy,volume,gloss,softness};
}
const U_HABITATS=[
  uHabitat('Heartwood hollow','Cedar duff','Split redwood','Amber resin',
    ['Sun motes','Fireflies','Throughfall'],
    '311f1b 76432b 975132 d49962 8aa94b f2ba5d ac6728 ffd6a1 a2bc91',[.45,1,.84,.64,.27,.39]),
  uHabitat('Fern grotto','Unfurling fronds','Mossy rhizome','Spring seep',
    ['Fern spores','Dew mist','Rain mist'],
    '162c20 42623d 699738 a4c950 c1e969 f1eca9 479887 c0ecd0 7bc69a',[.26,1,.76,.82,.39,.61]),
  uHabitat('Chalk dell','Paper bark','Silver birch','Clear sap',
    ['Catkins','Pale moths','Silver rain'],
    '383229 91734d e7d7ac fff2d1 342d33 d7bb5c b5a87a f5e5b3 c2d593',[.82,.94,.46,.39,.18,.38]),
  uHabitat('Quartz cleft','Mica scree','Granite fault','Mineral slick',
    ['Mica gusts','Starlight','High showers'],
    '1c2736 576472 81858f b3c1cd 88c7ce f7f7f2 537e97 c2d7ee 94aac7',[1.18,.82,.15,.25,.41,.19]),
  uHabitat('Root cellar','Maple drifts','Maple bough','Maple sap',
    ['Samaras','Copper dusk','Canopy rain'],
    '3b1e19 884527 9d3821 e47321 b42d15 f6b834 984a22 ffc385 f0ae74',[.61,.91,.72,.69,.32,.45]),
  uHabitat('Peat sink','Water lilies','Alder knees','Duckweed',
    ['Dragonflies','Marsh lights','Low mist'],
    '112e2c 4d5540 756049 9ab14b df89a4 eae1a7 38766d a4dfd1 68b5ad',[.32,1,.39,.94,.79,.78]),
  uHabitat('Sandstone bowl','Shale flakes','Sandstone ledge','Ochre wash',
    ['Ochre eddies','Rockfall dust','Dust front'],
    '4f281d a4562d c7793d e9ae69 8e3523 ffd193 b97644 ffc389 e89e76',[1.17,.23,.04,.47,.12,.15]),
  uHabitat('Ice crevasse','Powder','Pressure ice','Black ice',
    ['Snow flurries','Polar lights','Snowfall'],
    '173355 7695b6 91c9de e0f6ff 49a6c8 f9fcff 789fc4 cdebff c2e0ff',[.77,0,.24,.52,.73,.51]),
  uHabitat('Cane well','Bamboo sheaths','Jointed culm','Dew slick',
    ['Bamboo ribbons','Lantern bugs','Monsoon'],
    '222e15 61582c 859842 c6cb68 b37b3c f0d88c 708343 e6efab a7cf74',[.62,1,.89,.73,.37,.45]),
  uHabitat('Sea cave','Sea thrift','Gorse tangle','Tide mirror',
    ['Sea spray','Coastal mist','Squall'],
    '29243b 65586a 65553c bbb2ad a4519b ef9bb9 669eae d6e9ff 9dbdd4',[1.48,.93,.14,.56,.47,.42]),
  uHabitat('Spore chimney','Mooncaps','Bracket colony','Mycelium',
    ['Silver spores','Glow bloom','Violet rain'],
    '231a41 4e4268 857194 c6bddc 86eeec e2aeff 6976c6 cab7fc 9489dd',[.21,.85,.85,.87,.58,.67]),
  uHabitat('Tidal sink','Propagules','Mangrove arch','Tidal mud',
    ['Mangrove seeds','Lantern tide','Tidal rain'],
    '1e241a 5f5333 895538 b88b54 9db435 d7cd81 567663 d1dac4 80ab8c',[.58,1,.56,.74,.72,.64]),
  uHabitat('Blowhole','Limpets','Basalt sill','Sea pool',
    ['Spindrift','Cold surf','Sea squall'],
    '121c27 384451 454951 77828b 65b9ac e0fbeb 327577 b9dfe9 85afbd',[1.58,.85,.08,.42,.54,.27]),
  uHabitat('Blue hole','Scallop shells','Elkhorn reef','Silt plume',
    ['Reef current','Bioluminescence','Deep swell'],
    '082536 246571 c88164 f1b491 e66f58 faddb1 69b7ad 58c6d6 5ac8db',[.30,0,.21,.94,.51,.52]),
  uHabitat('Sand funnel','Tumbleweed drift','Slipface','Loose sand',
    ['Sand streamers','Desert stars','Sandstorm'],
    '7e4121 c58347 e7ad61 ffda90 b86429 ffe4a9 e5bb80 ffd48f f3b273',[1.64,0,0,.47,.08,.12]),
  uHabitat('Clay sink','Clay plates','Folded strata','Clay slip',
    ['Red dust','Painted dusk','Dust veil'],
    '582824 a44b33 c46847 f1b07e 893f46 f5cf9f 994733 ffaf85 ee9267',[1.34,.11,.04,.44,.17,.17]),
  uHabitat('Halite eye','Salt crystals','Upturned crust','Brine mirror',
    ['Salt glints','Moonlit brine','Salt haze'],
    '503e57 b2978c e0c6b8 faede1 d2a4b7 fffaff 93bcc8 f2ddf6 e2ceef',[1.14,.28,0,.40,.65,.26])
];
function uJourneyArt(route){
  return !!(route&&(route.biome||route.trailheadArt));
}
function uWorldAt(route,z){
  return U_HABITATS[biomeId(route,z)]||U_HABITATS[0];
}
// Location on a seamless cloud field, apparent scale and condensation
// threshold. Blend parameters across the same route interval as ground art.
const U_SKIES=[
  [.11,.72,1.08,-.012], [.40,.21,.78,-.054], [.32,.45,1.28,.021], // old growth, fern, birch
  [.63,.86,.96,.012], [.81,.12,1.16,.031], [.36,.49,.79,-.063],  // granite, maple, alder
  [.18,.47,.93,.051], [.08,.32,1.24,-.042], [.72,.13,.94,-.039], // ochre, snow, bamboo
  [.48,.36,1.17,-.017], [.84,.18,.77,-.087], [.17,.89,.73,-.051],// heath, silver, estuary
  [.66,.39,1.02,-.095], [.27,.43,.91,.032], [.55,.32,1.38,.133], // basalt, reef, dunes
  [.13,.14,1.16,.072], [.11,.55,.72,.098]                        // clay, playa
];
// Sunlight through each canopy and the colour of the open sky above it.
// Interpolate the source light across a biome seam, before lighting any
// surface. Rain and night retain their own colour temperatures.
function uDaylight(scene){
  return {key:scene.key.map(v=>v*scene.sun),sky:uPigment(scene.sky),beam:uPigment(scene.beam)};
}
const U_DAYLIGHT=U_SCENES.map(uDaylight);
function uWorldClimate(p,route,z,elapsed=0){
  const [a,b,t]=biomeField(route,z)||[0,0,0],h=U_HABITATS[a],j=U_HABITATS[b];
  const id=t<.5?a:b,profile=U_HABITATS[id];
  const number=key=>bm(h[key],j[key],t),color=key=>weatherRGB(h[key],j[key],t);
  const amount=k=>bm(+(a===k),+(b===k),t),sea=amount(13),frost=amount(7);
  const scene=k=>bm(U_SCENES[a][k],U_SCENES[b][k],t);
  const storm=clamp(p.rain/.82,0,1),rain=number('drizzle'),canopy=scene('canopy');
  const dust=(amount(14)+amount(15)+amount(6)*.61+amount(16)*.51);
  const shimmer=amount(10),night=p.night;
  const wind=scene('wind')*(1+storm*.78),haze=color('haze'),fill=color('fill');
  const mist=scene('mist')*(.62+night*.22+storm*.55);
  const air=clamp(.24*p.clouds+.56*storm+.19*canopy,0,.97);
  const direct=clamp(1-.67*air-.20*night-.11*canopy-.16*sea,.22,1);
  // A single dominant light for the depth pass and the fallback. The hidden
  // sun changes hemispheres only once the moon has complete control.
  const phase=elapsed%SKY_CYCLE;
  // Low raking light across the trail reveals relief at the start of a run.
  // Midnight remains hidden, and the azimuth is continuous at the cycle seam.
  const glade=canopy*smooth(.018,.28,p.sun[1])*(1-.72*storm);
  const azimuth=(phase<129?-.89-phase*.0082:(SKY_CYCLE-phase)*.0162-.89)+.73*glade+scene('bearing')*Math.PI/180;
  const altitude=clamp(p.sun[1]*1.24,-.20,.64-.21*glade),radius=Math.sqrt(1-altitude*altitude);
  p.sun=[radius*Math.sin(azimuth),altitude,radius*Math.cos(azimuth)];
  // The shallow lunar arc crosses the visible band of the downhill camera.
  const orbit=(phase-130)*.0119,moonY=.066+.046*Math.cos(orbit*2.11);
  const lunarSpan=Math.sqrt(1-moonY*moonY);
  p.moon=[-lunarSpan*Math.sin(orbit),moonY,lunarSpan*Math.cos(orbit)];
  const moon=1-smooth(.03,.87,p.solar);
  const dir=weatherRGB(p.sun,p.moon,moon);
  dir[1]=Math.max(.26,dir[1]);
  const norm=Math.hypot(...dir);
  for(let i=0;i<3;i++)dir[i]/=norm;
  // Air -> water. The refracted ray is always inside Snell's window.
  const x=dir[0]/1.333,w=dir[2]/1.333;
  p.keyDir=weatherRGB(dir,[x,Math.sqrt(Math.max(0,1-x*x-w*w)),w],sea);
  const dusk=clamp((1-smooth(.015,.31,p.sun[1]))*p.solar,0,1);
  const albedo=amount(16)*.035+frost*.06;
  const clear=(1-night)*(1-storm*.85)*smooth(.05,.46,p.sun[1]);
  const daylight=U_DAYLIGHT[a],next=U_DAYLIGHT[b];
  const cast=(name,k)=>bm(daylight[name][k],next[name][k],t);
  for(let k=0;k<3;k++){
    const ambient=.97+albedo-.08*canopy+(fill[k]-.64)*(.18+.19*canopy)+.085*air;
    const beam=bm(bm(1,p.sunTint[k],.49*dusk),[.71,.86,1.08][k],moon);
    const depth=sea*(p.marine?.[1]||0);
    p.key[k]*=beam*(1.07-.38*air-.25*night)*Math.exp(-depth*[.075,.026,.014][k]);
    p.ambient[k]*=ambient*bm(1,[.60,.91,1.03][k],sea);
    p.mist[k]=bm(p.mist[k],haze[k]*(.32+.68*p.light),.34+.20*storm);
    p.horizon[k]=bm(p.horizon[k],p.mist[k],storm*(.35+.32*dust));
    p.zenith[k]=bm(p.zenith[k],p.mist[k],storm*(.08+.22*dust));
    p.zenith[k]=bm(p.zenith[k],cast('sky',k),clear*.83);
    p.horizon[k]=bm(p.horizon[k],cast('beam',k),clear*(.13+.21*canopy));
    p.key[k]*=bm(1,cast('key',k),clear);
    p.ambient[k]*=bm(1,[.93,.978,1.052][k],clear*(.65+.35*canopy));
    haze[k]=bm(haze[k],cast('beam',k),clear*.87);
  }
  if(p.marine)p.marine[2]=(.17+.83*p.light)*(1-.26*storm)*Math.exp(-.018*(p.marine[1]-10));
  p.rain*=rain;p.ground*=rain;p.pools*=rain;
  p.airLabel=profile.air[storm>.42?2:night>.55?1:0];
  p.skyIcon=id===13?'reef':id===7&&(night<.55||storm>.42)?'snow':
    dust>.49&&storm>.30?'wind':p.rain>.08?'rain':night>.55?'night':'daylight';
  const deck=U_SKIES[a].map((v,i)=>bm(v,U_SKIES[b][i],t));
  p.world={a,b,t,id,wind,storm,canopy,direct,haze,fill,mist,dust,frost,shimmer,deck,
    softness:number('softness')+storm*.52+night*.18,gloss:number('gloss'),
    bed:color('bed'),edge:color('edge'),film:color('film'),accent:color('accent')};
  return p;
}
