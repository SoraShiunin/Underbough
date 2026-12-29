/* The route reuses one original sprite atlas and one photographic forest backdrop. */
class ForestArt {
  constructor(seed, images) {
    this.atlas = images['forest-atlas.webp'];
    this.grove = images['forest-dawn.webp'];
    this.wet = 0;
    this.skyCache = null;
    this.spriteLevels = new Map();
    this.birds = [this.bird(null, 0), this.bird(null, 1)];
    this.contactShadow = this.surface(150, 40);
    const shadowBrush = this.contactShadow.getContext('2d');
    shadowBrush.scale(3.75, 1);
    const shade = shadowBrush.createRadialGradient(20,20,0,20,20,20);
    shade.addColorStop(0,'rgba(8,15,12,.73)');
    shade.addColorStop(.4,'rgba(12,21,15,.53)');
    shade.addColorStop(.73,'rgba(19,27,17,.22)');
    shade.addColorStop(1,'rgba(19,27,17,0)');
    shadowBrush.fillStyle=shade;
    shadowBrush.fillRect(0,0,40,40);
    this.crops = {
      redwood: [[0,0,480,894],[480,0,480,894],[960,0,480,894]],
      fern: [[0,898,264,186],[0,1124,365,239],[264,898,264,186],[365,1124,365,239],[528,898,264,186],[730,1124,365,239]],
      rock: [[800,898,300,199],[1100,898,300,199]]
    };
  }

  surface(w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    return canvas;
  }

  patch(c, points, color) {
    c.fillStyle = color;
    c.beginPath();
    for (let i = 0; i < points.length; i++) {
      if (i === 0) c.moveTo(points[i][0], points[i][1]);
      else c.lineTo(points[i][0], points[i][1]);
    }
    c.closePath();
    c.fill();
  }

  line(c, points, color, width) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) c.lineTo(points[i][0], points[i][1]);
    c.stroke();
  }

  bird(rand,index) {
    const cv=this.surface(70,50), c=cv.getContext('2d');
    if (!index) {
      this.line(c,[[30,39],[29,45],[22,47]],'#543e29',1.8);
      this.line(c,[[36,39],[38,44],[44,46]],'#543e29',1.8);
      this.patch(c,[[17,30],[2,38],[20,35],[35,31]],'#343e3b');
      c.fillStyle='#be9360'; c.beginPath(); c.ellipse(32,29,17,11,-.26,0,7); c.fill();
      c.fillStyle='#e7d2a3'; c.beginPath(); c.arc(44,23,9,0,7); c.fill();
      this.patch(c,[[36,22],[38,17],[46,14],[50,17],[54,21],[48,21],[44,22]],'#253a36');
      this.patch(c,[[51,22],[64,23],[52,26]],'#6c4a31');
      this.patch(c,[[18,29],[29,23],[38,24],[33,29],[19,35],[6,36]],'#465246');
      c.fillStyle='#25302a'; c.beginPath(); c.arc(48,22,1.3,0,7); c.fill();
    } else {
      this.patch(c,[[4,27],[9,26],[18,29],[26,31],[20,17],[15,9],[26,15],[33,24],[38,29],[48,18],[63,12],[57,22],[51,26],[45,31],[40,34],[34,35],[26,33],[16,34]],'#303e32');
    }
    return cv;
  }

  spriteLevel(kind, index, level, wet) {
    // At most four resolutions per crop and weather grade, independent of course length.
    const cacheKey = ((kind === 'redwood' ? 0 : kind === 'fern' ? 3 : 9) + index) * 8 + level * 2 + Number(wet);
    const existing = this.spriteLevels.get(cacheKey);
    if (existing) return existing;
    const [sx,sy,sw,sh] = this.crops[kind][index];
    const scale = 1 / (1 << level);
    const width = Math.max(1, Math.round(sw * scale)), bodyHeight = Math.max(1, Math.round(sh * scale));
    const footprint = width * (kind === 'redwood' ? .92 : .90);
    const shadowHeight = Math.min(footprint*.18, bodyHeight*.14);
    const paddedHeight = bodyHeight + Math.max(1, Math.ceil(shadowHeight*.3));
    const bitmap = this.surface(width, paddedHeight), brush = bitmap.getContext('2d');
    if (wet) {
      // Filter the small cached body once; filters never run during ordinary frame drawing.
      const dry = this.spriteLevel(kind, index, level, false);
      brush.filter = 'saturate(.75) brightness(.8)';
      brush.drawImage(dry.bitmap, 0, 0);
    } else {
      brush.drawImage(this.contactShadow, width*.5-footprint*.46, bodyHeight-shadowHeight*.7, footprint, shadowHeight);
      brush.imageSmoothingQuality = 'medium';
      brush.drawImage(this.atlas, sx, sy, sw, sh, 0, 0, width, bodyHeight);
    }
    const value = {bitmap, padRatio: paddedHeight/bodyHeight};
    this.spriteLevels.set(cacheKey, value);
    return value;
  }

  backdrop(ctx, width, height, horizon, time = 0, rain = 0, cameraSide = 0) {
    const horizonY = horizon >= 0 && horizon <= 1 ? height * horizon : horizon;
    this.wet = Math.max(0, Math.min(1, rain));
    const naturalW = this.grove.naturalWidth || this.grove.width;
    const naturalH = this.grove.naturalHeight || this.grove.height;
    const scale = 1.12 * Math.max(width / naturalW, height / naturalH);
    const photoW = Math.ceil(naturalW * scale), photoH = Math.ceil(naturalH * scale);
    // Keep an oversized, pre-scaled photograph for integer-pixel panning through this viewport.
    if (!this.skyCache || this.skyCache.photoW !== photoW || this.skyCache.photoH !== photoH) {
      const dry = this.surface(photoW, photoH), brush = dry.getContext('2d', {alpha:false});
      brush.drawImage(this.grove, 0, 0, photoW, photoH);
      // The side boughs are attached to the photographed grove. They inherit
      // its pan and weather grade and never cross the central route.
      const boughWidth=photoW*.204,boughHeight=photoH*.137;
      brush.drawImage(this.atlas,1098,1124,338,244,photoW*.076,photoH*.232,boughWidth,boughHeight);
      brush.save();
      brush.translate(photoW*.984,photoH*.243);brush.scale(-1,1);
      brush.drawImage(this.atlas,1098,1124,338,244,0,0,boughWidth*.84,boughHeight*.87);
      brush.restore();
      this.skyCache = {photoW, photoH, dry, wet:null};
    }
    const slack = (photoW - width) * .5;
    const x = -slack - Math.tanh(cameraSide * .03) * Math.min(slack * .76, width * .052);
    const y = Math.max(height - photoH, Math.min(0, horizonY - photoH * .576));
    const cache = this.skyCache;
    if (this.wet > .005 && !cache.wet) {
      cache.wet = this.surface(photoW, photoH);
      const brush = cache.wet.getContext('2d', {alpha:false});
      brush.filter='saturate(.58) brightness(.77)';
      brush.drawImage(cache.dry, 0, 0);
      brush.filter='none';
      // Overcast light softens the clearing while mist gathers low in the gorge.
      const cloud=brush.createLinearGradient(0,0,0,photoH);
      cloud.addColorStop(0,'rgba(49,67,81,.32)');
      cloud.addColorStop(.55,'rgba(91,119,124,.19)');
      cloud.addColorStop(1,'rgba(48,72,74,.27)');
      brush.fillStyle=cloud;brush.fillRect(0,0,photoW,photoH);
    }
    ctx.drawImage(this.wet >= .995 ? cache.wet : cache.dry, Math.round(x), Math.round(y));
    if (this.wet > .005 && this.wet < .995) {
      const alpha=ctx.globalAlpha;
      ctx.globalAlpha=alpha*this.wet;
      ctx.drawImage(cache.wet,Math.round(x),Math.round(y));
      ctx.globalAlpha=alpha;
    }
  }

  draw(ctx, kind, variant, x, y, width, height, opacity = 1) {
    if (opacity <= 0 || width <= 0 || height <= 0) return;
    const n = Math.abs(Math.trunc(variant) || 0);
    if (kind === 'bird') {
      const current = ctx.globalAlpha;
      ctx.globalAlpha = current * Math.min(1, opacity);
      ctx.drawImage(this.birds[n % this.birds.length], x - width * .5, y - height, width, height);
      ctx.globalAlpha = current;
      return;
    }
    const group = this.crops[kind];
    if (!group) return;
    const index = n % group.length, crop = group[index];
    const ratio = Math.max(width/crop[2], height/crop[3]);
    const level = ratio > .62 ? 0 : ratio > .31 ? 1 : ratio > .155 ? 2 : 3;
    const mirrored = Math.floor(n / group.length) % 2 !== 0;
    const previous = ctx.globalAlpha, total = previous * Math.min(1, opacity);
    if (mirrored) {
      ctx.save(); ctx.translate(x, 0); ctx.scale(-1, 1); x = 0;
    }
    const left = x - width * .5, top = y - height;
    if (this.wet >= .995 || this.wet <= .005) {
      const sprite = this.spriteLevel(kind, index, level, this.wet > .5);
      ctx.globalAlpha = total;
      ctx.drawImage(sprite.bitmap, left, top, width, height * sprite.padRatio);
    } else {
      const dry = this.spriteLevel(kind, index, level, false);
      const wet = this.spriteLevel(kind, index, level, true);
      const wetAlpha = total * this.wet, padded = height * dry.padRatio;
      ctx.globalAlpha = (total-wetAlpha)/(1-wetAlpha);
      ctx.drawImage(dry.bitmap, left, top, width, padded);
      ctx.globalAlpha = wetAlpha;
      ctx.drawImage(wet.bitmap, left, top, width, padded);
    }
    if (mirrored) ctx.restore();
    else ctx.globalAlpha = previous;
  }
}
globalThis.ForestArt = ForestArt;
