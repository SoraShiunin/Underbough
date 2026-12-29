// Resolve the embedded artwork once, before the first playable frame.
let underboughImageLoad;
globalThis.loadUnderboughImages = function loadUnderboughImages(survey = true) {
  if (underboughImageLoad) return underboughImageLoad;
  const entries = Object.entries(globalThis.UNDERBOUGH_ASSETS);
  underboughImageLoad = Promise.all(entries.map(async ([name, url]) => {
    // The five detail scans are bound only by the Blood WebGL2 material.
    // Avoid decoding them into another 20 MiB on the smaller backends.
    const landscape=name.endsWith('_1k.jpg')||name.startsWith('spray-')||name==='horizons.webp';
    if (!survey && landscape) return null;
    const image = new Image();
    image.decoding = 'async';
    try {
      if (typeof image.decode === 'function') {
        image.src = url;
        await image.decode();
      } else {
        await new Promise((resolve, reject) => {
          image.onload = resolve;
          image.onerror = reject;
          image.src = url;
        });
      }
      if (!image.naturalWidth || !image.naturalHeight) throw new Error('Empty image');
    } catch (error) {
      // Optional detail scans and passage tiles must not block startup on a decode failure.
      if(landscape||name==='redwood-passage-bark.webp'||name==='redwood-wet-slate.webp')return null;
      throw new Error('Could not decode embedded artwork ' + name, {cause: error});
    }
    return [name, image];
  })).then(entries=>Object.fromEntries(entries.filter(Boolean)));
  underboughImageLoad = underboughImageLoad.catch(error => {
    underboughImageLoad = undefined;
    throw error;
  });
  return underboughImageLoad;
};
