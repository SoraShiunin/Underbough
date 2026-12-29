/* Underbough's rotating ceramic ball and layered camera descent. */
class HeroArt {
  constructor(seed = 1, images = {}) {
    let n = (Number(seed) | 0) || 1;
    this.random = () => {
      n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
      return n / 4294967296;
    };
    this.frameSize = 144;
    this.frames = 40;
    this.atlas = this.makeBallAtlas();
    this.hollow = images['hollow.webp'];
    this.leaves = Array.from({length: 13}, () => ({
      u: this.random(), angle: this.random() * Math.PI * 2,
      spin: 3 + this.random() * 5, tint: this.random() > 0.4 ? '#b88443' : '#dbc787'
    }));
  }

  surface(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }

  makeBallAtlas() {
    const size = this.frameSize;
    const columns = 8;
    const canvas = this.surface(size * columns, size * Math.ceil(this.frames / columns));
    const ctx = canvas.getContext('2d');
    const tw = 256, th = 128;
    const patina = new Float32Array(tw * th);
    for (let i = 0; i < patina.length; i++) {
      const grit = this.random();
      patina[i] = (grit - 0.5) * 5 - (grit > 0.976 ? this.random() * 26 : 0);
    }
    for (let i = 0; i < 80; i++) {
      const x = this.random() * tw, y = this.random() * th;
      const length = 2 + this.random() * 12, slope = this.random() - 0.5;
      for (let t = 0; t < length; t++) {
        const yi = Math.floor(y + t * slope);
        if (yi >= 0 && yi < th) patina[yi * tw + (Math.floor(x + t) % tw)] -= 11;
      }
    }

    // Local surface coordinates and illumination stay fixed across the turn;
    // rotate each visible normal back into the ceramic's material coordinates.
    const normals = [];
    const radius = size / 2 - 1;
    for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
      const x = (i + 0.5 - size / 2) / radius, y = (size / 2 - j - 0.5) / radius;
      const distance = Math.sqrt(x*x+y*y);
      if (distance > 1 + 0.5 / radius) continue;
      const z = Math.sqrt(Math.max(0, 1 - x*x-y*y));
      const lit = Math.max(0, -0.38*x + 0.76*y + 0.53*z);
      const bounce = Math.max(0, -y - 0.08) * (0.32 + z*0.12);
      const bounceSky = Math.max(0, 0.67*x + 0.7*y - z*0.38);
      const spec = Math.pow(Math.max(0, -0.23*x + 0.44*y + 0.868*z), 110) * 49;
      const shine = Math.pow(lit, 7) * 12 + spec;
      normals.push({idx: 4 * (j * size + i), x, y, z,
        light: 0.47 + 0.55 * lit, bounce, sky: bounceSky, shine,
        alpha: Math.max(0, Math.min(1, (1-distance)*radius + 0.5)) * 255});
    }
    for (let frame = 0; frame < this.frames; frame++) {
      const a = frame / this.frames * 2 * Math.PI;
      const cos = Math.cos(a), sin = Math.sin(a);
      const img = ctx.createImageData(size, size);
      for (const p of normals) {
        const my = p.y * cos + p.z * sin, mz = -p.y*sin + p.z*cos;
        const plane = Math.abs(0.879*p.x + 0.407*my + 0.248*mz);
        const stripe = Math.max(0, Math.min(1, (0.265 - plane) * radius));
        const u = Math.min(tw - 1, Math.max(0, Math.floor((Math.atan2(mz,p.x) / (Math.PI*2) + 0.5) * tw)));
        const v = Math.min(th - 1, Math.max(0, Math.floor((0.5 - Math.asin(Math.max(-1,Math.min(1,my))) / Math.PI) * th)));
        const inlay = Math.max(0, Math.min(1, (p.x * 0.572 + my * -0.148 + mz * 0.806 - 0.9976) * 1100));
        const stain = patina[v * tw + u];
        const shade = p.light * (1 - 0.85*inlay);
        img.data[p.idx]     = (235 - stripe*35) * shade + p.shine + p.bounce*44 + p.sky*5 + stain;
        img.data[p.idx + 1] = (221 - stripe*151) * shade + p.shine + p.bounce*24 + p.sky*10 + stain;
        img.data[p.idx + 2] = (187 - stripe*141) * shade + p.shine + p.bounce*14 + p.sky*13 + stain;
        img.data[p.idx + 3] = p.alpha;
      }
      ctx.putImageData(img, (frame % columns) * size, Math.floor(frame/columns) * size);
    }
    return canvas;
  }

  ball(ctx, x, y, radius, rotation, steer = 0, wet = 0) {
    if (!(radius > 0)) return;
    const cycles = rotation / (2 * Math.PI);
    const frame = Math.floor((cycles - Math.floor(cycles)) * this.frames) % this.frames;
    const size = this.frameSize;
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(Math.max(-1, Math.min(1, steer)) * 0.11);
    ctx.drawImage(this.atlas, (frame % 8) * size, Math.floor(frame/8) * size, size, size,
      -radius, -radius, radius*2,radius*2);
    if (wet > 0.05) {
      ctx.fillStyle = 'rgba(255,251,226,' + Math.min(0.52, wet * 0.55) + ')';
      ctx.beginPath();
      ctx.ellipse(-radius*0.25, -radius*0.42, radius*0.073,radius*0.028,-0.5,0,Math.PI*2);
      ctx.fill();
    }
    ctx.restore();
  }

  shaftPose(w, h, phase, lateral) {
    const p = Math.max(0, Math.min(1, phase));
    const drift = Math.sin(Math.PI*p);
    return {
      x: w*(.50 + lateral*.105 + .11*drift),
      y: h*(.65 - .153*drift + .034*p),
      radius: Math.min(h*(.119 - .018*drift + .005*p), w*.185)
    };
  }

  shaft(ctx,w,h,phase,time,lateral,rotation,drawBall=true) {
    const p=Math.max(0,Math.min(1,phase));
    const drift=Math.sin(Math.PI*p);
    const travel=.32*p+.68*p*p;
    const texture=this.hollow;
    const width=texture.naturalWidth||texture.width, height=texture.naturalHeight||texture.height;
    const landingProgress=Math.max(0,Math.min(1,(p-.73)/.27));
    const landingEase=landingProgress*landingProgress*(3-2*landingProgress);
    const zoom=Math.max(w/width,h/height)*(1.065+.09*travel+.97*landingEase);
    const dw=width*zoom,dh=height*zoom;
    // Keep entering and exiting camera rays on the lower aperture. Camera watches the
    // sphere from above and behind while the nearest wall detail grows into the frame.
    const left=Math.max(w-dw,Math.min(0,w*(.50-.019*lateral)-dw*(.50+.009*travel)));
    const top=Math.max(h-dh,Math.min(0,h*(.50+.12*landingEase)-dh*(.48+.21*landingEase)));
    ctx.save();
    ctx.drawImage(texture,left,top,dw,dh);

    // Sparkles track the water seam baked in the near left wall, flowing towards the bank.
    ctx.save();
    ctx.lineWidth=Math.max(.6,w/1500);
    for(let i=0;i<32;i++){
      const v=.18+((i*.01394 + time*.16)%.55);
      const u=.155 + .038*Math.sin(v*9)+.065*v;
      const xp=left+u*dw, yp=top+v*dh;
      ctx.strokeStyle='rgba(200,218,206,'+(.10+.20*(.5+.5*Math.sin(i+time*3)))+')';
      ctx.beginPath();ctx.moveTo(xp,yp);ctx.lineTo(xp+.0006*dw,yp+.003*dh);ctx.stroke();
    }
    ctx.restore();

    for(const leaf of this.leaves){
      // A few leaves enter below the ball, drift across the shaft and rush past overhead.
      const distance=(leaf.u+travel*1.12)%1;
      const size=(.0023+.014*distance*distance)*Math.min(w,h);
      const angle=leaf.angle+Math.sin(time*1.1+leaf.u*10)*.095;
      const xx=w*(.5+Math.cos(angle)*(.055+distance*.62)-lateral*.028);
      const yy=h*(.79-distance*.93+Math.sin(angle)*distance*.25);
      ctx.save();
      ctx.translate(xx,yy);ctx.rotate(angle+travel*leaf.spin);
      ctx.scale(1,.42+.45*Math.sin(time*2.7+angle));
      ctx.globalAlpha=Math.min(1, distance*11, (1-distance)*15)*.85;
      ctx.fillStyle=leaf.tint;
      ctx.beginPath();ctx.moveTo(-size,0);ctx.quadraticCurveTo(-size*.2,-size*.73,size,0);
      ctx.quadraticCurveTo(size*.2,size*.67,-size,0);ctx.fill();
      ctx.strokeStyle='#76543c';ctx.lineWidth=Math.max(.45,size*.067);
      ctx.beginPath();ctx.moveTo(size*.85,0);ctx.lineTo(-size*1.16,size*.06);ctx.stroke();
      ctx.restore();
    }

    const pose=this.shaftPose(w,h,p,lateral);
    const nearing=Math.max(0,(p-.68)/.32);
    if(nearing>0){
      const offset=pose.radius*(1.18+(1-nearing)*2.5);
      ctx.save();ctx.translate(pose.x,pose.y+offset);
      ctx.scale(pose.radius*(1.19+.45*(1-nearing)),pose.radius*.29);
      const shade=ctx.createRadialGradient(0,0,0,0,0,1);
      shade.addColorStop(0,'rgba(49,31,20,'+(.43*nearing)+')');
      shade.addColorStop(1,'rgba(49,31,20,0)');
      ctx.fillStyle=shade;ctx.beginPath();ctx.arc(0,0,1,0,Math.PI*2);ctx.fill();ctx.restore();
    }
    if(drawBall)this.ball(ctx,pose.x,pose.y,pose.radius,rotation,lateral,.55);
    ctx.restore();
  }
}
globalThis.HeroArt = HeroArt;
