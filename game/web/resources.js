// Browser resources for the Blood platform services. The Wasm module
// chooses every path, owns serialization, and decides when to save.
const decoder = new TextDecoder(), encoder = new TextEncoder();
const storePrefix = 'underbough.blood.v1.';

async function fetchOK(name) {
    const response = await fetch(name);
    if (!response.ok) throw new Error(name + ' returned ' + response.status);
    return response;
}

export async function compilePlayer() {
    const response = await fetchOK('./underbough.wasm');
    if (WebAssembly.compileStreaming && response.headers.get('Content-Type')?.split(';')[0] === 'application/wasm') {
        return WebAssembly.compileStreaming(response);
    }
    return WebAssembly.compile(await response.arrayBuffer());
}

// One optional bank avoids making a separate request per audio sample.
export async function loadSounds() {
    const buffer = await (await fetchOK('./sounds.bin')).arrayBuffer();
    const view = new DataView(buffer);
    if (buffer.byteLength < 4 || view.getUint32(0) !== 0x55425331) throw new Error('Invalid audio bank');
    const sounds = new Map();
    for (let at = 4; at < buffer.byteLength;) {
        if (at + 8 > buffer.byteLength) throw new Error('Missing audio header');
        const key = view.getUint32(at, true), size = view.getUint32(at+4, true);
        at += 8;
        if (!key || key > 512 || at + key + size > buffer.byteLength) throw new Error('Invalid audio entry');
        const name = decoder.decode(new Uint8Array(buffer,at,key));
        at += key;
        sounds.set(name,new Uint8Array(buffer,at,size));
        at += size;
    }
    return sounds;
}

async function readImage(name) {
    const image = new Image();
    image.decoding = 'async';
    image.src = name;
    await image.decode();
    const canvas = document.createElement('canvas');
    const w = canvas.width = image.naturalWidth;
    const h = canvas.height = image.naturalHeight;
    const ctx = canvas.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(image,0,0);
    const bytes = ctx.getImageData(0,0,w,h).data;
    canvas.width = canvas.height = 0;
    return {w,h,bytes};
}

export function resources(getMemory) {
    const data = (p,n) => new Uint8Array(getMemory().buffer, p >>> 0,n >>> 0);
    const string = (p,n) => decoder.decode(data(p,n));
    const images = new Map(), pending = new Map(), bitmap = new Map();
    // These are passed straight to texSubImage2D. Avoid staging large
    // uncompressed copies in canvas, JS arrays and Wasm memory.
    async function preloadBitmap(name) {
        const image = new Image();
        image.decoding = 'async';
        image.src = name;
        try {
            await image.decode();
            bitmap.set(name,image);
        } catch { /* Optional scenery. The generated plants still render. */ }
    }
    function takeBitmap(p,n) {
        const name = string(p,n), image = bitmap.get(name);
        bitmap.delete(name);
        return image;
    }
    const load = name => {
        if (!pending.has(name)) {
            const promise = readImage(name).then(image => images.set(name,image));
            pending.set(name,promise);
        }
        return pending.get(name);
    };
    async function prepare() {
        const font = 'assets/type/journal.uaf';
        await Promise.all([
            fetchOK(font).then(r => r.arrayBuffer()).then(buf => images.set(font,{w:0,h:0,bytes:new Uint8Array(buf)})),
            ...['spatial-foliage','spray-meadows','spray-canopy','spray-shore','spray-fringe']
                .map(item => preloadBitmap('assets/'+item+'.webp')),
            ...['menu/underbough','menu/stroke','horizons','biome-surfaces','weathered-heartwood']
                .map(item => load('assets/'+item+'.webp'))
        ]);
    }
    const imports = {
        ub_image_size(p,n,result,count) {
            const key = string(p,n);
            const image = images.get(key);
            if (!image) {
                // Journal thumbnails are requested by Blood as the picker opens.
                if (!pending.has(key) && /^assets\/menu\/[a-z0-9-]+\.webp$/.test(key))
                    load(key).catch(error => console.warn('Image unavailable', key, error));
                return 0;
            }
            if (count < 2) return 0;
            const size = new Int32Array(getMemory().buffer,result >>> 0,2);
            size[0] = image.w;
            size[1] = image.h;
            return image.bytes.length;
        },
        ub_image_copy(p,n,dest,size) {
            const key = string(p,n);
            const image = images.get(key);
            if (!image || image.bytes.length !== size) return 0;
            data(dest,size).set(image.bytes);
            // The game keeps uploaded art in the GPU and material sheets in Wasm.
            images.delete(key);
            pending.delete(key);
            return 1;
        },
        ub_store_read(p,n,dest,limit) {
            const key = string(p,n);
            if (!key.startsWith('underbough.') || key.length > 128) return -1;
            try {
                const value = localStorage.getItem(key);
                if (value === null) return 0;
                if (value.length > 2*limit + 4) return -1;
                if (key.startsWith(storePrefix)) {
                    const bytes = atob(value);
                    if (bytes.length > limit || !bytes.length) return -1;
                    const out = data(dest,bytes.length);
                    for (let i=0; i<bytes.length; i++) out[i] = bytes.charCodeAt(i);
                    return bytes.length;
                }
                const bytes = encoder.encode(value);
                if (bytes.length > limit) return -1;
                data(dest,bytes.length).set(bytes);
                return bytes.length;
            } catch { return -1; }
        },
        ub_store_write(p,n,src,length) {
            const key = string(p,n);
            if (!key.startsWith(storePrefix) || key.length > 128 || !length || length > 65536) return 0;
            try {
                const bytes = data(src,length);
                let binary = '';
                for (let at=0; at<length; at+=4096)
                    binary += String.fromCharCode(...bytes.subarray(at,at+4096));
                localStorage.setItem(key,btoa(binary));
                return 1;
            } catch { return 0; }
        },
        ub_date() {
            const d = new Date();
            return d.getUTCFullYear()*1000000+(d.getUTCMonth()+1)*10000+d.getUTCDate()*100+d.getUTCHours();
        },
        ub_seed() {
            return crypto.getRandomValues(new Uint32Array(1))[0];
        }
    };
    return {imports,prepare,takeBitmap};
}
