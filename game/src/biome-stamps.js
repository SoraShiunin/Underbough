// One still per biome, captured in Freecam. The menu, journal and camera
// all use the same embedded file. Never load a scene to draw a thumbnail.
function uBiomeStamp(host,id){
  host.style.setProperty('--vista','var(--view-'+id+')');
  host.dataset.landscape=String(id);
}
