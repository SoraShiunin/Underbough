// Check the generated feet against rendered triangles in all 17 held biomes.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const project = '..';
const root = path.resolve(__dirname, project);
const modules = fs.readFileSync(path.join(root, 'build.py'), 'utf8')
  .match(/MODULES = \(([\s\S]*?)\)/)[1];
const context = require('./blood-host.cjs').context({});
for (const [, file] of modules.matchAll(/"([^"]+\.js)"/g)) {
  if (['images.js', 'sound.js', 'main.js'].includes(file)) continue;
  const source = fs.readFileSync(path.join(root, 'src', file), 'utf8');
  vm.runInContext(source, context, {filename: file});
}

function probe() {
  const seed = 83191, cells = 10, count = 17;
  const bins = new Map(), samples = [];
  let id;

  // Find the uppermost rendered triangle at each actual world-space X,Z.
  // These cells precede the first hollow, so both meshes use regular 2 m rows.
  function triY(p, a, b, c) {
    const u = a[0]-c[0], v = b[0]-c[0], w = a[2]-c[2], q = b[2]-c[2], d = u*q-v*w;
    if (Math.abs(d) < 1e-8) return -Infinity;
    const x = p[0]-c[0], z = p[2]-c[2], f = (q*x-v*z)/d, g = (u*z-w*x)/d, h = 1-f-g;
    return Math.min(f,g,h) >= -1e-7 ? a[1]*f+b[1]*g+c[1]*h : -Infinity;
  }
  function rows(z) {
    if (bins.has(z)) return bins.get(z);
    const faces = [], mesh = {tri(a,b,c) { faces.push([a,b,c]); return this; }};
    uTrailTop(mesh,z,z+2,null);
    uTrailGround(mesh,z,z+2);
    bins.set(z,faces);
    return faces;
  }
  function gap(point,z) {
    let height = -Infinity;
    for (let q = 2*Math.floor(z/2)-4; q <= z+4; q += 2) {
      for (const tri of rows(q)) height = Math.max(height, triY(point,...tri));
    }
    const delta = point[1]-height;
    if (!Number.isFinite(delta)) throw Error('Missing terrain sample in biome '+id+' at '+z);
    return delta;
  }

  // Call real generators in their original order. Capture unexpanded primitives
  // before UMesh splits quads. Each stone/spur side starts with a lower corner
  // and emits two quads plus a triangle. Riffles use every emitted vertex.
  function observe(name, emit, sides) {
    return function(mesh, z, ...args) {
      const points = [], shapes = [];
      const capture = {
        quad(a,b,c,d) { shapes.push(4); points.push(a,b,c,d); return this; },
        tri(a,b,c) { shapes.push(3); points.push(a,b,c); return this; }
      };
      const result = emit(capture, z, ...args);
      if (!points.length) return result;
      if (sides && shapes.slice(0,3*sides).join('') !== '443'.repeat(sides)) {
        throw Error('Review lower-ring topology for '+name+' before comparing measurements');
      }
      const feet = sides ? Array.from({length:sides}, (_,i) => points[i*11]) : points;
      const gaps = feet.map(point => gap(point,z));
      samples.push({id,name,z,min:Math.min(...gaps),max:Math.max(...gaps)});
      return result;
    };
  }
  uTrailSpur = observe('spur', uTrailSpur, 7);
  uTrailStone = observe('stone', uTrailStone, 6);
  uTrailRiffle = observe('riffle', uTrailRiffle, 0);

  for (id = 0; id < count; id++) {
    bins.clear();
    const storage = {getItem: () => JSON.stringify({count,auto:false,hold:id}), setItem() {}};
    const route = makeRoute(seed);
    route.biomeOffset = 0;
    route.biome = new BiomePlan(new BiomeBook(storage),seed);
    setRoute(route);
    for (let i=0; i<cells; i++) {
      if (biomeId(route,i*SCENE_CHUNK+8) !== id || uTrailHole(i)) throw Error('Fixture drift');
      uTrailDecorChunk(new UMesh(),i,seed);
    }
  }
  function summarize(group, includeWorst) {
    return Object.fromEntries(['spur','stone','riffle'].map(name => {
      const list = group.filter(r => r.name === name);
      const result = {
        count:list.length,
        over5cm:list.filter(r => r.min > .05).length,
        over15cm:list.filter(r => r.min > .15).length,
        hasGap:list.filter(r => r.max > .05).length
      };
      if (includeWorst) result.worst = list.sort((a,b) => b.min-a.min)[0] || null;
      return [name,result];
    }));
  }
  return {
    seed, cellsPerBiome:cells, metresPerBiome:cells*SCENE_CHUNK,
    definition:'over5cm and over15cm count objects with every sampled vertex above that threshold. hasGap counts objects with any sampled vertex above 5 cm. Distances are vertical metres.',
    total:summarize(samples,true),
    byBiome:BIOMES.slice(0,count).map(({name},id) => ({
      id,name,...summarize(samples.filter(r => r.id === id),false)
    }))
  };
}

const report = vm.runInContext('('+probe.toString()+')()',context,{filename:'ground-probe'});
for (const [type, group] of Object.entries(report.total)) {
  if (!group.count || group.hasGap) throw Error(type+' above terrain '+JSON.stringify(group));
}
if (report.byBiome.slice(1).some(b=>b.spur.count)) throw Error('Timber spur outside the redwood biome');
console.log('Ground attachment across '+report.byBiome.length+' biomes', report.total);
