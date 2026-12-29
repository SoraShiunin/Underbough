// The same ecology recipe supplies near detail, mid-distance proxies, and
// far ridge silhouettes. Redwood from the first edition remains the default.
function uBiomeScenery(mesh,index,seed,id,groundShade,crowns){
  if(uDesertId(id))return;
  if(id===BIOME_ESTUARY||id===BIOME_BASALT||id===BIOME_UNDERWATER)return; // expansion module owns these ecology passes
  if(uBioFloraChunk(mesh,index,seed,id,groundShade,crowns))return;
  if(uGeoIds.includes(id))uGeoScenery(mesh,index,seed,id,groundShade,crowns);
  else uForestChunk(mesh,index,seed,groundShade,crowns);
}
function uBiomeDistance(mesh,index,seed,id){
  if(uDesertId(id))return;
  if(id===BIOME_ESTUARY||id===BIOME_BASALT||id===BIOME_UNDERWATER)return;
  if(uBioFloraFar(mesh,index,seed,id))return;
  if(uGeoIds.includes(id))uGeoDistance(mesh,index,seed,id);
  else uForestDistance(mesh,index,seed);
}
function uBiomeValley(mesh,section,seed,id){
  if(uBioFloraValley(mesh,section,seed,id))return mesh;
  if(uGeoIds.includes(id))uGeoValley(mesh,section,seed,id);
  return mesh;
}
