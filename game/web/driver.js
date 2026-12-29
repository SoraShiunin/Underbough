// GLES 1.1 client arrays and the fixed-function subset used by the Blood
// graphics service. The WebGL2 context is exclusive to this adapter.
const VERTEX = `#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec4 color;
layout(location=2) in vec3 normal;
layout(location=3) in vec2 uv;
uniform mat4 projection, modelview;
uniform mat3 normalMatrix;
uniform vec3 ambient, dir0, dir1, diffuse0, diffuse1, specular0, specular1;
uniform vec4 material; // RGB specular reflectance and shininess
uniform vec4 state;    // lighting, texture, alpha threshold (-1 off), fog density
out vec2 texcoord;
out vec4 primary;
out float distanceToEye;

float highlight(vec3 n, vec3 l, float ndl) {
    if (ndl <= 0.0) return 0.0;
    vec3 h = l + vec3(0., 0., 1.);
    float nh = dot(n,h) * inversesqrt(max(dot(h,h), 1e-12));
    return pow(clamp(nh,0.,1.),max(1.,material.a));
}
void main() {
    vec4 eye = modelview * vec4(position,1.);
    gl_Position = projection * eye;
    texcoord = uv;
    primary = color;
    if (state.x > 0.) {
        vec3 n = normalize(normalMatrix * normal);
        float a = max(dot(n,dir0),0.);
        float b = max(dot(n,dir1),0.);
        vec3 rgb = color.rgb * (ambient + diffuse0*a + diffuse1*b);
        if (any(greaterThan(material.rgb,vec3(0.)))) {
            rgb += material.rgb * (specular0*highlight(n,dir0,a)
                                + specular1*highlight(n,dir1,b));
        }
        primary.rgb = clamp(rgb,0.,1.);
    }
    distanceToEye = -eye.z;
}`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform highp sampler2D image;
uniform vec4 state;
uniform vec3 fogColor;
in vec2 texcoord;
in vec4 primary;
in float distanceToEye;
out vec4 result;
void main() {
    vec4 pixel = primary;
    if (state.y > 0.) pixel *= texture(image,texcoord);
    if (pixel.a <= state.z) discard;
    float d = distanceToEye * state.w;
    result = vec4(mix(fogColor,pixel.rgb,exp(-d*d)),pixel.a);
}`;

function link(gl) {
    const program = gl.createProgram();
    try {
        for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
            const shader = gl.createShader(type);
            try {
                gl.shaderSource(shader, source);
                gl.compileShader(shader);
                if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
                    throw new Error(gl.getShaderInfoLog(shader) || 'WebGL shader compilation failed');
                gl.attachShader(program, shader);
            } finally { gl.deleteShader(shader); }
        }
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS))
            throw new Error(gl.getProgramInfoLog(program) || 'WebGL program link failed');
        return program;
    } catch (error) {
        gl.deleteProgram(program);
        throw error;
    }
}

const MODELVIEW = 0x1700, PROJECTION = 0x1701;
const LIGHTING = 0x0b50, LIGHT0 = 0x4000, LIGHT1 = 0x4001, POSITION = 0x1203;
const DIFFUSE = 0x1201, SPECULAR = 0x1202, SHININESS = 0x1601, AMBIENT = 0x0b53;
const FOG = 0x0b60, DENSITY = 0x0b62, FOG_COLOR = 0x0b66, FOG_MODE = 0x0b65;
const ALPHA_TEST = 0x0bc0, NORMALIZE = 0x0ba1, COLOR_MATERIAL = 0x0b57;
const ARRAY_MASK = {0x8074: 1, 0x8076: 2, 0x8075: 4, 0x8078: 8};
const IDENTITY = new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
const MAX_QUADS = 1024;

export function createGraphics(gl, getMemory) {
    const program = link(gl);
    gl.useProgram(program);
    const u = {};
    for (const key of ['projection','modelview','normalMatrix','ambient','dir0','dir1',
        'diffuse0','diffuse1','specular0','specular1','material','state','fogColor','image'])
        u[key] = gl.getUniformLocation(program, key);
    gl.uniform1i(u.image, 0);
    const maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE);

    // Reacquire views after memory.grow. No pointers to borrowed arrays
    // survive a draw, including when multiple strips share a GPU submission.
    let store, bytes, words, floats;
    function views() {
        const buffer = getMemory().buffer;
        if (buffer !== store) {
            store = buffer;
            bytes = new Uint8Array(buffer);
            words = new Uint32Array(buffer);
            floats = new Float32Array(buffer);
        }
    }

    let pendingError = 0;
    function invalid(code = gl.INVALID_ENUM) { pendingError ||= code; }

    const proj = IDENTITY.slice(), mv = IDENTITY.slice();
    const transform = new Float32Array(16), product = new Float32Array(16);
    const normal = new Float32Array(9);
    const stacks = new Map([[proj, []], [mv, []]]), spare = [];
    let matrix = mv, projDirty = true, mvDirty = true, normalDirty = true;
    function changed() {
        if (matrix === proj) projDirty = true;
        else mvDirty = normalDirty = true;
    }
    function multiply(b, index = 0) {
        flush();
        for (let j = 0; j < 16; j += 4) {
            const k = index+j;
            for (let i = 0; i < 4; i++) {
                product[j+i] = matrix[i]*b[k] + matrix[4+i]*b[k+1]
                             + matrix[8+i]*b[k+2] + matrix[12+i]*b[k+3];
            }
        }
        matrix.set(product);
        changed();
    }
    function rotate(deg,x,y,z) {
        const len = Math.hypot(x,y,z);
        if (!len) return;
        x /= len; y /= len; z /= len;
        const rad = deg*Math.PI/180, c = Math.cos(rad), s = Math.sin(rad), t = 1-c;
        const m = transform;
        m.set(IDENTITY);
        m[0]=x*x*t+c;   m[1]=y*x*t+z*s; m[2]=z*x*t-y*s;
        m[4]=x*y*t-z*s; m[5]=y*y*t+c;   m[6]=z*y*t+x*s;
        m[8]=x*z*t+y*s; m[9]=y*z*t-x*s; m[10]=z*z*t+c;
        multiply(m);
    }
    function ortho(l,r,b,t,n,f) {
        if (l === r || b === t || f === n) return invalid(gl.INVALID_VALUE);
        const m = transform;
        m.set(IDENTITY);
        m[0]=2/(r-l); m[5]=2/(t-b); m[10]=-2/(f-n);
        m[12]=-(r+l)/(r-l); m[13]=-(t+b)/(t-b); m[14]=-(f+n)/(f-n);
        multiply(m);
    }
    function updateNormal() {
        // The inverse transpose is proportional to the cofactor matrix.
        // Normalization removes the magnitude but must preserve reflection.
        for (let j = 0; j < 3; j++) {
            const a = 4*((j+1)%3), b = 4*((j+2)%3);
            normal[3*j]   = mv[a+1]*mv[b+2]-mv[a+2]*mv[b+1];
            normal[3*j+1] = mv[a+2]*mv[b]-mv[a]*mv[b+2];
            normal[3*j+2] = mv[a]*mv[b+1]-mv[a+1]*mv[b];
        }
        if (mv[0]*normal[0]+mv[1]*normal[1]+mv[2]*normal[2] < 0)
            for (let k=0; k<9; k++) normal[k] = -normal[k];
        gl.uniformMatrix3fv(u.normalMatrix,false,normal);
        normalDirty = false;
    }

    const lights = [0,1].map(i => ({
        enabled:false, dir:u['dir'+i], diffuse:u['diffuse'+i], specular:u['specular'+i],
        d:new Float32Array(3), s:new Float32Array(3)
    }));
    const black = new Float32Array(3);
    const material = new Float32Array(4), tint = new Float32Array([1,1,1,1]);
    let fog = false, lighting = false, alphaTest = false, textured = false;
    let density = 1, threshold = 0, stateDirty = true, materialDirty = true;
    function updateLight(light) {
        gl.uniform3fv(light.diffuse, light.enabled ? light.d : black);
        gl.uniform3fv(light.specular, light.enabled ? light.s : black);
    }
    function setLight(id, term, ptr) {
        const l = lights[id-LIGHT0];
        if (!l) return invalid();
        flush();
        views();
        const i = ptr >>> 2;
        const x = floats[i], y = floats[i+1], z = floats[i+2];
        if (term === POSITION) {
            // Fixed-function lights are captured in eye space when specified.
            const a = mv[0]*x + mv[4]*y + mv[8]*z;
            const b = mv[1]*x + mv[5]*y + mv[9]*z;
            const c = mv[2]*x + mv[6]*y + mv[10]*z;
            const scale = 1/(Math.hypot(a,b,c) || 1);
            gl.uniform3f(l.dir,a*scale,b*scale,c*scale);
        } else if (term === DIFFUSE || term === SPECULAR) {
            const v = term === DIFFUSE ? l.d : l.s;
            v[0] = x; v[1] = y; v[2] = z;
            updateLight(l);
        } else invalid();
    }
    function setRGB(location, ptr) {
        flush();
        views();
        gl.uniform3fv(location,floats,ptr>>>2,3);
    }

    // Only the fixed modes NORMALIZE, COLOR_MATERIAL, MODULATE, SMOOTH and
    // EXP2 are used. Core depth, stencil and blend operations remain native.
    const capabilities = new Set([gl.DITHER]);
    function toggle(cap,on) {
        if (cap === NORMALIZE || cap === COLOR_MATERIAL) return;
        if (capabilities.has(cap) === on) return;
        flush();
        if (on) capabilities.add(cap);
        else capabilities.delete(cap);
        switch (cap) {
            case LIGHTING: lighting = on; break;
            case FOG: fog = on; break;
            case ALPHA_TEST: alphaTest = on; break;
            case gl.TEXTURE_2D: textured = on; break;
            case LIGHT0: case LIGHT1: {
                const light = lights[cap-LIGHT0];
                light.enabled = on;
                updateLight(light);
                return;
            }
            default:
                if (on) gl.enable(cap);
                else gl.disable(cap);
                return;
        }
        stateDirty = true;
    }

    gl.activeTexture(gl.TEXTURE0);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
    const white = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,white);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,
        new Uint8Array([255,255,255,255]));
    const textures = new Map(), buffers = new Map();
    let nextName = 1, texture = null, bound = null, currentTexture = white;
    function applyTexture(tex) {
        if (currentTexture !== tex) {
            gl.bindTexture(gl.TEXTURE_2D,tex);
            currentTexture = tex;
        }
    }
    function prepare() {
        if (projDirty) {
            gl.uniformMatrix4fv(u.projection,false,proj);
            projDirty = false;
        }
        if (mvDirty) {
            gl.uniformMatrix4fv(u.modelview,false,mv);
            mvDirty = false;
        }
        if (lighting && normalDirty) updateNormal();
        if (lighting && materialDirty) {
            gl.uniform4fv(u.material,material);
            materialDirty = false;
        }
        if (stateDirty) {
            gl.uniform4f(u.state,+lighting,+textured,alphaTest ? threshold : -1,fog ? density : 0);
            stateDirty = false;
        }
        applyTexture(textured && texture ? texture : white);
    }

    // Consecutive independent XY strips often come from stack allocations.
    // Copy positions and UVs now, and keep the original compositing order.
    const quadVao = gl.createVertexArray();
    const quadVertices = gl.createBuffer(), quadIndices = gl.createBuffer();
    const quads = new Float32Array(MAX_QUADS*4*8);
    let queued = 0;
    {
        const indices = new Uint16Array(MAX_QUADS*6);
        for (let k=0; k<MAX_QUADS; k++) {
            const i = 4*k;
            indices.set([i,i+1,i+2,i+2,i+1,i+3],6*k);
        }
        gl.bindVertexArray(quadVao);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,quadIndices);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
        gl.bindBuffer(gl.ARRAY_BUFFER,quadVertices);
        gl.vertexAttribPointer(0,2,gl.FLOAT,false,32,0);
        gl.vertexAttribPointer(1,4,gl.FLOAT,false,32,8);
        gl.vertexAttribPointer(3,2,gl.FLOAT,false,32,24);
        for (const id of [0,1,3]) gl.enableVertexAttribArray(id);
    }
    function flush() {
        if (!queued) return;
        prepare();
        gl.bindVertexArray(quadVao);
        gl.bindBuffer(gl.ARRAY_BUFFER,quadVertices);
        gl.bufferData(gl.ARRAY_BUFFER,quads,gl.STREAM_DRAW,0,queued*32);
        gl.drawElements(gl.TRIANGLES,queued*6,gl.UNSIGNED_SHORT,0);
        queued = 0;
    }
    function queueQuad(xy,uv) {
        if (queued === MAX_QUADS) flush();
        views();
        let dst = queued++ * 32;
        let p = xy >>> 2, t = uv >>> 2;
        for (let j=0; j<4; j++) {
            quads[dst++] = floats[p++];
            quads[dst++] = floats[p++];
            quads[dst++] = tint[0];
            quads[dst++] = tint[1];
            quads[dst++] = tint[2];
            quads[dst++] = tint[3];
            quads[dst++] = textured ? floats[t++] : 0;
            quads[dst++] = textured ? floats[t++] : 0;
        }
    }

    // One cached VAO per VBO. The byte length is known at upload, so a
    // retained draw never needs a synchronous GPU size query.
    const arrays = Array.from({length:4},() => ({}));
    let mask = 0;
    function createBuffer() {
        const handle = gl.createBuffer();
        if (!handle) return null;
        return {handle, size:0, vao:null, mask:0, layout:new Int32Array(16)};
    }
    const stream = createBuffer();
    function pointer(index,n,type,stride,ptr) {
        const a = arrays[index];
        a.n = n;
        a.type = type;
        a.ptr = Number(ptr) >>> 0;
        a.stride = stride;
        a.bytes = n*(type === gl.FLOAT ? 4 : type === gl.SHORT ? 2 : 1);
        a.buffer = bound;
    }
    function configure(target,base) {
        if (!target.vao) target.vao = gl.createVertexArray();
        gl.bindVertexArray(target.vao);
        const changedMask = target.mask ^ mask;
        const layout = target.layout;
        let attached = false;
        for (let i=0; i<4; i++) {
            const bit = 1 << i, j = 4*i;
            if (!(mask & bit)) {
                if (changedMask & bit) gl.disableVertexAttribArray(i);
                continue;
            }
            if (changedMask & bit) gl.enableVertexAttribArray(i);
            const a = arrays[i], offset = a.ptr-base;
            if (layout[j] === a.n && layout[j+1] === a.type &&
                layout[j+2] === a.stride && layout[j+3] === offset) continue;
            if (!attached) {
                gl.bindBuffer(gl.ARRAY_BUFFER,target.handle);
                attached = true;
            }
            gl.vertexAttribPointer(i,a.n,a.type,i === 1 || i === 2,a.stride,offset);
            layout[j] = a.n;
            layout[j+1] = a.type;
            layout[j+2] = a.stride;
            layout[j+3] = offset;
        }
        target.mask = mask;
        if (!(mask & 2)) gl.vertexAttrib4fv(1,tint);
    }
    function draw(mode,first,count) {
        if (!count) return;
        if (!(mask & 1) || count < 0 || first < 0) return invalid(gl.INVALID_VALUE);
        const pos = arrays[0], uv = arrays[3];
        if (!pos.buffer && mode === gl.TRIANGLE_STRIP && first === 0 && count === 4 &&
            pos.n === 2 && pos.type === gl.FLOAT && !pos.stride &&
            (textured ? mask === 9 && !uv.buffer && !uv.stride && uv.type === gl.FLOAT && uv.n === 2
                      : mask === 1)) {
            queueQuad(pos.ptr,uv.ptr);
            return;
        }
        flush();
        prepare();
        if (pos.buffer) {
            configure(pos.buffer,0);
        } else {
            // Upload the exact address range touched by these interleaved
            // client arrays, including their final partial stride.
            views();
            let start = bytes.length, end = 0;
            for (let i=0; i<4; i++) {
                if (!(mask & (1<<i))) continue;
                const a = arrays[i];
                start = Math.min(start,a.ptr);
                end = Math.max(end,a.ptr + (first+count-1)*(a.stride || a.bytes) + a.bytes);
            }
            start -= start % 4;
            if (end > bytes.length || end <= start) return invalid(gl.INVALID_VALUE);
            gl.bindBuffer(gl.ARRAY_BUFFER,stream.handle);
            gl.bufferData(gl.ARRAY_BUFFER,bytes,gl.STREAM_DRAW,start,end-start);
            configure(stream,start);
        }
        gl.drawArrays(mode,first,count);
    }

    function generate(map,count,ptr) {
        views();
        for (let k=0; k<count; k++) {
            const item = map === buffers ? createBuffer() : gl.createTexture();
            const id = item ? nextName++ : 0;
            if (id) map.set(id,item);
            words[(ptr>>>2)+k] = id;
        }
    }
    function dropBuffer(buffer) {
        if (buffer.vao) gl.deleteVertexArray(buffer.vao);
        gl.deleteBuffer(buffer.handle);
    }
    function remove(map,count,ptr) {
        flush();
        views();
        for (let k=0; k<count; k++) {
            const id = words[(ptr>>>2)+k];
            const item = map.get(id);
            if (!item) continue;
            map.delete(id);
            if (map === buffers) {
                if (bound === item) bound = null;
                dropBuffer(item);
            } else {
                if (texture === item) texture = null;
                if (currentTexture === item) applyTexture(white);
                gl.deleteTexture(item);
            }
        }
    }
    function bufferData(target,size,ptr,usage) {
        if (!bound) return invalid(gl.INVALID_OPERATION);
        const n = Number(size), from = ptr >>> 0;
        views();
        if (n < 0 || n + from > bytes.length) return invalid(gl.INVALID_VALUE);
        gl.bindBuffer(target,bound.handle);
        if (n) gl.bufferData(target,bytes,usage,from,n);
        else gl.bufferData(target,0,usage);
        bound.size = n;
    }

    let disposed = false;
    function dispose() {
        if (disposed) return;
        disposed = true;
        queued = 0;
        gl.bindVertexArray(null);
        gl.bindBuffer(gl.ARRAY_BUFFER,null);
        gl.bindTexture(gl.TEXTURE_2D,null);
        gl.useProgram(null);
        for (const b of buffers.values()) dropBuffer(b);
        for (const t of textures.values()) gl.deleteTexture(t);
        buffers.clear();
        textures.clear();
        dropBuffer(stream);
        gl.deleteVertexArray(quadVao);
        gl.deleteBuffer(quadVertices);
        gl.deleteBuffer(quadIndices);
        gl.deleteTexture(white);
        gl.deleteProgram(program);
        store = bytes = words = floats = null;
    }

    let depthWrite = true;
    const imports = {
        glGetError() {
            flush();
            const code = pendingError;
            pendingError = 0;
            return code || gl.getError();
        },
        glGetIntegerv(key,ptr) {
            views();
            // The one host query extends the display metrics with the
            // primary pointer capability, including hybrid desktop devices.
            if (key === 0x55420001) {
                words[ptr>>>2] = globalThis.matchMedia?.('(pointer:coarse)').matches ? 1 : 0;
            } else if (key === gl.MAX_TEXTURE_SIZE) {
                words[ptr>>>2] = maxTextureSize;
            } else {
                words[ptr>>>2] = gl.getParameter(key);
            }
        },
        glViewport(x,y,w,h) { flush(); gl.viewport(x,y,w,h); },
        glClearColor(r,g,b,a) { gl.clearColor(r,g,b,a); },
        glColorMask(r,g,b,a) { flush(); gl.colorMask(!!r,!!g,!!b,!!a); },
        glClear(bits) { flush(); gl.clear(bits); },
        glEnable(cap) { toggle(cap,true); },
        glDisable(cap) { toggle(cap,false); },
        glDepthMask(on) {
            if (depthWrite !== !!on) {
                flush();
                depthWrite = !!on;
                gl.depthMask(depthWrite);
            }
        },
        glDepthFunc(func) { flush(); gl.depthFunc(func); },
        glStencilMask(bits) { flush(); gl.stencilMask(bits); },
        glStencilFunc(func,ref,bits) { flush(); gl.stencilFunc(func,ref,bits); },
        glStencilOp(fail,zfail,pass) { flush(); gl.stencilOp(fail,zfail,pass); },
        glPolygonOffset(factor,units) { flush(); gl.polygonOffset(factor,units); },
        glBlendFunc(src,dst) { flush(); gl.blendFunc(src,dst); },
        glAlphaFunc(func,value) {
            if (func !== gl.GREATER) return invalid();
            if (threshold !== value) {
                flush();
                threshold = value;
                stateDirty = true;
            }
        },
        glMatrixMode(mode) {
            if (mode !== PROJECTION && mode !== MODELVIEW) return invalid();
            matrix = mode === PROJECTION ? proj : mv;
        },
        glLoadIdentity() { flush(); matrix.set(IDENTITY); changed(); },
        glLoadMatrixf(ptr) {
            flush();
            views();
            const at = ptr>>>2;
            for (let i=0; i<16; i++) matrix[i] = floats[at+i];
            changed();
        },
        glMultMatrixf(ptr) { views(); multiply(floats,ptr>>>2); },
        glPushMatrix() {
            const saved = spare.pop() || new Float32Array(16);
            saved.set(matrix);
            stacks.get(matrix).push(saved);
        },
        glPopMatrix() {
            flush();
            const saved = stacks.get(matrix).pop();
            if (!saved) return invalid(0x0504);
            matrix.set(saved);
            spare.push(saved);
            changed();
        },
        glTranslatef(x,y,z) {
            transform.set(IDENTITY);
            transform[12]=x; transform[13]=y; transform[14]=z;
            multiply(transform);
        },
        glRotatef:rotate,
        glScalef(x,y,z) {
            transform.set(IDENTITY);
            transform[0]=x; transform[5]=y; transform[10]=z;
            multiply(transform);
        },
        glOrthof:ortho,
        glFogf(term,value) {
            if (term === FOG_MODE && value === 0x0801) return;
            if (term !== DENSITY) return invalid();
            flush();
            density = value;
            stateDirty = true;
        },
        glFogfv(term,ptr) {
            if (term !== FOG_COLOR) return invalid();
            setRGB(u.fogColor,ptr);
        },
        glLightfv:setLight,
        glLightModelfv(term,ptr) {
            if (term !== AMBIENT) return invalid();
            setRGB(u.ambient,ptr);
        },
        glMaterialf(face,term,value) {
            if (term !== SHININESS) return invalid();
            if (material[3] === value) return;
            flush();
            material[3] = value;
            materialDirty = true;
        },
        glMaterialfv(face,term,ptr) {
            if (term !== SPECULAR) return invalid();
            views();
            const i = ptr>>>2;
            if (material[0] === floats[i] && material[1] === floats[i+1] && material[2] === floats[i+2]) return;
            flush();
            material[0] = floats[i]; material[1] = floats[i+1]; material[2] = floats[i+2];
            materialDirty = true;
        },
        glShadeModel(mode) { if (mode !== 0x1d01) invalid(); },
        glEnableClientState(id) { mask |= ARRAY_MASK[id]; },
        glDisableClientState(id) { mask &= ~ARRAY_MASK[id]; },
        glVertexPointer(n,type,stride,ptr) { pointer(0,n,type,stride,ptr); },
        glColorPointer(n,type,stride,ptr) { pointer(1,n,type,stride,ptr); },
        glNormalPointer(type,stride,ptr) { pointer(2,3,type,stride,ptr); },
        glTexCoordPointer(n,type,stride,ptr) { pointer(3,n,type,stride,ptr); },
        glDrawArrays:draw,
        glIsBuffer(id) { return +buffers.has(id); },
        glGenBuffers(n,ptr) { generate(buffers,n,ptr); },
        glDeleteBuffers(n,ptr) { remove(buffers,n,ptr); },
        glBindBuffer(target,id) {
            if (target !== gl.ARRAY_BUFFER) return invalid();
            bound = buffers.get(id) || null;
            if (id && !bound) invalid(gl.INVALID_OPERATION);
        },
        glBufferData:bufferData,
        glGetBufferParameteriv(target,term,ptr) {
            if (target !== gl.ARRAY_BUFFER || term !== gl.BUFFER_SIZE) return invalid();
            views();
            words[ptr>>>2] = bound ? bound.size : 0;
        },
        glGenTextures(n,ptr) { generate(textures,n,ptr); },
        glDeleteTextures(n,ptr) { remove(textures,n,ptr); },
        glBindTexture(target,id) {
            if (target !== gl.TEXTURE_2D) return invalid();
            const next = textures.get(id) || null;
            if (texture === next) return;
            flush();
            texture = next;
        },
        glTexEnvi(target,term,value) { if (value !== 0x2100) invalid(); },
        glTexParameteri(target,term,value) {
            if (!texture) return invalid(gl.INVALID_OPERATION);
            flush();
            applyTexture(texture);
            gl.texParameteri(target,term,value);
        },
        glTexImage2D(target,level,storage,w,h,border,format,type,ptr) {
            if (!texture) return invalid(gl.INVALID_OPERATION);
            flush();
            views();
            applyTexture(texture);
            gl.texImage2D(target,level,storage,w,h,border,format,type,bytes,ptr>>>0);
        },
        glColor4f(r,g,b,a) { tint[0]=r; tint[1]=g; tint[2]=b; tint[3]=a; },
        glReadPixels(x,y,w,h,format,type,ptr) {
            flush();
            views();
            gl.readPixels(x,y,w,h,format,type,bytes,ptr>>>0);
        }
    };
    return {imports,flush,dispose};
}
