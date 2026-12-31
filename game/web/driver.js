// GLES 1.1 client arrays and the fixed-function subset used by the Blood
// graphics service. The WebGL2 context is exclusive to this adapter.
// Only instanced VAOs enable these three attributes. A disabled stretch
// defaults to zero, so regular scenery, HUD quads and the ball pass through.
const GROVE_VERTEX = `
layout(location=4) in vec4 placement;
layout(location=5) in vec4 spin;
layout(location=6) in vec4 pigment;
flat out float groveFade;
vec3 turn(vec3 p) {
    return vec3(spin.x*p.x + spin.y*p.z, p.y, spin.x*p.z - spin.y*p.x);
}
vec3 place(vec3 p) {
    groveFade = spin.z > 0. ? pigment.a : 1.;
    if (spin.z <= 0.) return p;
    p.y *= spin.z;
    return placement.xyz + placement.w*turn(p);
}`;

// The two versions of a plant use complementary pixel masks. The same
// fragment can never write both representations, even with depth writes on.
const GROVE_FRAGMENT = `
flat in float groveFade;
bool groveMasked() {
    if (groveFade >= 1.) return false;
    float d = fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    return groveFade >= 0. ? d >= groveFade : d < -groveFade;
}`;

const VERTEX = `#version 300 es
precision highp float;
${GROVE_VERTEX}
layout(location=0) in vec3 position;
layout(location=1) in vec4 color;
layout(location=2) in vec3 normal;
layout(location=3) in vec2 uv;
uniform mat4 projection, modelview;
uniform mat3 normalMatrix;
uniform vec4 state;
uniform vec4 mapping, aerial, current;
out vec2 texcoord;
out vec4 primary;
out vec3 eyePoint;
out vec3 nEye;
out float reliefMask;
void main() {
    vec3 local = place(position);
    if (mapping.w < 0.) {
        // Fixed roots, yielding leaf tips. World coordinates preserve the
        // breeze when the view changes or a neighboring cell becomes active.
        float phase = dot(local.xz,vec2(.63,.39));
        float bend = sin(current.x*2.+phase)+.39*sin(current.x*5.-phase*1.57);
        local.xz += color.a*current.y*bend*vec2(.047,.024);
    }
    vec4 eye = modelview * vec4(local,1.);
    gl_Position = projection * eye;
    eyePoint = eye.xyz;
    primary = color;
    vec3 direction = normal;
    if (spin.z > 0.) {
        primary.rgb *= pigment.rgb;
        // Inverse transpose of the nonuniform height scale.
        direction = turn(vec3(normal.x,normal.y/spin.z,normal.z));
    }
    if (mapping.w < 0.) primary.a = 1.;
    nEye = state.x > 0. ? normalMatrix * direction : vec3(0.,0.,1.);
    // The host can mark fully mapped patches with a whole-tile offset.
    // Decode at vertices so derivatives never cross an atlas boundary.
    reliefMask = float(mapping.y == 0. || uv.x >= mapping.y - 32.);
    texcoord = uv - vec2(mapping.y * reliefMask,0.);
    if (mapping.z < 0.) texcoord += vec2(1.,-2.)*aerial.w;
}`;

// The depth program reuses the visible vertex layout and the very same
// root-weighted bending function, including when scenery is frozen.
const DEPTH_VERTEX = `#version 300 es
precision highp float;
${GROVE_VERTEX}
layout(location=0) in vec3 position;
layout(location=1) in vec4 color;
layout(location=3) in vec2 uv;
uniform vec4 axes[3];
uniform vec3 origin;
uniform vec2 breeze;
uniform highp int mode;
out vec2 st;
void main() {
    vec3 local = place(position);
    if (mode == 2) {
        float phase = dot(local.xz,vec2(.63,.39));
        float bend = sin(breeze.x*2.+phase)+.39*sin(breeze.x*5.-phase*1.57);
        local.xz += color.a*breeze.y*bend*vec2(.047,.024);
    }
    vec4 delta = vec4(local-origin,1.);
    gl_Position = vec4(dot(axes[0],delta),dot(axes[1],delta),dot(axes[2],delta),1.);
    st = uv;
}`;

const DEPTH_FRAGMENT = `#version 300 es
precision highp float;
${GROVE_FRAGMENT}
uniform highp sampler2D image;
uniform highp int mode;
in vec2 st;
void main() {
    // Keep the original mip footprint even if the LOD mask drops a
    // neighbouring sample. Solid casters have no alpha texture.
    vec2 dx = dFdx(st), dy = dFdy(st);
    if (groveMasked()) discard;
    if (mode != 0 && textureGrad(image,st,dx,dy).a <= .42) discard;
}`;

const FRAGMENT = `#version 300 es
precision highp float;
${GROVE_FRAGMENT}
uniform highp sampler2D image, environment, slopes, irradiance;
uniform vec4 beam, tilt, aerial, current, weather;
uniform highp sampler2DShadow sunDepth;
uniform vec4 lightRows[6], contact, sphere;
uniform vec3 nextVista; // neighboring panorama, weight, mean terrain grade
uniform highp sampler2D adjacent, adjacentSlopes;
uniform vec4 otherSurface, otherMapping;
uniform float across; // 0 off, 1 two opaque surfaces, -1 awaiting a tile
uniform vec4 remoteBias; // current eye in the retained light basis, then depth bias
uniform vec3 ambient, dir0, dir1, diffuse0, diffuse1, specular0, specular1;
uniform vec4 material; // RGB specular reflectance and shininess
uniform vec4 state;    // lighting, texture, alpha threshold (-1 off), fog density
uniform vec4 surface;  // displacement, secondary tiling, contrast, gloss
uniform vec4 mapping;  // neutral value, tile offset, transmission, clear coat
uniform vec4 probe;    // ground reflectance, panorama origin
uniform mat3 camera;
uniform vec3 fogColor;
in vec2 texcoord;
in vec4 primary;
in vec3 eyePoint;
in vec3 nEye;
in float reliefMask;
out vec4 result;

vec3 unit(vec3 v) {
    return v * inversesqrt(max(dot(v,v),1.e-16));
}

// Build a tangent-free surface gradient from perspective-correct position
// and filtered height. Roll off the slope on silhouettes and distant mips.
vec3 relief(vec3 n, float scale, float weight, mat2 uvStep, vec3 dp, vec3 dq) {
    // Beyond the existing fade the slope contributes exactly zero.
    // Avoid both slope atlas reads for distant and grazing fragments.
    float footprint = max(dot(dp,dp),dot(dq,dq));
    float fade = (1.-smoothstep(13.,72.,-eyePoint.z)) * (1.-smoothstep(.004,.08,footprint));
    if (fade <= 0.) return n;
    // Mip-filter the stored signed gradient instead of differencing two
    // adjacent screen pixels. Tiny features disappear without a 2x2 grid.
    vec2 duv = (textureGrad(slopes,texcoord,uvStep[0],uvStep[1]).rg - vec2(128./255.)) *
               (.5 * scale * float(textureSize(slopes,0).x));
    if (across > 0.) {
        vec2 second = (textureGrad(adjacentSlopes,texcoord,uvStep[0],uvStep[1]).rg - vec2(128./255.)) *
                      (.5 * otherSurface.x * float(textureSize(adjacentSlopes,0).x));
        duv = mix(duv,second,weight);
    }
    vec3 s = cross(dq,n), t = cross(n,dp);
    float det = dot(dp,s);
    vec3 slope = (dot(duv,uvStep[0])*s+dot(duv,uvStep[1])*t)*(sign(det)/max(1.e-8,abs(det)));
    return unit(n - slope * fade * inversesqrt(1. + 4.*dot(slope,slope)));
}

// Compare with one of two adjoining light windows. PCF is performed by
// the depth sampler. The closest window filters two extra subtexel taps.
float occluder(vec3 p, float slope, bool nearField, out float weight) {
    vec4 world = vec4(p,1.);
    int j = nearField ? 0 : 3;
    vec3 q = vec3(dot(lightRows[j],world),dot(lightRows[j+1],world),dot(lightRows[j+2],world));
    float edge = max(max(abs(q.x),abs(q.y)),abs(q.z));
    weight = 1.-smoothstep(.76,.985,edge);
    if (edge >= .985) return 1.;
    // Let the coverage fade move with the eye, while sampling the retained
    // depth at the exact world location where the caster was drawn.
    if (!nearField) q += remoteBias.xyz;
    float bias = nearField ? contact.w : remoteBias.w;
    float depth = .5+.5*q.z-.000047-bias*(.25+1.6*slope);
    vec3 uvw = vec3(q.xy*vec2(.25,.5)+vec2(nearField ? .25 : .75,.5),depth);
    // The depth atlas has a single linear PCF level. No implicit
    // derivatives are needed at cutouts or shadow-window boundaries.
    if (!nearField) return textureLod(sunDepth,uvw,0.);
    vec2 d = contact.x*vec2(.5,1.);
    vec3 a = vec3(d*vec2(.41,.19),0.);
    vec3 b = vec3(d*vec2(-.37,.31),0.);
    vec3 c = vec3(d*vec2(-.04,-.50),0.);
    return (textureLod(sunDepth,uvw+a,0.)+textureLod(sunDepth,uvw+b,0.)+textureLod(sunDepth,uvw+c,0.))/3.;
}

float sunVisibility(float slope) {
    vec3 offset = eyePoint * camera;
    float range = length(offset);
    float distanceFade = 1.-smoothstep(contact.z-22.,contact.z,range);
    if (distanceFade <= 0.) return 1.;
    float close = 1., distant = 1., focus = 0., edge = 0.;
    if (range < 110.) {
        close = occluder(offset,slope,true,focus);
        focus *= 1.-smoothstep(80.,110.,range);
    }
    if (focus < 1.) {
        float farLight = occluder(offset,slope,false,edge);
        distant = mix(1.,farLight,edge);
    }
    return mix(1.,mix(distant,close,focus),contact.y*distanceFade);
}

// Integrate the marble into the same sun-visibility calculation as the
// terrain. Ray/sphere distance follows the real fragments on a bank or a
// rim, with one continuous penumbra even when it overlaps a tree shadow.
float sphereCover() {
    if (sphere.w <= 0. || mapping.w == 1.) return 0.;
    vec3 ray = camera*sphere.xyz-eyePoint;
    float along = dot(ray,dir0);
    if (along <= 0. || along >= 10.) return 0.;
    vec3 perpendicular = ray-dir0*along;
    float edge = dot(perpendicular,perpendicular);
    float radius = sphere.w;
    float blur = .019+.035*along;
    float outer = radius+blur, inner = max(0.,radius-blur);
    return (1.-smoothstep(inner*inner,outer*outer,edge)) *
        (1.-smoothstep(4.,10.,along))*smoothstep(0.,.11,along);
}

// The same low-frequency field projects on scenery and moving meshes.
// Keep the field in scene coordinates, including when the view rolls.
vec2 fieldOffset(vec3 pos) {
    vec3 local = pos * camera;
    return beam.z*(local.xz + (local.y+local.z*nextVista.z)*tilt.xy);
}
vec3 lightFilter(vec3 dp, vec3 dq) {
    if (-eyePoint.z >= 116.) return beam.w < 0. ? vec3(.82,.90,.96) : vec3(1.);
    vec2 p = beam.xy + fieldOffset(eyePoint);
    vec2 dx = fieldOffset(dp), dy = fieldOffset(dq);
    vec4 light = textureGrad(irradiance,p,dx,dy);
    float depth = 1. - smoothstep(25.,116.,-eyePoint.z);
    if (beam.w < 0.) {
        vec2 q = vec2(-p.y,p.x) - tilt.zw;
        float glint = textureGrad(irradiance,q,vec2(-dx.y,dx.x),vec2(-dy.y,dy.x)).g;
        float ridge = .23*max(glint,light.g)+.77*glint*light.g;
        return vec3(.82,.90,.96)+vec3(.55,1.10,1.04)*ridge*(-beam.w)*depth;
    }
    float coverage = beam.w * depth;
    float gap = .72*light.r + .11*light.b + .17*light.a;
    float spot = smoothstep(.20,.73,gap);
    vec3 sun = vec3(1.43,1.32,1.12)+current.z*vec3(.15,.077,-.12);
    vec3 shade = vec3(.41,.51,.64)-current.z*vec3(.16,.18,.16);
    return mix(vec3(1.),mix(shade,sun,spot),coverage);
}

// Reflections follow the same pair of strips and eased mix as the sky.
vec4 vistaSample(vec2 st, float lod) {
    vec4 a = probe.w < 0. ? vec4(0.) : textureLod(environment,st+vec2(0.,probe.w),lod);
    if (nextVista.y <= 0.) return a;
    vec4 b = nextVista.x < 0. ? vec4(0.) : textureLod(environment,st+vec2(0.,nextVista.x),lod);
    if (probe.w < 0.) a.rgb = b.rgb;
    if (nextVista.x < 0.) b.rgb = a.rgb;
    return mix(a,b,nextVista.y);
}

// Reflect the mountain strip and sky already bound for the ceramic.
// A shallow film is almost flat even where salt rims stand proud.
vec3 film(vec3 base, vec3 n, vec3 v, float wet, bool brine) {
    vec3 surfaceN = n * camera;
    vec3 plane = unit(mix(surfaceN,vec3(0.,1.,.165),brine ? .955 : .66));
    vec3 ray = reflect(-v * camera,plane);
    vec3 sky = mix(fogColor,weather.rgb,smoothstep(.04,.77,ray.y));
    if (brine && (probe.w >= 0. || nextVista.x >= 0.)) {
        float az = atan(ray.x,ray.z);
        vec2 st = vec2(fract(.888+(az+.048*sin(5.*az))*.47746483),
                       clamp((.228-.105*cos(az)-ray.y)/(.357+.073*cos(az)),0.,1.));
        vec4 mountains = vistaSample(vec2(st.x,.31*st.y),1.85);
        float edge = smoothstep(0.,.062,st.y)*(1.-smoothstep(.76,1.,st.y));
        vec3 tint = mix(vec3(.23,.29,.45),vec3(.99,.97,1.),current.w);
        sky = mix(sky,mountains.rgb*tint,mountains.a*edge*.73);
        sky *= vec3(.82,.93,1.04);
    }
    float fresnel = pow(1.-clamp(dot(v*camera,plane),0.,1.),5.);
    float sun = pow(max(0.,dot(ray,dir0*camera)),154.)*current.w;
    return mix(base,sky,wet*(.21+.62*fresnel)) + specular0*(.47*sun*wet);
}

vec3 coated(vec3 base, vec3 n, vec3 v, float up, float ndv, float a, vec3 halfway) {
    vec3 ray = reflect(-v,n) * camera;
    vec3 sky = mix(fogColor,vec3(.70,.82,.98),.43) * (ambient + diffuse0);
    vec3 env = mix(probe.rgb*(ambient+.58*diffuse0),sky,smoothstep(-.4,.51,ray.y));
    if (probe.w >= 0. || nextVista.x >= 0.) {
        float angle = atan(ray.x,ray.z)*.15915494;
        vec2 st = vec2(fract(angle*2. + .183),.29*clamp(.65-ray.y*1.65,0.,1.));
        vec4 field = vistaSample(st,mix(3.1,1.3,material.r));
        float band = smoothstep(-.31,-.06,ray.y)*(1.-smoothstep(.20,.47,ray.y));
        env = mix(env,field.rgb*(ambient+diffuse0),.9*field.a*band);
    }
    float fresnel = pow(1.-ndv,4.);
    float high = max(dot(n,halfway),0.);
    float spec = (pow(high,material.w*1.45)+.18*pow(high,material.w*.19))*smoothstep(0.,.21,a);
    float rim = pow(max(dot(n,unit(dir1+v)),0.),max(1.,material.w*.65));
    // Diffuse sky fill and warm reflected ground light remain under the coat.
    base *= .93 + .22*smoothstep(-.88,.8,up);
    base += (probe.rgb*(.17-.10*up) + sky*.095)*base;
    // The enamel picks up broken reflections of the canopy above the
    // horizon. The ceramic body should still read as cream in direct sun.
    if (current.z > 0.) {
        float opening = textureLod(irradiance,ray.xz*.78+ray.y*.09,1.65).r;
        env *= mix(vec3(1.),mix(vec3(.24,.27,.12),vec3(1.14,1.04,.78),opening),
                   current.z*smoothstep(-.13,.37,ray.y));
        base *= 1.-current.z*(.14+.09*max(0.,-up));
    }
    vec3 reflected = env * (.16 + .53*fresnel) * material.r;
    return base + reflected + material.rgb*(spec*specular0 + .35*rim*specular1);
}

void main() {
    vec4 texel = vec4(1.);
    if (state.y > 0.) texel = texture(image,texcoord);
    float weight = across > 0. ? primary.a : 0.;
    bool strata = surface.y > 0. && mapping.z == 0.;
    if (across > 0.) {
        vec4 neighbor = texture(adjacent,texcoord);
        // A proud grain emerges before the low spots fill in. The two
        // endpoints are exact even at the boundary of a streamed tile.
        weight += .92*weight*(1.-weight)*(neighbor.a-texel.a);
        texel = mix(texel,neighbor,weight);
    }
    // Capture derivatives with the full quad still active. Every lookup
    // below the cutout uses these gradients or an explicit mip level.
    mat2 uvStep = mat2(dFdx(texcoord),dFdy(texcoord));
    vec3 dp = dFdx(eyePoint), dq = dFdy(eyePoint);
    // Terrain and mineral textures store height in the fourth channel.
    // Never use it to clip the ground or attenuate an object's coverage.
    float alpha = strata ? primary.a : primary.a*texel.a;
    if (across != 0.) alpha = 1.;
    if (alpha <= state.z || groveMasked()) discard;
    float reach = length(eyePoint);
    float d = reach * state.w;
    // Hold solid relief and foliage until the far slope starts to recede.
    float start = (mapping.y > 0. || mapping.z > 0.) ? mix(aerial.x,aerial.y,.39) : aerial.x;
    float cover = d > start ? 1. - smoothstep(start,aerial.y,d) : 1.;
    if (cover <= 0.) discard;
    if (mapping.w < 0.) texel.rgb /= max(texel.a,.04);
    vec4 pixel = vec4(primary.rgb*texel.rgb,alpha);
    if (state.x > 0.) {
        vec3 n = unit(nEye);
        vec3 v = unit(-eyePoint);
        float mask = mix(.19,1.,reliefMask);
        vec3 albedo = texel.rgb;
        float cavity = 0., abrasion = 0.;
        if (surface.y > 0.) {
            // Rotate the fine octave, preserving an integral number of
            // repeats across the 192-tile rebase. Use the same two
            // filtered samples for pigment, pore height and wear.
            const mat2 rotation = mat2(.875,.375,-.375,.875);
            vec2 fineUV = strata ? rotation*texcoord : texcoord;
            mat2 fineStep = strata ? rotation*uvStep : uvStep;
            vec2 small = fineUV*surface.y + vec2(.361,.713);
            if (mapping.z < 0.) small += vec2(-5.,7.)*aerial.w;
            vec4 grain = textureGrad(image,small,fineStep[0]*surface.y,fineStep[1]*surface.y);
            float w = 1.-smoothstep(6.,48.,-eyePoint.z);
            vec3 detail = (grain.rgb-mapping.x)*surface.z;
            if (across > 0.) {
                // Both materials retain their own grain frequency. Blending
                // the UV scale instead would squeeze fibres at every join.
                vec2 secondary = fineUV*otherSurface.y + vec2(.361,.713);
                vec4 neighbor = textureGrad(adjacent,secondary,fineStep[0]*otherSurface.y,fineStep[1]*otherSurface.y);
                vec3 other = (neighbor.rgb-otherMapping.x)*otherSurface.z;
                detail = mix(detail,other,weight);
                grain.a = mix(grain.a,neighbor.a,weight);
            }
            if (strata) {
                float height = texel.a + .22*w*(grain.a-.5);
                float slope = 1.-smoothstep(.48,.97,dot(n,camera[1]));
                cavity = (1.-smoothstep(.19,.52,height))*mask*w;
                abrasion = smoothstep(.47,.78,height+.12*slope)*mask*w;
                // Loose grains collect in hollows. Sloping shoulders
                // expose a lighter, more finely broken mineral layer.
                float deposit = smoothstep(.32,.68,.82-height+.43*grain.a-.21*slope);
                albedo += detail*w*(.78+.61*deposit);
                albedo += vec3(.039,.042,.049)*abrasion*(.52+slope);
                albedo *= 1.-.093*cavity;
            } else {
                albedo += detail*w;
            }
            if (mapping.z < 0.) {
                // Crest coverage breaks up shore foam as the ripples cross.
                float aeration = smoothstep(.47,.81,primary.r);
                float fleck = smoothstep(.82,.99,.47*grain.r+.53*texel.r);
                albedo += (fleck-.31)*(.15+.65*aeration)*surface.z*w;
            }
            // Undo only the tile's DC dimming on objects in a mixed draw.
            if (mapping.y > 0.) albedo = mix(vec3(1.),albedo*1.113,mask);
        }
        if (surface.x > 0.) {
            n = relief(n,surface.x*mask,weight,uvStep,dp,dq);
        }
        float up = dot(n,camera[1]);
        float ndv = clamp(dot(n,v),0.,1.);
        float a = max(dot(n,dir0),0.);
        float b = max(dot(n,dir1),0.);
        float hemi = .85+.21*up;
        vec3 fill = ambient*hemi+diffuse1*b;
        fill *= 1.-.35*cavity;
        vec3 key = diffuse0*a;
        if (mapping.z > 0.) {
            float back = max(dot(-n,dir0),0.);
            key += mapping.z*back*diffuse0*vec3(1.15,1.,.62);
        }
        vec3 direct = vec3(1.);
        if (beam.w != 0.) direct = lightFilter(dp,dq);
        if (contact.y > 0.) {
            // Use the geometric normal for receiver bias. Detailed relief
            // still shades the material without moving the shadow edge.
            float visibility = sunVisibility(1.-abs(dot(unit(nEye),dir0)));
            float ball = sphereCover();
            visibility = min(visibility,1.-contact.y*ball);
            fill *= 1.-ball*(.19+.23*contact.y);
            direct *= visibility;
            fill *= mix(vec3(.85,.89,.98),vec3(1.),visibility);
        }
        if (current.z > 0.) {
            // Skylight stays cool in the shade. Sapwood and leaf tissue
            // shift toward red gold and citron in transmitted sunlight.
            fill *= mix(vec3(1.),vec3(.97,.92,.84),current.z);
            if (mapping.z > 0.) {
                float green = smoothstep(.01,.18,primary.g*albedo.g-primary.r*albedo.r);
                vec3 tint = mix(vec3(1.11,.90,.77),vec3(1.19,1.18,.79),green);
                albedo *= mix(vec3(1.),tint,current.z);
                key += current.z*green*vec3(.10,.12,.02);
            }
        }
        // In blue water the red pigment on the closest fans catches
        // narrow shafts. Only near, translucent foliage gets this fill.
        if (beam.w < 0. && mapping.z > 0.) {
            float scatter = current.w*(1.-smoothstep(8.,42.,-eyePoint.z));
            fill += scatter*vec3(.24,.23,.17)*(.64+.36*direct.g);
        }
        pixel.rgb = primary.rgb*max(albedo,vec3(.05))*(fill+1.10*direct*key);
        vec3 halfVector = unit(v+dir0);
        float luster = across > 0. ? mix(surface.w,otherSurface.w,weight) : surface.w;
        if (luster > 0.) {
            // Polished grain carries narrow highlights. Rough banks and
            // unresolved relief return a softer, broader lobe.
            float roughness = strata ? clamp(.94-1.42*luster+.29*cavity-.11*abrasion
                +.16*smoothstep(8.,40.,reach)+.13*(1.-clamp(up,0.,1.)),.24,.99) : .70;
            float gloss = pow(clamp(dot(n,halfVector),0.,1.),mix(58.,13.,roughness*roughness));
            float fresnel = pow(1.-ndv,4.);
            if (strata) {
                luster *= (1.-.72*cavity)*(1.26-.54*roughness);
                // Low blue ice reflects the sky. Snow trapped in the higher
                // parts of the same height map diffuses the existing glint.
                if (mapping.w == .5 || (across > 0. && otherMapping.w == .5)) {
                    float frost = smoothstep(.44,.62,texel.a);
                    float ice = (mapping.w == .5 ? 1.-weight : 0.) +
                                (otherMapping.w == .5 ? weight : 0.);
                    float polish = ice*(1.-frost)*smoothstep(.61,.96,up);
                    vec3 sky = mix(fogColor,weather.rgb,clamp(2.*up*ndv,0.,1.));
                    pixel.rgb = mix(pixel.rgb,sky,polish*(.085+.54*fresnel));
                    luster *= 1.+.33*polish-.66*ice*frost;
                }
            }
            pixel.rgb += mask*luster*(direct*specular0*gloss*a + .37*fresnel*fogColor);
        }
        if (mapping.z < 0.) {
            float rim = .13+.50*pow(1.-ndv,4.);
            vec3 skylight = mix(fogColor,vec3(.62,.85,.98),.47)*(ambient+diffuse0);
            pixel.rgb = mix(pixel.rgb,skylight,rim*(1.-smoothstep(.42,.85,primary.r)));
        }
        float salt = (mapping.w > 1.5 ? 1.-weight : 0.) + (otherMapping.w > 1.5 ? weight : 0.);
        if (weather.a > 0. && strata && mapping.y == 0.) {
            float bowl = textureGrad(irradiance,texcoord*.5,uvStep[0]*.5,uvStep[1]*.5).b;
            float wet = weather.a*(1.-salt)*smoothstep(.29,.69,bowl+.17*cavity-.08*abrasion)
                       *smoothstep(.54,.955,up);
            // Existing pore heights break the rain film around raised grain.
            wet *= clamp(1.25-.62*texel.a+.35*cavity,.46,1.);
            if (wet>.003) pixel.rgb = film(pixel.rgb*(1.-.29*wet),n,v,wet,false);
        }
        if (salt > 0.) {
            float brine = salt*smoothstep(.032,.26,texel.b-texel.r);
            if (brine>.003) pixel.rgb = film(pixel.rgb,n,v,brine,true);
        } else if (mapping.w == 1.) {
            vec3 coat = coated(pixel.rgb,n,v,up,ndv,a,halfVector);
            pixel.rgb += (coat-pixel.rgb) * mix(vec3(1.),direct,.65);
        } else if (material.r > 0.) {
            pixel.rgb += specular0*material.rgb*pow(max(dot(n,halfVector),0.),max(1.,material.w))*a;
        }
        // Keep dapple on the receiving surface. Sampling canopy gaps partway
        // down a moving sightline swept bands of amber through the rider's view.
        if (current.z > 0. && beam.w > 0.) {
            float towardSun = max(0.,dot(eyePoint,dir0))/max(1.,reach);
            float warmth = current.z*smoothstep(14.,65.,reach)*(.067+.103*towardSun*towardSun);
            pixel.rgb = mix(pixel.rgb,vec3(1.,.76,.39),warmth);
        }
    }
    result = vec4(mix(fogColor,pixel.rgb,exp(-d*d*aerial.z)),pixel.a*cover);
}`;

function link(gl,vert=VERTEX,frag=FRAGMENT) {
    const program = gl.createProgram();
    try {
        for (const [type, source] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) {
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

// A single filtered pass reconstructs the ride at display size. Sharpen
// low-contrast detail within the neighbourhood range, soften only across
// high-contrast stair steps along the local edge, never across the HUD.
const RESOLVE_VERTEX = `#version 300 es
precision highp float;
out vec2 uv;
void main(){
    uv = vec2(float((gl_VertexID << 1) & 2),float(gl_VertexID & 2));
    gl_Position = vec4(uv*2.-1.,0.,1.);
}`;
const RESOLVE_FRAGMENT = `#version 300 es
precision highp float;
uniform highp sampler2D scene;
in vec2 uv;
out vec4 result;
void main(){
    vec2 px = 1./vec2(textureSize(scene,0));
    vec3 c = texture(scene,uv).rgb;
    vec3 l = texture(scene,uv-vec2(px.x,0.)).rgb;
    vec3 r = texture(scene,uv+vec2(px.x,0.)).rgb;
    vec3 t = texture(scene,uv+vec2(0.,px.y)).rgb;
    vec3 b = texture(scene,uv-vec2(0.,px.y)).rgb;
    vec3 lo = min(c,min(min(l,r),min(t,b)));
    vec3 hi = max(c,max(max(l,r),max(t,b)));
    const vec3 lum = vec3(.25,.625,.125);
    float edge = smoothstep(.10,.42,dot(hi-lo,lum));
    vec3 detail = clamp(c+.16*(4.*c-l-r-t-b),lo,hi);
    vec2 along = vec2(dot(t-b,lum),dot(l-r,lum));
    along *= .56*px/max(.06,max(abs(along.x),abs(along.y)));
    vec3 line = texture(scene,uv+along).rgb+texture(scene,uv-along).rgb;
    result = vec4(mix(detail,.50*c+.25*line,edge),1.);
}`;

const MODELVIEW = 0x1700, PROJECTION = 0x1701;
const LIGHTING = 0x0b50, LIGHT0 = 0x4000, LIGHT1 = 0x4001, POSITION = 0x1203;
const DIFFUSE = 0x1201, SPECULAR = 0x1202, SHININESS = 0x1601, AMBIENT = 0x0b53;
const FOG = 0x0b60, DENSITY = 0x0b62, FOG_COLOR = 0x0b66, FOG_MODE = 0x0b65;
const ALPHA_TEST = 0x0bc0, NORMALIZE = 0x0ba1, COLOR_MATERIAL = 0x0b57;
const ARRAY_MASK = {0x8074: 1, 0x8076: 2, 0x8075: 4, 0x8078: 8};
const IDENTITY = new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
const MAX_QUADS = 1024;

export function createGraphics(gl, getMemory, takeBitmap) {
    const program = link(gl);
    gl.useProgram(program);
    const u = {};
    for (const key of ['projection','modelview','normalMatrix','ambient','dir0','dir1',
        'diffuse0','diffuse1','specular0','specular1','material','state','fogColor','image',
        'surface','mapping','probe','camera','environment','slopes','irradiance','beam','tilt','aerial','current','weather','sunDepth','contact','sphere','nextVista','remoteBias','lightRows[0]',
        'adjacent','adjacentSlopes','otherSurface','otherMapping','across'])
        u[key] = gl.getUniformLocation(program, key);
    gl.uniform1i(u.image, 0);
    gl.uniform1i(u.environment, 1);
    gl.uniform1i(u.slopes, 2);
    gl.uniform1i(u.irradiance, 3);
    gl.uniform1i(u.sunDepth, 4);
    gl.uniform1i(u.adjacent, 5);
    gl.uniform1i(u.adjacentSlopes, 6);
    const anisotropy = gl.getExtension('EXT_texture_filter_anisotropic');
    const samples = anisotropy ? Math.min(4,gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 1;
    const frame = new Float32Array(9);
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
    let rgbOnly = false;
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
            if (id === LIGHT0) {
                for (let j=0; j<3; j++) for (let k=0; k<3; k++) frame[3*j+k] = mv[4*j+k];
                gl.uniformMatrix3fv(u.camera,false,frame);
            }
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
            case gl.BLEND:
                if (rgbOnly) gl.colorMask(true,true,true,on);
                if (on) gl.enable(cap); else gl.disable(cap);
                return;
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
    const boundUnits = new Array(7).fill(null);
    function bindAux(unit,texture) {
        if (boundUnits[unit] === texture) return;
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D,texture);
        boundUnits[unit] = texture;
        gl.activeTexture(gl.TEXTURE0);
    }
    for (let i=1;i<=6;i++) if (i!==4) bindAux(i,white);
    const textures = new Map(), buffers = new Map();
    const responses = new WeakMap(), neutral = {data:new Float32Array(8), map:white};
    let response = neutral;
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
        const image = textured && texture ? texture : white;
        applyTexture(image);
        const descriptor = responses.get(image) || neutral;
        if (descriptor !== response) {
            gl.uniform4fv(u.surface,descriptor.data,0,4);
            gl.uniform4fv(u.mapping,descriptor.data,4,4);
            bindAux(2,descriptor.map);
            response = descriptor;
        }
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
        if (buffer.instances) return releaseGroveCell(buffer.instances);
        if (buffer.vao) gl.deleteVertexArray(buffer.vao);
        if (buffer.depthVao) gl.deleteVertexArray(buffer.depthVao);
        if (buffer.sheetVao) gl.deleteVertexArray(buffer.sheetVao);
        gl.deleteBuffer(buffer.handle);
    }
    function dropTexture(item) {
        const map = responses.get(item)?.map;
        for (let i=1; i<=6; i++)
            if (boundUnits[i] === item || (map && boundUnits[i] === map)) bindAux(i,white);
        if (map && map !== white) gl.deleteTexture(map);
        responses.delete(item);
        gl.deleteTexture(item);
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
                dropTexture(item);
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

    // Each Blood prototype has three matched cuts and a shared silhouette. A trail cell owns only
    // immutable transforms. Sharing the same virtual handle space as other
    // batches makes slot retirement and cached shadow invalidation identical.
    const groves = new Map(), unusedGroves = new Set(), drawList = [];
    const skyline = new Map();
    const ranges = new Float32Array([22,32,72,94,205,250]);
    let groveTexture = null;
    // Side planes of the current view, with radial and vertical support
    // coefficients for each tree's bounding cylinder.
    const treePlanes=new Float32Array(20);
    function treeFrustum() {
        for(let i=0;i<4;i++) {
            const axis=i>>1, slope=(i&1 ? -1 : 1)*proj[axis*5];
            const x=slope*mv[axis]-mv[2], y=slope*mv[4+axis]-mv[6], z=slope*mv[8+axis]-mv[10];
            const k=i*5;
            treePlanes[k]=x; treePlanes[k+1]=y; treePlanes[k+2]=z;
            treePlanes[k+3]=Math.sqrt(x*x+z*z);
            treePlanes[k+4]=Math.abs(y);
        }
    }
    function outsideView(x,y,z,r,h) {
        for(let i=0;i<20;i+=5) {
            if (x*treePlanes[i]+y*treePlanes[i+1]+z*treePlanes[i+2]+
                r*treePlanes[i+3]+h*treePlanes[i+4]<-.02) return true;
        }
        return false;
    }
    function dropGrove(set) {
        for (const shape of set.levels) if (shape) {
            if (shape.shared !== undefined) {
                if (--shape.owners) continue;
                skyline.delete(shape.shared);
            }
            for (const group of shape.lanes) if (group) {
                gl.deleteVertexArray(group.vao);
                gl.deleteBuffer(group.stream);
            }
            if (shape.indices) gl.deleteBuffer(shape.indices);
            gl.deleteBuffer(shape.vertices);
        }
        groves.delete(set.key);
        unusedGroves.delete(set);
    }
    function trimGroves() {
        // Keep recently released prototypes for reversals. In-flight sets
        // are referenced by the pending cell until its replacement completes.
        while (unusedGroves.size > 24) dropGrove(unusedGroves.values().next().value);
    }
    function groveHas(key) {
        const set = groves.get(key);
        if (set?.loaded !== 4) return 0;
        // Blood checks the whole cell before claiming its references. Keep
        // earlier hits warm while later templates in the same cell upload.
        if (!set.refs) {
            unusedGroves.delete(set);
            unusedGroves.add(set);
        }
        return 1;
    }
    function groveTemplate(key,solid,ptr,n) {
        views();
        n = Number(n);
        const first = ptr>>>2;
        if ((ptr&3) || first+n > words.length) return 0;
        return uploadGrove(key,solid,words.subarray(first,first+n));
    }
    // One static mesh, independent instance streams for colour and each
    // shadow tile. A far tile can stay untouched while the camera moves.
    // Blood emits triangles with eight packed words per vertex. Reuse an
    // index only when all eight words match (including normals, UVs and
    // paint). The resulting VBO/IBO pair is shared by every draw lane.
    function indexGrove(data) {
        const count=data.length/8;
        if (count>65535 || count<24) return null;
        let size=64;
        while(size<2*count) size*=2;
        const table=new Uint16Array(size), indices=new Uint16Array(count);
        const packed=new Uint32Array(data.length);
        let unique=0;
        for(let i=0,k=0;i<count;i++,k+=8) {
            let code=Math.imul(data[k]^data[k+4],0x7feb352d)^Math.imul(data[k+1]^data[k+5],0x846ca68b)
                ^Math.imul(data[k+2]^data[k+6],0x9e3779b9)^data[k+3]^data[k+7];
            let slot=(code^(code>>>16))&(size-1);
            while(table[slot]) {
                const start=(table[slot]-1)*8;
                let j=0;
                while (j<8 && packed[start+j]===data[k+j]) j++;
                if(j===8) break;
                slot=(slot+1)&(size-1);
            }
            if (!table[slot]) {
                for(let j=0;j<8;j++) packed[8*unique+j]=data[k+j];
                table[slot]=++unique;
            }
            indices[i]=table[slot]-1;
        }
        if (unique*8>count*7) return null;
        const buffer=gl.createBuffer();
        if (!buffer) return null;
        gl.bindVertexArray(null);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buffer);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,null);
        return {buffer,data:packed.subarray(0,unique*8)};
    }
    // Fit each triangle span before indexing. A crown can be several metres
    // above the lens even while its trunk crosses the centre of the frame.
    function groveSpan(coords,first,end) {
        let lx=Infinity, ly=Infinity, lz=Infinity, hx=-Infinity, hy=-Infinity, hz=-Infinity;
        for (let k=first*8;k<end*8;k+=8) {
            const x=coords[k], y=coords[k+1], z=coords[k+2];
            lx=Math.min(lx,x); hx=Math.max(hx,x);
            ly=Math.min(ly,y); hy=Math.max(hy,y);
            lz=Math.min(lz,z); hz=Math.max(hz,z);
        }
        return {x:(lx+hx)*.5,y:(ly+hy)*.5,z:(lz+hz)*.5,
                rx:(hx-lx)*.5,ry:(hy-ly)*.5,rz:(hz-lz)*.5};
    }
    function groveLane(shape) {
        const stream = gl.createBuffer(), vao = gl.createVertexArray();
        if (!stream || !vao) {
            gl.deleteBuffer(stream);
            gl.deleteVertexArray(vao);
            return null;
        }
        gl.bindVertexArray(vao);
        if (shape.indices) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,shape.indices);
        gl.bindBuffer(gl.ARRAY_BUFFER,shape.vertices);
        gl.vertexAttribPointer(0,3,gl.FLOAT,false,32,0);
        gl.vertexAttribPointer(1,4,gl.UNSIGNED_BYTE,true,32,20);
        gl.vertexAttribPointer(2,3,gl.SHORT,true,32,12);
        gl.vertexAttribPointer(3,2,gl.FLOAT,false,32,24);
        gl.bindBuffer(gl.ARRAY_BUFFER,stream);
        for (let i=0;i<7;i++) {
            gl.enableVertexAttribArray(i);
            if (i<4) continue;
            gl.vertexAttribPointer(i,4,gl.FLOAT,false,48,(i-4)*16);
            gl.vertexAttribDivisor(i,1);
        }
        gl.bindVertexArray(null);
        return {solid:shape.solid,order:shape.order,count:shape.count,indexed:!!shape.indices,stream,vao,used:0,capacity:0,
            data:new Float32Array(12*8),dirtyEnd:0,visibleSpans:0};
    }
    // Both worker transfer buffers and main-instance spans share this path.
    // No view into either backing store survives the synchronous upload.
    function uploadGrove(key,solid,data) {
        if (disposed || !Number.isInteger(key) || key<0 || !(data instanceof Uint32Array) ||
            data.length<24 || data.length%24 || !Number.isInteger(solid) ||
            solid<0 || solid%3 || solid>data.length/8) return 0;
        const base = Math.floor(key/4), lod = key%4;
        let set = groves.get(base);
        if (set?.levels[lod]) return 1;
        // Up to four draws for a whole distant habitat. Shapes can be
        // released independently of the prototypes sharing their buffers.
        const cluster = ((base-1)>>5)*4+((base-1)&3);
        let shape=lod===3 ? skyline.get(cluster) : null;
        if (shape) shape.owners++;
        else {
            const vertices = gl.createBuffer();
            if (!vertices) return 0;
            const indexed=indexGrove(data);
            gl.bindBuffer(gl.ARRAY_BUFFER,vertices);
            gl.bufferData(gl.ARRAY_BUFFER,indexed ? indexed.data : data,gl.STATIC_DRAW);
            shape = {solid,order:lod===3 ? cluster : (lod+1)*1024+base,vertices,indices:indexed?.buffer,count:data.length/8,lanes:[null,null,null]};
            if (solid && solid<shape.count) {
                const xyz = new Float32Array(data.buffer,data.byteOffset,data.length);
                shape.stems = groveSpan(xyz,0,solid);
                shape.sprays = groveSpan(xyz,solid,shape.count);
            }
            shape.lanes[0] = groveLane(shape);
            if (!shape.lanes[0]) {
                if (shape.indices) gl.deleteBuffer(shape.indices);
                gl.deleteBuffer(vertices);
                return 0;
            }
            if (lod===3) {
                shape.owners=1;
                shape.shared=cluster;
                skyline.set(cluster,shape);
            }
        }
        if (!set) {
            set = {key:base, levels:[null,null,null,null], refs:0, loaded:0, lo:0, hi:0, radius2:0};
            groves.set(base,set);
            unusedGroves.add(set);
            trimGroves();
        }
        // Fit one vertical cylinder to all LODs so a changing crown cannot
        // enter or leave the frustum while the two representations blend.
        const coords = new Float32Array(data.buffer,data.byteOffset,data.length);
        for (let i=0;i<coords.length;i+=8) {
            const x=coords[i], y=coords[i+1], z=coords[i+2];
            set.lo = Math.min(set.lo,y);
            set.hi = Math.max(set.hi,y);
            set.radius2 = Math.max(set.radius2,x*x+z*z);
        }
        set.levels[lod] = shape;
        set.loaded++;
        return 1;
    }
    function groveCell(ptr,n) {
        views();
        const first = ptr>>>2;
        n = Number(n);
        if ((ptr&3) || n<12 || n%12 || first+n > floats.length) return 0;
        const instances = floats.slice(first,first+n);
        for (let i=0;i<n;i+=12) {
            if (!(instances[i+3]>0 && instances[i+6]>0 && groveHas(instances[i+7]))) return 0;
        }
        for (let i=7;i<n;i+=12) {
            const set = groves.get(instances[i]);
            if (set.refs++ === 0) unusedGroves.delete(set);
        }
        const id = nextName++;
        // Cache conservative, transformed plant bounds once per cell.
        const plantBounds=new Float32Array(n/3), models=[];
        for (let i=0,k=0;i<n;i+=12,k+=4) {
            const set=groves.get(instances[i+7]);
            const scale=instances[i+3], sy=scale*instances[i+6];
            const r=scale*Math.sqrt(set.radius2)+.25;
            const h=.5*sy*(set.hi-set.lo)+.25;
            plantBounds[k]=r;
            plantBounds[k+1]=h;
            plantBounds[k+2]=.5*sy*(set.hi+set.lo);
            plantBounds[k+3]=h+r;
            models.push(set.levels);
        }
        buffers.set(id,{instances,models,plantBounds,size:instances.byteLength});
        trimGroves();
        return id;
    }
    function releaseGroveCell(instances) {
        for (let i=7;i<instances.length;i+=12) {
            const set = groves.get(instances[i]);
            if (--set.refs === 0) unusedGroves.add(set);
        }
        trimGroves();
    }
    // Position relative to the camera for the current colour instance.
    // Test the oriented box against the same four planes as the broad
    // cylinder, with the same horizontal and vertical wind margins.
    let plantX=0, plantY=0, plantZ=0;
    function spanInView(box,c,s,h) {
        const x=plantX+c*box.x+s*box.z, y=plantY+h*box.y, z=plantZ+c*box.z-s*box.x;
        for (let k=0;k<20;k+=5) {
            const nx=treePlanes[k], ny=treePlanes[k+1], nz=treePlanes[k+2];
            const reach=Math.abs(nx*c-nz*s)*box.rx+Math.abs(nx*s+nz*c)*box.rz+
                treePlanes[k+4]*h*box.ry+.25*(treePlanes[k+3]+treePlanes[k+4]);
            if (x*nx+y*ny+z*nz+reach<-.02) return false;
        }
        return true;
    }
    function queuePlant(shape,src,i,fade,lane=0) {
        let group = shape.lanes[lane];
        if (!group) {
            group = shape.lanes[lane] = groveLane(shape);
            // Each depth tile is flushed separately. Under allocation
            // pressure the colour stream can safely serve that pass too.
            if (!group) group = shape.lanes[0];
        }
        // Keep one upload and the authored instance order. Skip a whole
        // draw only when no instance in this batch needs that span. The
        // sun lanes always keep both spans, including off-camera casters.
        if (!lane && shape.stems) {
            if (group.visibleSpans!==3) {
                const scale=src[i+3], c=src[i+4]*scale, s=src[i+5]*scale, h=src[i+6]*scale;
                let mask=spanInView(shape.stems,c,s,h) ? 1 : 0;
                if (spanInView(shape.sprays,c,s,h)) mask|=2;
                if (!mask) return;
                group.visibleSpans|=mask;
            }
        } else group.visibleSpans=3;
        if (!group.used) drawList.push(group);
        const at = group.used;
        if (at === group.data.length) {
            const larger = new Float32Array(2*at);
            larger.set(group.data);
            group.data = larger;
        }
        // Compare by output slot, so a reordered or newly visible plant
        // replaces the correct transform. Hidden suffixes remain resident.
        const data = group.data;
        for (let j=0;j<11;j++) {
            if (data[at+j] === src[i+j]) continue;
            data[at+j] = src[i+j];
            group.dirtyEnd = at+j+1;
        }
        fade = Math.fround(fade);
        if (data[at+11] !== fade) {
            data[at+11] = fade;
            group.dirtyEnd = at+12;
        }
        group.used = at+12;
    }
    // The projected size of the whole cylinder drives the cut. For a
    // typical tree in a 720p ride, use the authored distances unchanged.
    // The bounds include every LOD, so switching cannot affect culling.
    // Blood supplies conservative slope intervals through opaque terrain.
    // Test the whole wind-padded cylinder in every touched column. Keep
    // partial, off-axis and near-plane intersections, and all shadow draws.
    let ridge=0;
    function behindRidge(x,y,z,r,h) {
        const near=z-r-.5, far=z+r+.5;
        if (near<8) return false;
        const l=x-r-.5, u=x+r+.5;
        const left=Math.floor((l/(l<0 ? near : far)+.75)*16);
        const right=Math.floor((u/(u>0 ? near : far)+.75)*16);
        if (left<0 || right>=24) return false;
        const foot=y-h-.5, tip=y+h+.5;
        const bottom=foot/(foot<0 ? near : far), top=tip/(tip>0 ? near : far);
        for(let j=ridge+4*left;j<=ridge+4*right;j+=4){
            if (!(floats[j]>0 && near>floats[j] && bottom>floats[j+1] && top<floats[j+2])) return false;
        }
        return true;
    }
    let projectionScale=1, sceneHeight=gl.drawingBufferHeight;
    function crossFade(shape,lower,src,i,at,lo,hi,lane) {
        const t=(at-lo)/(hi-lo);
        const w=1-t*t*(3-2*t);
        if (w>0) queuePlant(shape,src,i,w,lane);
        if (lower && w<1) queuePlant(lower,src,i,w>0 ? -w : 1,lane);
    }
    function drawGrove(mesh,depth,tile,first) {
        const inst = mesh.instances;
        if (depth) groveTexture = currentTexture;
        const eye=depth ? first+28 : first;
        const lane=depth ? tile+1 : 0;
        const p=first+tile*12;
        for (let i=0,k=0;i<inst.length;i+=12,k+=4) {
            const dx=inst[i]-floats[eye], dy=inst[i+1]-floats[eye+1], dz=inst[i+2]-floats[eye+2];
            const d2=dx*dx+dy*dy+dz*dz;
            if (d2 >= ranges[5]*ranges[5]) continue;
            const bounds=mesh.plantBounds;
            const r=bounds[k], h=bounds[k+1], cy=dy+bounds[k+2];
            const levels=mesh.models[k>>2];
            const d=Math.sqrt(d2);
            if (depth) {
                // A vertical cylinder is substantially tighter than a sphere
                // for bamboo and tall redwoods. Keep off-camera casters.
                let outside=false;
                for(let j=p;j<p+12;j+=4) {
                    const x=floats[j], y=floats[j+1], z=floats[j+2];
                    const extent=r*Math.sqrt(x*x+z*z)+h*Math.abs(y);
                    if (Math.abs(dx*x+cy*y+dz*z+floats[j+3])>1.01+extent) {
                        outside=true; break;
                    }
                }
                if (outside) continue;
                // The remote tile covers 442 m. Fine branches are smaller
                // than a shadow texel at that scale. Keep contact detail in
                // the near tile and the existing coverage fade in the atlas.
                if (d>ranges[4]) crossFade(levels[3],null,inst,i,d,ranges[4],ranges[5],lane);
                else if (tile) {
                    if (d<72) queuePlant(levels[0],inst,i,1,lane);
                    else if (d<92) crossFade(levels[0],levels[3],inst,i,d,72,92,lane);
                    else queuePlant(levels[3],inst,i,1,lane);
                } else if (d<24 && inst[i+11]>0) {
                    if (d<16) queuePlant(levels[2],inst,i,1,lane);
                    else crossFade(levels[2],levels[1],inst,i,d,16,24,lane);
                } else if (d<36) queuePlant(levels[1],inst,i,1,lane);
                else if (d<48) crossFade(levels[1],levels[0],inst,i,d,36,48,lane);
                else queuePlant(levels[0],inst,i,1,lane);
                continue;
            }
            if (outsideView(dx,cy,dz,r,h)) continue;
            if (ridge && behindRidge(dx,cy,dz,r,h)) continue;
            plantX=dx; plantY=dy; plantZ=dz;
            const footprint = projectionScale*bounds[k+3];
            const viewDistance = d/Math.sqrt(Math.min(1.15,Math.max(.43,footprint)));
            if (d>ranges[4]) crossFade(levels[3],null,inst,i,d,ranges[4],ranges[5],0);
            else if (viewDistance>=154) queuePlant(levels[3],inst,i,1);
            else if (viewDistance>126) crossFade(levels[0],levels[3],inst,i,viewDistance,126,154,0);
            else if (viewDistance>=ranges[3]) queuePlant(levels[0],inst,i,1);
            else if (viewDistance>ranges[2]) crossFade(levels[1],levels[0],inst,i,viewDistance,ranges[2],ranges[3],0);
            else if (viewDistance>=ranges[1] || !inst[i+11]) queuePlant(levels[1],inst,i,1);
            else if (viewDistance>ranges[0]) crossFade(levels[2],levels[1],inst,i,viewDistance,ranges[0],ranges[1],0);
            else queuePlant(levels[2],inst,i,1);
        }
    }
    // Draw the low-detail silhouettes behind the nearer crowns. A new
    // cell crossing a frustum edge must not reorder partially faded groups.
    function groveOrder(a,b) { return a.order-b.order; }
    function drawGroup(group,first,count) {
        if (group.indexed) gl.drawElementsInstanced(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,first*2,group.used/12);
        else gl.drawArraysInstanced(gl.TRIANGLES,first,count,group.used/12);
    }
    function uploadGroup(group) {
        if (group.capacity < group.used || group.dirtyEnd) {
            // Retain unchanged GPU storage. For a changed batch let the
            // driver retire its old store asynchronously: overwriting
            // in-flight instance bytes can stall WebGL on tiled GPUs.
            gl.bindBuffer(gl.ARRAY_BUFFER,group.stream);
            gl.bufferData(gl.ARRAY_BUFFER,group.data,gl.STREAM_DRAW,0,group.used);
            group.capacity=group.used;
        }
        group.dirtyEnd=0;
    }
    // Blood supplies two disjoint triangle spans. Front-load solid trunks
    // and stems in the near cuts. Filtered sprays still composite against
    // full colour. Neither the geometry nor the transform upload is doubled.
    function solidCanopy() {
        drawList.sort(groveOrder);
        for (let i=drawList.length-1;i>=0;i--) {
            const group=drawList[i];
            if (!group.solid || !(group.visibleSpans&1)) continue;
            gl.bindVertexArray(group.vao);
            uploadGroup(group);
            drawGroup(group,0,group.solid);
        }
        gl.bindVertexArray(null);
    }
    function emitGroves() {
        for (let i=0;i<drawList.length;i++) {
            const group=drawList[i];
            const first=group.solid;
            if (first<group.count && (group.visibleSpans&2)) {
                gl.bindVertexArray(group.vao);
                if (!first || !(group.visibleSpans&1)) uploadGroup(group);
                drawGroup(group,first,group.count-first);
            }
            group.visibleSpans=0;
            group.used=0;
        }
        drawList.length=0;
        gl.bindVertexArray(null);
    }
    function flushGroveDepth() {
        if (!drawList.length) return;
        // Use the same Blood-certified opaque spans as the colour pass.
        // Stems write depth before sprays, without sampling leaf opacity.
        // The shader still applies complementary LOD masks to both spans.
        gl.uniform1i(depthUniforms.mode,0);
        solidCanopy();
        applyTexture(groveTexture);
        gl.uniform1i(depthUniforms.mode,1);
        emitGroves();
    }
    // Blood has already culled and grouped these opaque or cutout batches.
    // Bind one material and one set of uniforms for every buffer in the run.
    function drawSheet(ptr,n) {
        flush();
        views();
        const first=ptr>>>2;
        n=Number(n);
        if ((ptr&3) || n>128 || first+n>words.length) return invalid(gl.INVALID_VALUE);
        prepare();
        for (let i=first;i<first+n;i++) {
            const mesh=buffers.get(words[i]);
            if (!mesh?.handle || mesh.size%96) continue;
            if (mesh.sheetVao) gl.bindVertexArray(mesh.sheetVao);
            else {
                mesh.sheetVao=gl.createVertexArray();
                gl.bindVertexArray(mesh.sheetVao);
                gl.bindBuffer(gl.ARRAY_BUFFER,mesh.handle);
                gl.vertexAttribPointer(0,3,gl.FLOAT,false,32,0);
                gl.vertexAttribPointer(1,4,gl.UNSIGNED_BYTE,true,32,20);
                gl.vertexAttribPointer(2,3,gl.SHORT,true,32,12);
                gl.vertexAttribPointer(3,2,gl.FLOAT,false,32,24);
                for (let j=0;j<4;j++) gl.enableVertexAttribArray(j);
            }
            gl.drawArrays(gl.TRIANGLES,0,mesh.size>>>5);
        }
        gl.bindVertexArray(null);
    }
    function groveView(ptr,n) {
        flush();
        views();
        const first=ptr>>>2;
        n = Number(n);
        if ((ptr&3) || n<9 || first+n>floats.length) return invalid(gl.INVALID_VALUE);
        prepare();
        projectionScale=Math.abs(proj[5])*sceneHeight/(720*1.72*23);
        treeFrustum();
        for (let k=0;k<6;k++) ranges[k]=floats[first+3+k];
        ridge=n===169 ? first+73 : 0;
        for (let i=first+9;i<first+Math.min(n,73);i++) {
            if (!floats[i]) break;
            const mesh=buffers.get(floats[i]);
            if (mesh?.instances) drawGrove(mesh,false,0,first);
        }
        solidCanopy();
    }

    // One depth atlas serves a pair of views. Blood supplies the light
    // space, ordered draw packets, resolution and weather parameters.
    let shadowSize = 0, shadowMap = null, shadowTarget = null, depthProgram = null, depthUniforms;
    const breeze = new Float32Array(2);
    function allocateDepth(w,h) {
        const tex = gl.createTexture();
        if (!tex) return null;
        bindAux(4,tex);
        gl.activeTexture(gl.TEXTURE4);
        const t = gl.TEXTURE_2D;
        gl.texStorage2D(t,1,gl.DEPTH_COMPONENT16,w,h);
        gl.texParameteri(t,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
        gl.texParameteri(t,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
        gl.texParameteri(t,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
        gl.texParameteri(t,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        gl.texParameteri(t,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
        gl.texParameteri(t,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        gl.activeTexture(gl.TEXTURE0);
        return tex;
    }
    function setupDepth(side) {
        if (shadowMap) return shadowSize;
        flush();
        side = Math.min(maxTextureSize >> 1,side);
        if (side >= 512) {
            shadowTarget = gl.createFramebuffer();
            shadowMap = allocateDepth(side*2,side);
            if (shadowTarget && shadowMap) {
                gl.bindFramebuffer(gl.FRAMEBUFFER,shadowTarget);
                gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,shadowMap,0);
                gl.drawBuffers([gl.NONE]);
                gl.readBuffer(gl.NONE);
                const ready = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
                gl.bindFramebuffer(gl.FRAMEBUFFER,null);
                if (ready) {
                    try {
                        depthProgram = link(gl,DEPTH_VERTEX,DEPTH_FRAGMENT);
                        depthUniforms = {};
                        for (const key of ['origin','breeze','mode','axes[0]'])
                            depthUniforms[key] = gl.getUniformLocation(depthProgram,key);
                        shadowSize = side;
                        return side;
                    } catch (error) { console.warn('Depth rendering unavailable',error); }
                }
            }
        }
        // Keep a complete comparison sampler even on the projected path.
        gl.deleteFramebuffer(shadowTarget);
        gl.deleteTexture(shadowMap);
        shadowTarget = null;
        shadowMap = allocateDepth(1,1);
        return 0;
    }
    // Frozen mesh handles are unique within this GL context. Retain the
    // exact remote packet list so a promotion, landing or changed caster
    // cannot leave an obsolete silhouette. Never retain a Wasm memory view.
    const remoteDraws = new Uint32Array(64*3*3);
    const remoteView = new Float32Array(40);
    const remoteShift = new Float32Array(4);
    let remoteCount = -1;
    function reuseRemote(first,split,end) {
        remoteShift[3] = floats[first+31];
        if (remoteCount === end-split) {
            const dx = floats[first+28]-remoteView[28];
            const dy = floats[first+29]-remoteView[29];
            const dz = floats[first+30]-remoteView[30];
            const du = floats[first+36]-remoteView[36];
            const dv = floats[first+37]-remoteView[37];
            const margin = floats[first+38];
            if (dx*dx+dy*dy+dz*dz <= margin*margin && du*du+dv*dv <= 1.) {
                let i = 0;
                while (i < remoteCount && remoteDraws[i] === words[split+i]) i++;
                if (i === remoteCount) {
                    // Offset from the original render, never accumulated.
                    for (let j=0,k=12; j<3; j++,k+=4) {
                        remoteShift[j] = remoteView[k]*dx+remoteView[k+1]*dy+remoteView[k+2]*dz;
                    }
                    return true;
                }
            }
        }
        remoteShift.fill(0,0,3);
        remoteCount = end-split <= remoteDraws.length ? end-split : -1;
        for (let i=0;i<remoteCount;i++) remoteDraws[i] = words[split+i];
        for (let i=12;i<40;i++) remoteView[i] = floats[first+i];
        return false;
    }
    function depthPass(p,n,list,size) {
        startSample();
        if (n !== 40 || size % 3 || !shadowSize) return invalid(gl.INVALID_VALUE);
        flush();
        views();
        const first = p>>>2, begin = list>>>2, end = begin+size;
        gl.uniform4fv(u.contact,floats,first+24,4);
        if (floats[first+25] === 0) { remoteCount = -1; return; }
        const split = begin+floats[first+39];
        if (split < begin || split > end || (split-begin)%3 !== 0) return invalid(gl.INVALID_VALUE);
        const hit = reuseRemote(first,split,end);
        // On a cache hit leave the final three rows in the colour program
        // exactly as they were when we populated the right half of the atlas.
        gl.uniform4fv(u['lightRows[0]'],floats,first,hit ? 12 : 24);
        gl.uniform4fv(u.remoteBias,remoteShift);
        gl.uniform4fv(u.sphere,floats,first+32,4);
        gl.useProgram(depthProgram);
        gl.uniform3fv(depthUniforms.origin,floats,first+28,3);
        gl.uniform2fv(depthUniforms.breeze,breeze);
        gl.bindFramebuffer(gl.FRAMEBUFFER,shadowTarget);
        gl.enable(gl.DEPTH_TEST);
        gl.disable(gl.STENCIL_TEST);
        gl.enable(gl.POLYGON_OFFSET_FILL);
        gl.polygonOffset(1.2,2);
        gl.depthMask(true);
        // A viewport doesn't constrain clear(). Preserve the remote half
        // with a scissor even on frames with no nearby casters.
        if (hit) {
            gl.enable(gl.SCISSOR_TEST);
            gl.scissor(0,0,shadowSize,shadowSize);
        }
        gl.clear(gl.DEPTH_BUFFER_BIT);
        if (hit) gl.disable(gl.SCISSOR_TEST);
        const limit = hit ? split : end;
        let last = -1, mode = -1;
        for (let i=begin;i<limit;i+=3) {
            const tile = words[i], mesh = buffers.get(words[i+1]);
            if (tile > 1 || !mesh?.size) continue;
            if (tile !== last) {
                if (last !== -1) flushGroveDepth();
                mode = -1;
                gl.viewport(tile*shadowSize,0,shadowSize,shadowSize);
                gl.uniform4fv(depthUniforms['axes[0]'],floats,first+tile*12,12);
                last = tile;
            }
            const cutout = textures.get(words[i+2]);
            const kind = !cutout ? 0 : (responses.get(cutout)?.data[7] < 0 ? 2 : 1);
            if (kind !== mode) {
                gl.uniform1i(depthUniforms.mode,kind);
                mode = kind;
            }
            if (cutout) applyTexture(cutout);
            if (mesh.instances) { drawGrove(mesh,true,tile,first); continue; }
            if (!mesh.depthVao) {
                mesh.depthVao = gl.createVertexArray();
                gl.bindVertexArray(mesh.depthVao);
                gl.bindBuffer(gl.ARRAY_BUFFER,mesh.handle);
                // Same 32-byte layout as gl_pack_static in graphics.blood.
                gl.vertexAttribPointer(0,3,gl.FLOAT,false,32,0);
                gl.vertexAttribPointer(1,4,gl.UNSIGNED_BYTE,true,32,20);
                gl.vertexAttribPointer(3,2,gl.FLOAT,false,32,24);
                gl.enableVertexAttribArray(0);
                gl.enableVertexAttribArray(1);
                gl.enableVertexAttribArray(3);
            } else gl.bindVertexArray(mesh.depthVao);
            gl.drawArrays(gl.TRIANGLES,0,mesh.size>>>5);
        }
        flushGroveDepth();
        gl.bindVertexArray(null);
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);
        gl.depthMask(depthWrite);
        if (!capabilities.has(gl.DEPTH_TEST)) gl.disable(gl.DEPTH_TEST);
        if (capabilities.has(gl.STENCIL_TEST)) gl.enable(gl.STENCIL_TEST);
        if (!capabilities.has(gl.POLYGON_OFFSET_FILL)) gl.disable(gl.POLYGON_OFFSET_FILL);
        // gl_frame owns the next viewport and clears the main target.
        gl.useProgram(program);
    }

    // Reading a GPU query synchronously can stall the renderer. Keep just
    // one outstanding sample and use frame intervals when timers are absent.
    const clock = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    const watch = clock && gl.createQuery();
    let running=false, waiting=false, sampleLevel=0, tick=0, level=0;
    function frameCost() {
        if (!waiting || !gl.getQueryParameter(watch,gl.QUERY_RESULT_AVAILABLE)) return 0;
        waiting=false;
        if (gl.getParameter(clock.GPU_DISJOINT_EXT) || sampleLevel!==level) return 0;
        return gl.getQueryParameter(watch,gl.QUERY_RESULT)*.000001;
    }
    function startSample() {
        if (!level || !watch || running || waiting || (++tick%3)!==0) return;
        sampleLevel=level;
        gl.beginQuery(clock.TIME_ELAPSED_EXT,watch);
        running=true;
    }
    let resolve=null, target=null, scaled=false, unavailable=false;
    function dropTarget() {
        if (!target) return;
        gl.deleteFramebuffer(target.fbo);
        gl.deleteRenderbuffer(target.depth);
        gl.deleteTexture(target.color);
        target=null;
    }
    function fitTarget(w,h) {
        if (target && target.w===w && target.h===h) return true;
        dropTarget();
        const fbo=gl.createFramebuffer(), depth=gl.createRenderbuffer(), color=gl.createTexture();
        target={w,h,fbo,depth,color};
        if (!fbo || !depth || !color) return false;
        gl.bindTexture(gl.TEXTURE_2D,color);
        gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,w,h);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        gl.bindTexture(gl.TEXTURE_2D,currentTexture);
        gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
        gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH24_STENCIL8,w,h);
        gl.bindRenderbuffer(gl.RENDERBUFFER,null);
        gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,color,0);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_STENCIL_ATTACHMENT,gl.RENDERBUFFER,depth);
        const ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);
        return ok;
    }
    function worldViewport(x,y,w,h) {
        flush();
        startSample();
        // Keep the projection footprint and all mesh transitions in display
        // pixels, including during a change of raster resolution.
        sceneHeight=h;
        scaled=false;
        if (level && level<16 && !unavailable) {
            const sw=Math.max(1,Math.round(w*level/16)), sh=Math.max(1,Math.round(h*level/16));
            if (fitTarget(sw,sh)) {
                gl.bindFramebuffer(gl.FRAMEBUFFER,target.fbo);
                gl.viewport(0,0,sw,sh);
                scaled=true;
                return;
            }
            dropTarget();
            unavailable=true;
        }
        gl.viewport(x,y,w,h);
    }
    const discardDepth=[gl.DEPTH_ATTACHMENT,gl.STENCIL_ATTACHMENT];
    const sceneCaps=[gl.DEPTH_TEST,gl.STENCIL_TEST,gl.BLEND,gl.POLYGON_OFFSET_FILL,gl.CULL_FACE];
    function resolveScene() {
        if (scaled) {
            flush();
            gl.invalidateFramebuffer(gl.FRAMEBUFFER,discardDepth);
            gl.bindFramebuffer(gl.FRAMEBUFFER,null);
            gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
            for (const cap of sceneCaps) if (capabilities.has(cap)) gl.disable(cap);
            gl.colorMask(true,true,true,true);
            gl.bindVertexArray(null);
            gl.useProgram(resolve);
            gl.bindTexture(gl.TEXTURE_2D,target.color);
            gl.drawArrays(gl.TRIANGLES,0,3);
            gl.bindTexture(gl.TEXTURE_2D,currentTexture);
            gl.useProgram(program);
            for (const cap of sceneCaps) if (capabilities.has(cap)) gl.enable(cap);
            if (rgbOnly && !capabilities.has(gl.BLEND)) gl.colorMask(true,true,true,false);
            scaled=false;
        }
        if (running) {
            gl.endQuery(clock.TIME_ELAPSED_EXT);
            running=false;
            waiting=true;
        }
    }
    // Link while the cover is still visible, with a direct-render fallback.
    try { resolve=link(gl,RESOLVE_VERTEX,RESOLVE_FRAGMENT); }
    catch { unavailable=true; }

    let disposed = false;
    function dispose() {
        if (disposed) return;
        disposed = true;
        dropTarget();
        if (resolve) gl.deleteProgram(resolve);
        if (watch) gl.deleteQuery(watch);
        queued = 0;
        gl.bindVertexArray(null);
        gl.bindBuffer(gl.ARRAY_BUFFER,null);
        gl.bindTexture(gl.TEXTURE_2D,null);
        gl.useProgram(null);
        for (const b of buffers.values()) dropBuffer(b);
        for (const set of groves.values()) dropGrove(set);
        drawList.length=0;
        groveTexture=null;
        for (const t of textures.values()) dropTexture(t);
        buffers.clear();
        textures.clear();
        dropBuffer(stream);
        gl.deleteVertexArray(quadVao);
        gl.deleteBuffer(quadVertices);
        gl.deleteBuffer(quadIndices);
        gl.deleteFramebuffer(shadowTarget);
        gl.deleteTexture(shadowMap);
        gl.deleteProgram(depthProgram);
        gl.deleteTexture(white);
        gl.deleteProgram(program);
        store = bytes = words = floats = null;
    }

    let depthWrite = true;
    const imports = {
        ub_frame_cost:frameCost,
        ub_scene_scale(value) {
            level=value;
            if (!level) dropTarget();
        },
        ub_resolve_scene:resolveScene,
        ub_grove_has:groveHas,
        ub_grove_template:groveTemplate,
        ub_grove_cell:groveCell,
        ub_draw_sheet:drawSheet,
        ub_grove_view:groveView,
        ub_grove_paint() {
            if (!drawList.length) return;
            flush();
            prepare();
            emitGroves();
        },
        ub_depth_size:setupDepth,
        ub_depth_pass:depthPass,
        // A Blood atlas is laid out in source pixels. Upload decoded tiles
        // in place, keeping the browser's image buffers off the Wasm heap.
        ub_tile(id,p,n,ptr,count) {
            if (count !== 8 || !textures.has(id)) return 0;
            flush();
            views();
            const bitmap = takeBitmap(p,n);
            const [w,h,x,y,tw,th,first,last] = words.subarray(ptr>>>2,(ptr>>>2)+8);
            const target = gl.TEXTURE_2D;
            applyTexture(textures.get(id));
            if (first) {
                gl.texStorage2D(target,1+Math.floor(Math.log2(Math.max(w,h))),gl.RGBA8,w,h);
                gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
                gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
                gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
                gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
            }
            const fits = bitmap && bitmap.naturalWidth===tw && bitmap.naturalHeight===th &&
                x+tw<=w && y+th<=h;
            if (fits) {
                gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
                try { gl.texSubImage2D(target,0,x,y,gl.RGBA,gl.UNSIGNED_BYTE,bitmap); }
                finally { gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false); }
            }
            if (last) gl.generateMipmap(target);
            return fits ? 1 : 0;
        },
        // Optional per-texture parameters supplied by the Blood renderer.
        ub_surface(id,ptr,count,size,data,len) {
            if (count !== 8 || !textures.has(id) || (len && len !== size*size*2))
                return invalid(gl.INVALID_VALUE);
            flush();
            views();
            const t = textures.get(id);
            let map = white;
            const params = floats.slice(ptr>>>2,(ptr>>>2)+8);
            if (len) {
                map = gl.createTexture();
                if (map) {
                    const last = boundUnits[2];
                    bindAux(2,map);
                    gl.activeTexture(gl.TEXTURE2);
                    gl.texImage2D(gl.TEXTURE_2D,0,gl.RG8,size,size,0,gl.RG,gl.UNSIGNED_BYTE,bytes,data>>>0);
                    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
                    gl.generateMipmap(gl.TEXTURE_2D);
                    gl.activeTexture(gl.TEXTURE0);
                    bindAux(2,last);
                } else {
                    params[0] = 0;
                    map = white;
                }
            }
            responses.set(t,{data:params,map});
            if (samples > 1) {
                applyTexture(t);
                gl.texParameterf(gl.TEXTURE_2D,anisotropy.TEXTURE_MAX_ANISOTROPY_EXT,samples);
            }
        },
        ub_neighbor(id) {
            flush();
            const tile = textures.get(id), material = tile && responses.get(tile);
            if (!material) {
                gl.uniform1f(u.across, id === 0 ? -1 : 0);
                return;
            }
            bindAux(5,tile);
            bindAux(6,material.map);
            gl.uniform4fv(u.otherSurface,material.data,0,4);
            gl.uniform4fv(u.otherMapping,material.data,4,4);
            gl.uniform1f(u.across,1);
        },
        ub_probe(id,field,ptr,count) {
            if (count !== 27) return invalid(gl.INVALID_VALUE);
            flush();
            views();
            bindAux(1,textures.get(id) || white);
            bindAux(3,textures.get(field) || white);
            const first = ptr>>>2;
            gl.uniform4fv(u.probe,floats,first,4);
            gl.uniform4fv(u.beam,floats,first+4,4);
            gl.uniform4fv(u.tilt,floats,first+8,4);
            gl.uniform4fv(u.aerial,floats,first+12,4);
            gl.uniform4fv(u.current,floats,first+16,4);
            breeze[0] = floats[first+16];
            breeze[1] = floats[first+17];
            gl.uniform4fv(u.weather,floats,first+20,4);
            gl.uniform3fv(u.nextVista,floats,first+24,3);
        },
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
        glViewport:worldViewport,
        glClearColor(r,g,b,a) { gl.clearColor(r,g,b,a); },
        // A native RGBA target avoids emulated RGB on integrated GPUs.
        // Preserve the opaque clear alpha through blending. Unblended
        // draws still honour Blood's original RGB-only channel mask.
        glColorMask(r,g,b,a) {
            flush();
            rgbOnly = !!(r && g && b && !a);
            gl.colorMask(!!r,!!g,!!b,!!a || (rgbOnly && capabilities.has(gl.BLEND)));
        },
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
        glBlendFunc(src,dst) { flush(); gl.blendFuncSeparate(src,dst,gl.ZERO,gl.ONE); },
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
    // Transferred packed meshes use the same handles and VAOs as local
    // gl_cache. A cancelled packet can release them before registration.
    function uploadTerrain(data) {
        if (disposed || !(data instanceof Uint32Array) || !data.length || data.length%24) return 0;
        const mesh = createBuffer();
        if (!mesh) return 0;
        gl.bindBuffer(gl.ARRAY_BUFFER,mesh.handle);
        gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
        mesh.size = data.byteLength;
        const id = nextName++;
        buffers.set(id,mesh);
        return id;
    }
    function cancelTerrain(id) {
        const mesh = buffers.get(id);
        if (!mesh || mesh.instances) return;
        buffers.delete(id);
        dropBuffer(mesh);
    }
    function resident() {
        const keys = [];
        for (const [key,set] of groves) if (set.loaded === 4) keys.push(key);
        return keys;
    }
    function renderPercent() { return unavailable || !level ? 100 : Math.round(level*100/16); }
    return {imports,flush,dispose,uploadTerrain,cancelTerrain,uploadGrove,resident,renderPercent};
}
