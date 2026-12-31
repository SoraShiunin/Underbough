// The same compiled Blood module runs on either side. The worker knows
// only about the request packet and transferable mesh/instance buffers.
if (typeof document === 'undefined') {
    let wasm, request, packet, resident;
    const copy = (type,p,n) => new type(wasm.memory.buffer,p>>>0,Number(n)).slice();
    const env = {
        ub_trail_emit(slot,p,n,b,m) {
            packet.meshes.push({slot,data:copy(Uint32Array,p,n),box:copy(Float64Array,b,m)});
        },
        ub_trail_finish(p,n,r,m) {
            packet.tiles = copy(Int32Array,p,n);
            packet.roots = copy(Float32Array,r,m);
        },
        ub_grove_has(key) { return +resident.has(key); },
        ub_grove_template(key,solid,p,n) {
            packet.shapes.push({key,solid,data:copy(Uint32Array,p,n)});
            if (key%4===3) resident.add(Math.floor(key/4));
            return 1;
        }
    };
    function unavailable(){ throw Error('Unsupported device in terrain worker'); }
    self.onmessage = async ({data}) => {
        try {
            if (data.module) {
                for (const item of WebAssembly.Module.imports(data.module)) {
                    if (item.kind==='function' && !Object.hasOwn(env,item.name)) env[item.name]=unavailable;
                }
                wasm = (await WebAssembly.instantiate(data.module,{env})).exports;
                wasm.__wasm_call_ctors?.();
                request = wasm.blood_alloc(160*8,16)>>>0;
                if (!request || !wasm.ub_bake_trail) throw Error('Terrain module unavailable');
                self.postMessage({ready:true});
                return;
            }
            packet = {serial:data.serial,meshes:[],shapes:[]};
            resident = new Set(data.resident);
            new Float64Array(wasm.memory.buffer,request,160).set(data.key);
            if (!wasm.ub_bake_trail(request,data.key.length) || !packet.tiles) throw Error('Incomplete terrain');
            const handles = [packet.tiles.buffer,packet.roots.buffer];
            for (const m of packet.meshes) handles.push(m.data.buffer,m.box.buffer);
            for (const s of packet.shapes) handles.push(s.data.buffer);
            self.postMessage(packet,handles);
            packet = null;
        } catch { self.postMessage({failed:true}); }
    };
}

export function trailWorker(module,memory,graphics) {
    // At most one job executes. Pending requests own no GPU buffers
    // until the corresponding response arrives. Drop superseded keys
    // including freecam jumps, trial finish changes and cancelled falls.
    const jobs = new Map();
    let worker, online=false, inflight=null, selected=null, serial=0, frame=0, order=0, timer;
    function drop(job) {
        jobs.delete(job.id);
        for (const id of job.handles) graphics.cancelTerrain(id);
    }
    function dispose(){
        clearTimeout(timer);
        worker?.terminate();
        worker=null;
        online=false;
        for (const job of jobs.values()) drop(job);
        inflight=selected=null;
    }
    function send() {
        if (!online || inflight) return;
        // Blood requests cells in deadline order. Follow this frame's
        // order even when a newer promotion overtakes an older proxy.
        // Stop baking if the browser is still uploading several packets.
        let next=null, waiting=0;
        for (const job of jobs.values()) {
            if (job.frame!==frame) continue;
            if (job.packet) {
                if (!job.ready) waiting++;
            } else if (!next || job.order<next.order) next=job;
        }
        if (!next || waiting>=2) return;
        inflight=next;
        timer=setTimeout(dispose,12000);
        try {
            worker.postMessage({serial:next.serial,key:next.key,resident:graphics.resident()});
        } catch { dispose(); }
    }
    try {
        worker = new Worker(new URL('./trail.js',import.meta.url),{type:'module',name:'Underbough terrain'});
        worker.onerror = worker.onmessageerror = dispose;
        worker.onmessage = ({data}) => {
            if (!worker) return;
            clearTimeout(timer);
            if (data.ready) online=true;
            else if (data.failed || data.serial!==inflight?.serial) return dispose();
            else {
                if (jobs.get(inflight.id)===inflight) inflight.packet=data;
                inflight=null;
            }
            send();
        };
        timer=setTimeout(dispose,12000);
        worker.postMessage({module});
    } catch { dispose(); }

    // Commit a completed packet even when the final upload consumes the
    // last byte of this frame's allowance. A camera cut can finish an
    // already transferred cell without throwing its GPU buffers away.
    function upload(job,allowance,until=Infinity) {
        const {shapes,meshes,tiles}=job.packet;
        while (allowance>0 && shapes.length) {
            const s=shapes.pop();
            if (!graphics.uploadGrove(s.key,s.solid,s.data)) { dispose(); return 0; }
            allowance-=s.data.byteLength;
            if (performance.now()>=until) allowance=0;
        }
        while (allowance>0 && meshes.length) {
            const m=meshes.pop();
            const id=graphics.uploadTerrain(m.data);
            if (!id) { dispose(); return 0; }
            job.handles.push(id);
            job.bounds[m.slot*7]=id;
            job.bounds.set(m.box,m.slot*7+1);
            allowance-=m.data.byteLength;
            if (performance.now()>=until) allowance=0;
        }
        if (!meshes.length && !shapes.length) {
            job.bounds.set(tiles,42);
            job.ready=true;
        }
        return allowance;
    }

    function pump(dt){
        if (!worker) return;
        selected=null;
        frame++;
        order=0;
        // One GL buffer is the smallest indivisible upload. Always make
        // progress on the first one, then enforce both limits between calls.
        const late=dt>0.022;
        const until=performance.now()+(late ? 0.65 : 1.25);
        let allowance=(late ? 384 : 640)*1024;
        for (const job of jobs.values()) {
            if (frame-job.frame>2) drop(job);
        }
        while (allowance>0) {
            let first=null;
            for (const job of jobs.values()) {
                if (job.frame!==frame-1 || !job.packet || job.ready) continue;
                if (!first || job.order<first.order) first=job;
            }
            if (!first) break;
            allowance=upload(first,allowance,until);
        }
    }

    function request(p,n,urgent) {
        if (!worker) return -1;
        const key = new Float64Array(memory().buffer,p>>>0,Number(n));
        const id = key.join('|');
        const prior = jobs.get(id);
        if (prior) {
            if (prior.frame!==frame) {
                prior.frame=frame;
                prior.order=order++;
            }
            if (urgent && prior.packet && !prior.ready) {
                upload(prior,Infinity);
                if (!worker) return -1;
            }
            if (prior.ready) { selected=prior;return 1; }
            if (urgent) { drop(prior); return -1; }
            send();
            return 0;
        }
        if (urgent) return -1;
        if (jobs.size>=8) {
            let stale=null;
            for (const old of jobs.values()) {
                if (old.frame===frame || old===inflight) continue;
                if (!stale || old.frame<stale.frame ||
                    (old.frame===stale.frame && old.order>stale.order)) stale=old;
            }
            if (stale) drop(stale);
            if (jobs.size>=8) return -1;
        }
        jobs.set(id,{id,key:key.slice(),frame,order:order++,serial:++serial,handles:[],bounds:new Float64Array(44)});
        send();
        return worker ? 0 : -1;
    }
    function receive(p,n,r,m) {
        const job=selected;
        selected=null;
        if (!job?.ready || !jobs.has(job.id)) return -1;
        const roots=job.packet.roots;
        if (Number(n)!==44 || roots.length>Number(m) || roots.length%12) { drop(job); return -1; }
        new Float64Array(memory().buffer,p>>>0,44).set(job.bounds);
        new Float32Array(memory().buffer,r>>>0,roots.length).set(roots);
        jobs.delete(job.id); // Blood owns these GPU handles from here on.
        return roots.length;
    }
    function workerOnly() { throw Error('Terrain output belongs to the terrain worker'); }
    return {pump,dispose,imports:{ub_trail_request:request,ub_trail_receive:receive,
        ub_trail_emit:workerOnly,ub_trail_finish:workerOnly}};
}
