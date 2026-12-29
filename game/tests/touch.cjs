const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

class Target {
  constructor(drive) {
    this.dataset = {drive};
    this.events = new Map();
    this.attrs = new Map();
    this.capture = new Set();
    this.props = new Map();
    this.style = {setProperty: (key, value) => this.props.set(key,value)};
  }
  addEventListener(name, fn) { this.events.set(name, [...this.events.get(name) || [], fn]); }
  trigger(name, event) {
    for(const fn of this.events.get(name) || [])fn({button:0,target:this,preventDefault(){},...event});
  }
  setPointerCapture(id) { this.capture.add(id); }
  hasPointerCapture(id) { return this.capture.has(id); }
  releasePointerCapture(id) { this.capture.delete(id); this.trigger('lostpointercapture',{pointerId:id}); }
  setAttribute(name,val) { this.attrs.set(name,val); }
  removeAttribute(name) { this.attrs.delete(name); }
  getBoundingClientRect() {
    this.reads=(this.reads||0)+1;
    return {left:20,top:25,width:this.width||120,height:this.width||120};
  }
}

const src = fs.readFileSync(path.join(__dirname,'../src/game.html'),'utf8');
const code = src.slice(src.indexOf('window.TouchDrive ='),src.indexOf('window.GameUI ='));
const events = new Target();
const window = {};
vm.runInNewContext(code,{window,addEventListener:(...args)=>events.addEventListener(...args)});
const pad = new Target(), stick = new Target();
pad.querySelector=selector=>selector==='#steer-stick'?stick:null;
let playing = true, taps=0;
const drive = new window.TouchDrive(pad,()=>playing,()=>taps++);
const from = (id,x,y,timeStamp=100)=>({pointerId:id,clientX:x,clientY:y,timeStamp,pointerType:'touch'});
const close = (val,expected)=>assert.ok(Math.abs(val-expected)<1e-10,`expected ${expected}, got ${val}`);
const axes = (x,y)=>{close(drive.steer,x);close(drive.throttle,y);};

assert.equal(window.TouchDrive.axis(-2),-1);
assert.equal(window.TouchDrive.axis(2),1);
assert.equal(window.TouchDrive.axis(.15),0);
close(window.TouchDrive.axis(.58),.5);
assert.doesNotMatch(src,/data-drive=|Hold Faster or Slower/);
assert.match(src,/aria-label="Driving joystick"/);
pad.trigger('pointerdown',from(10,80,85));
axes(0,0);
assert.ok(stick.attrs.has('data-active'));
assert.ok(pad.hasPointerCapture(10));
events.trigger('pointermove',from(10,83,82));
axes(0,0); // radial deadzone; both components near center
events.trigger('pointermove',from(10,100.88,85));
axes(.5,0);
assert.equal(stick.props.get('--travel-x'),'20.9px');
assert.equal(stick.props.get('--travel-y'),'0.0px');
events.trigger('pointermove',from(10,80,64.12));
axes(0,.5);
assert.equal(stick.props.get('--travel-y'),'-20.9px');
events.trigger('pointermove',from(10,80,175));
axes(0,-1);
events.trigger('pointermove',from(10,140,25));
axes(Math.SQRT1_2,Math.SQRT1_2);
events.trigger('pointermove',from(10,20,145));
axes(-Math.SQRT1_2,-Math.SQRT1_2);
pad.trigger('pointerdown',from(12,40,50));
events.trigger('pointermove',from(12,40,50));
assert.equal(drive.pointer,10,'other finger cannot steal joystick');
events.trigger('pointerup',from(12,40,50));
axes(-Math.SQRT1_2,-Math.SQRT1_2);
events.trigger('pointermove',from(10,15,85));
axes(-1,0); // outside pad
events.trigger('pointerup',from(10,80,85));
axes(0,0);
assert.equal(pad.capture.size,0);
assert.equal(stick.reads,1,'no layout reads while dragging');
assert.equal(taps,0,'returning to center after a drag is not a tap');
for(const [id,event] of [[11,'pointercancel'],[12,'lostpointercapture']]){
  pad.trigger('pointerdown',from(id,363,302));
  axes(0,0);
  assert.equal(stick.props.get('--origin-x'),'363px');
  assert.equal(stick.props.get('--origin-y'),'302px');
  events.trigger('pointermove',from(id,363,250));
  axes(0,1);
  if(event==='lostpointercapture')pad.releasePointerCapture(id);
  else events.trigger(event,from(id,363,250));
  axes(0,0);
  assert.equal(drive.pointer,null);
}
pad.trigger('pointerdown',from(13,140,145));
events.trigger('pointermove',from(13,140,200));
axes(0,-1);
drive.reset();
axes(0,0);
assert.equal(drive.pointer,null);
assert.equal(pad.capture.size,0,'pause/restart releases pointer');
assert.equal(stick.attrs.has('data-active'),false);
assert.equal(stick.props.get('--travel-y'),'0.0px');
playing=false;
pad.trigger('pointerdown',from(14,150,30));
axes(0,0);
assert.equal(drive.pointer,null);
playing=true;
for(const button of [1,2])pad.trigger('pointerdown',{...from(15,35,60),button});
assert.equal(drive.pointer,null);
for(const event of ['resize','pagehide']){
  pad.trigger('pointerdown',from(16,190,360));
  events.trigger('pointermove',from(16,300,360));
  axes(1,0);
  events.trigger(event,{});
  axes(0,0);
  assert.equal(pad.capture.size,0);
}
pad.trigger('pointerdown',from(17,21,32));
events.trigger('pointerup',from(17,21,32,570));
pad.trigger('pointerdown',from(18,170,700));
events.trigger('pointerup',from(18,200,700,200));
assert.equal(taps,0,'long holds and quick flicks do not wake the HUD');
pad.trigger('pointerdown',from(19,77,788));
events.trigger('pointerup',from(19,79,786,220));
assert.equal(taps,1);
stick.width=140;
pad.setPointerCapture=()=>{throw Error('capture unavailable')};
pad.trigger('pointerdown',from(20,1,1));
axes(0,0);
events.trigger('pointermove',from(20,25.36,1));
axes(.5,0);
events.trigger('pointermove',{...from(20,36,1),pointerType:'mouse',buttons:0});
axes(0,0);
assert.equal(drive.pointer,null);
assert.equal(taps,1);
console.log('Floating joystick placement, axes, tap, capture, second finger, resize and cancellation passed.');
