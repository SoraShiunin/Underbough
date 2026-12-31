// Browser startup and event transport. Gameplay and UI run inside Blood.
import {createGraphics} from './driver.js';
import {trailWorker} from './trail.js';
import {createSound} from './web_sound.js';
import {compilePlayer,resources,loadSounds} from './resources.js';

const canvas = document.getElementById('view');
const cover = document.getElementById('arrival');
const retry = document.getElementById('retry');
const message = document.getElementById('status');
retry.addEventListener('click', () => location.reload());

function fail(reason,error) {
    if (error) console.error(error);
    message.textContent = reason;
    retry.hidden = false;
    for (const effect of cover.getAnimations?.() || []) effect.cancel();
    cover.classList.add('failed');
    cover.hidden = false;
}

async function start() {
    // All persistent browser data must stay on the original play origin.
    if (location.hostname === 'play-underbough.safirey.chatgpt.site') {
        location.replace('https://underbough.safirey.com/' + location.search + location.hash);
        return;
    }
    const coarse = matchMedia('(pointer:coarse)');
    const gl = canvas.getContext('webgl2',{
        alpha:true, depth:true, stencil:true, antialias:true,
        powerPreference:'high-performance', preserveDrawingBuffer:false
    });
    if (!gl) {
        fail('Underbough needs WebGL 2. Try a browser with hardware acceleration enabled.');
        return;
    }
    let instance;
    const memory = () => instance.exports.memory;
    const art = resources(memory);
    const graphics = createGraphics(gl,memory,art.takeBitmap);
    const sound = createSound(memory,loadSounds);
    const [module] = await Promise.all([compilePlayer(),art.prepare()]);
    const trail = trailWorker(module,memory,graphics);
    const env = {...graphics.imports,...art.imports,...sound.imports,...trail.imports};
    instance = await WebAssembly.instantiate(module,{env});
    const wasm = instance.exports;
    wasm.__wasm_call_ctors?.();

    const events = new Float64Array(256*6);
    const ptr = wasm.blood_alloc(events.byteLength,16) >>> 0;
    if (!ptr) throw new Error('Unable to allocate browser input');
    let used = 0, last = 0, request = 0, active = true;
    let started = false, unlocked = false, focused = !document.hidden;
    let inputScale = 256;
    function resize() {
        const w = Math.max(1,canvas.clientWidth), h = Math.max(1,canvas.clientHeight);
        const ratio = Math.min(devicePixelRatio || 1,Math.sqrt((coarse.matches ? 1440000 : 2880000)/(w*h)),4096/Math.max(w,h));
        const width = Math.max(1,Math.round(w*ratio)), height = Math.max(1,Math.round(h*ratio));
        inputScale = Math.round(width / w * 256);
        if (width !== canvas.width) canvas.width = width;
        if (height !== canvas.height) canvas.height = height;
    }
    resize();
    const handle = wasm.ub_new(canvas.width,canvas.height);
    if (!handle) throw new Error('Unable to create the player');

    function push(type,id=0,x=0,y=0,value=0,stamp=0) {
        if (used+6 > events.length) {
            used = 6;
            events.fill(0,0,6);
            events[0] = 8;
        }
        events[used++] = type;
        events[used++] = id;
        events[used++] = x;
        events[used++] = y;
        events[used++] = value;
        events[used++] = stamp;
    }
    // On a backed-up GPU, Chrome can offer two callbacks in quick
    // succession after a missed refresh. Leave input and elapsed time
    // queued for the next callback instead of extending the GPU queue.
    let pending = null, issued = 0, congested = 0, recentMiss = 0, deferred = false;
    function present(now) {
        if (!active) return;
        try {
            const flags = (focused ? 1 : 0) | (document.hidden ? 2 : 0) | (coarse.matches ? 4 : 0) | (inputScale<<8);
            const dt = last ? (now-last)/1000 : 0;
            if (pending) {
                // Callback timestamps follow display refresh, even if delivery
                // was late. Give a busy GPU one short interval from submission,
                // without adding a delay after a genuinely long frame.
                const busy = focused && !document.hidden && dt>0 &&
                    gl.clientWaitSync(pending,0,0)===gl.TIMEOUT_EXPIRED;
                if (busy && !deferred && dt<0.041 && performance.now()-issued<28) {
                    deferred = true;
                    request = requestAnimationFrame(present);
                    return;
                }
                // Never defer twice. If the same fence is still outstanding,
                // keep pacing dense stretches instead of periodically flooding
                // the queue. Completed frames can run immediately.
                if (busy && dt>=0.028) congested = 24;
                gl.deleteSync(pending);
                pending = null;
                deferred = false;
            }
            last = now;
            if (used) new Float64Array(memory().buffer,ptr,used).set(events.subarray(0,used));
            trail.pump(dt);
            const page = wasm.ub_frame(handle,canvas.width,canvas.height,flags,dt,ptr,used);
            used = 0;
            if (page < 0) throw new Error('Invalid browser frame');
            graphics.flush();
            // An isolated late callback (including the first trail upload)
            // says little about throughput. Require two in eight frames.
            // Let the guard expire as soon as the backlog clears.
            if (page!==1 || !focused || document.hidden) {
                congested = recentMiss = 0;
            } else if (congested) {
                congested--;
            } else if (dt>0.041) {
                if (recentMiss) {
                    congested = 24;
                    recentMiss = 0;
                } else recentMiss = 7;
            } else if (recentMiss) recentMiss--;
            if (congested) {
                issued = performance.now();
                pending = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
                gl.flush();
            }
            if (!started && focused && !document.hidden) {
                started = true;
                const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : wasm.ub_arrival_ms(handle);
                if (duration && cover.animate) {
                    cover.classList.add('ready');
                    const intro = cover.animate([{opacity:1},{opacity:0}],{duration,easing:'ease-out'});
                    intro.onfinish = () => { if (!cover.classList.contains('failed')) cover.hidden = true; };
                } else cover.hidden = true;
                canvas.focus({preventScroll:true});
            }
            if (focused && !document.hidden) request = requestAnimationFrame(present);
        } catch (error) {
            active = false;
            sound.suspend();
            fail('The trail stopped rendering. Reload to continue.',error);
        }
    }

    function focus(on) {
        on = on && !document.hidden;
        if (!active || on === focused) return;
        focused = on;
        cancelAnimationFrame(request);
        last = 0;
        used = 0;
        push(8);
        if (!on) {
            present(performance.now());
            sound.suspend();
        } else {
            resize();
            if (unlocked) sound.unlock();
            request = requestAnimationFrame(present);
        }
    }
    function beginInput() {
        focus(true);
        canvas.focus({preventScroll:true});
        unlocked = true;
        sound.unlock();
    }
    function key(event,down) {
        if ((down && (event.ctrlKey || event.metaKey || event.altKey)) || !(event.keyCode > 0 && event.keyCode < 256)) return;
        if (down && event.repeat) return;
        if (down) beginInput();
        if ([8,9,13,27,32,37,38,39,40].includes(event.keyCode)) event.preventDefault();
        push(down?1:2,event.keyCode,0,0,0,event.timeStamp);
    }
    window.addEventListener('keydown',e=>key(e,true));
    window.addEventListener('keyup',e=>key(e,false));
    canvas.addEventListener('contextmenu',e=>e.preventDefault());
    function pointer(event,kind) {
        const rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        if (kind===3) {
            beginInput();
            if (canvas.hasPointerCapture && !canvas.hasPointerCapture(event.pointerId)) {
                try { canvas.setPointerCapture(event.pointerId); } catch {}
            }
        }
        event.preventDefault();
        push(kind,event.pointerId,
            (event.clientX - rect.left)*canvas.width/rect.width,
            (event.clientY - rect.top)*canvas.height/rect.height,
            event.button,event.timeStamp);
    }
    for (const [i,name] of ['pointerdown','pointermove','pointerup','pointercancel'].entries())
        canvas.addEventListener(name,e=>pointer(e,i+3),{passive:false});
    canvas.addEventListener('lostpointercapture',event=>push(6,event.pointerId));
    canvas.addEventListener('wheel',event=>{
        event.preventDefault();
        const scale = event.deltaMode===1 ? 3 : event.deltaMode===2 ? 1 : 100;
        push(7,0,0,0,-event.deltaY/scale,event.timeStamp);
    },{passive:false});

    window.addEventListener('resize',resize);
    window.addEventListener('blur',()=>focus(false));
    window.addEventListener('focus',()=>focus(true));
    document.addEventListener('visibilitychange',()=>focus(!document.hidden));
    window.addEventListener('pageshow',()=>focus(true));
    window.addEventListener('pagehide',event=>{
        focus(false);
        if (event.persisted || !active) return;
        active = false;
        trail.dispose();
        wasm.ub_close(handle);
        wasm.blood_free(ptr,events.byteLength);
        sound.dispose();
        graphics.dispose();
    });
    canvas.addEventListener('webglcontextlost',event=>{
        event.preventDefault();
        active = false;
        cancelAnimationFrame(request);
        trail.dispose();
        sound.suspend();
        fail('The graphics connection was lost. Reload to continue.');
    });
    request = requestAnimationFrame(present);
}

start().catch(error=>fail('Underbough couldn’t load. Check your connection and try again.',error));
