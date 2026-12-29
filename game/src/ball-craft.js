// A finish never enters the simulation, a ghost or a network message.
// Only this small, validated description persists between browser sessions.
(() => {
  const key='underbough.ball.v1';
  const patterns={stripe:'Stripe',twin:'Twin',tide:'Tide',summit:'Peak',compass:'Compass',solid:'Solid'};
  const finishes={glaze:'Glaze',matte:'Matte',pearl:'Pearl'};
  const make=(pattern,body,band,trim,finish)=>Object.freeze({pattern,body,band,trim,finish});
  const presets={
    Redwood:make('stripe','#e7d7b3','#a23421','#37281d','glaze'),
    Shoal:make('tide','#0a4553','#52d2bd','#fff2c7','pearl'),
    Rally:make('twin','#25314b','#f37539','#fbedc3','glaze'),
    Alpine:make('summit','#f4e4bc','#145650','#d39a43','matte'),
    Solstice:make('compass','#552036','#e79d52','#fff1d2','pearl'),
    Moonstone:make('solid','#b8cdea','#394f83','#f5e1be','pearl')
  };
  // Only the original ivory glaze uses the hand-painted ceramic shortcut.
  // The editable default preset may be a different pattern or palette.
  const ceramic=make('stripe','#e7d7b3','#a23421','#37281d','glaze');
  const stock=presets.Redwood, colors=['body','band','trim'];
  const hex=v=>typeof v==='string'&&/^#[a-fA-F0-9]{6}$/.test(v);
  function clean(input){
    const value={...stock};
    if(input&&typeof input==='object'){
      if(typeof input.pattern==='string'&&Object.hasOwn(patterns,input.pattern))value.pattern=input.pattern;
      if(typeof input.finish==='string'&&Object.hasOwn(finishes,input.finish))value.finish=input.finish;
      if(Number.isInteger(input.enamel)&&typeof U_JOURNEY!=='undefined'){
        const region=U_JOURNEY.regions[input.enamel];
        if(region&&presets[region.enamel.title]?.enamel===input.enamel)value.enamel=input.enamel;
      }
      for(const field of colors)if(hex(input[field]))value[field]=input[field].toLowerCase();
    }
    return value;
  }
  function load(){try{return clean(JSON.parse(localStorage.getItem(key)))}catch{return clean()}}
  function save(raw){try{localStorage.setItem(key,JSON.stringify(clean(raw)));return true}catch{return false}}
  const same=(a,b)=>a.enamel===b.enamel&&Object.keys(stock).every(k=>a[k]===b[k]);
  const nameOf=a=>Object.keys(presets).find(k=>same(a,presets[k]))||'Custom';
  const rgb=color=>[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255);
  // The host keeps preset names, editable pigments and the save format.
  // Blood cuts and fires the ceramic mesh for the ride and the turntable.
  function design(raw){
    const style=clean(raw);
    if(same(style,ceramic))return null;
    const earned=style.enamel!=null,finish=earned&&U_JOURNEY.regions[style.enamel].enamel.finish;
    const kind=earned?({agate:6,heartwood:7,vein:8,foam:9}[finish]??10):
      ({stripe:0,twin:1,tide:2,summit:3,compass:4,solid:5}[style.pattern]);
    return {kind,phase:earned?style.enamel*.674:0,colors:colors.flatMap(k=>rgb(style[k])),
      segments:style.pattern==='compass',finish:{glaze:0,matte:1,pearl:2}[style.finish]};
  }
  globalThis.UBall=Object.freeze({patterns,finishes,presets,colors,stock,clean,load,save,hex,same,nameOf,design});
})();
