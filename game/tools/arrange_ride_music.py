"""Build Underbough's three ambient arrangements from the original WAVs.

Optional offline tool. Run with --help. The game and Workshop use the checked-in
MP3s directly. See ASSETS.md for sample provenance and reproduction details.
"""
import argparse
import functools
import os
import subprocess
from pathlib import Path
from tempfile import NamedTemporaryFile

import numpy as np

RATE = 24000
NOTES = 'C C# D Eb E F F# G Ab A Bb B'.split()
NAMES = ('Sun Through Ferns', 'The Glass Current', 'The Amber Mile')
LENGTHS = (100.10, 115.80, 105.55)

def key(n):
    return NOTES.index(n[:-1])+12*(int(n[-1])+1)

def hz(n):
    return 440*2**((n-69)/12)

def frames(t):
    return round(RATE*t)

def rms(x):
    return np.sqrt(np.mean(np.square(x)))

def norm(x):
    return x/max(1e-8, rms(x))

def power(db):
    return 10**(db*.05)

def ease(t):
    a = t.clip(0, 1)
    return a*a*(3-2*a)

def low(shape):
    return 1/(1+shape**4)

# Centres of held notes in the three Mureka WAVs, in seconds.
# Index 0 is Ferns, 1 is Current and 2 is Amber.
TONES = (
    [('D3', 200.84), ('A3', 36.08), ('B3', 107.28), ('D4', 171.44), ('E4', 200.0), ('F#4', 201.10), ('A4', 124.0), ('D5', 82.08)],
    [('G3', 71.60), ('A3', 185.76), ('D4', 199.6), ('E4', 127.12), ('A4', 126.8), ('B4', 129.76), ('D5', 125.44), ('G5', 128.64)],
    [('D2', 213.40), ('D3', 3.70), ('G3', 37.2), ('A3', 45.36), ('Bb3', 44.72), ('C4', 44.16), ('D4', 125.76), ('F#4', 147.52), ('A4', 146.24)],
)

def decoded(source):
    raw=subprocess.check_output([ff,'-v','error','-nostdin','-i',str(source),'-ar',str(RATE),'-ac','1','-f','f32le','-'])
    return np.frombuffer(raw, '<f4')

@functools.lru_cache(None)
def extract(bank, index):
    # Recover pitched sound from a short source window. Leave unpitched
    # transients, the kick and any unrelated notes out of the arrangement.
    pitch, start = TONES[bank][index]
    k = key(pitch)
    f0 = hz(k)
    sound = library[bank][frames(start-.115):frames(start+1.24)].astype(float)
    t = np.arange(len(sound))/RATE
    sound *= ease(t/.095)*ease((t[-1]-t)/.23)
    n = 2**16
    f = np.fft.rfftfreq(n, 1/RATE)
    spec = np.fft.rfft(sound, n)
    spectrum = abs(np.fft.rfft(sound*np.exp(-((t-.30)/.20)**2), n))
    band = abs(f-f0)<min(8, f0*.021)
    center = f[band][spectrum[band].argmax()]
    partials = []
    mask = np.zeros_like(f)
    for h in range(1, 13):
        b = abs(f-center*h)<max(5, center*h*.011)
        v = np.linalg.norm(spectrum[b])
        if h>1:
            v = min(v, partials[0]*2.05/h**1.25)
        partials.append(v)
        blur = min(f0*.15, 10+center*h*.009)
        mask += np.exp(-.5*((f-center*h)/blur)**2)*min(1.0, 2.4/h**1.45)
    sample = np.fft.irfft(spec*mask*low(f/2200), n)[:len(sound)]
    if partials[0] < 1e-8:
        raise ValueError(f"No {pitch} in source bank {bank} at {start} s")
    return center, np.array(partials)/partials[0], sample

def nearest(bank, k, rng):
    return min(range(len(TONES[bank])), key=lambda j:abs(key(TONES[bank][j][0])-k)+rng.random()*2.2)

def soften_motion(x, seconds, amount):
    # Correct only slow level changes so the note attacks keep their shape.
    d = frames(.12)
    start = np.arange(0, len(x), d)
    e = np.add.reduceat(x*x, start, axis=0).reshape(len(start), -1).mean(1)/d
    width = max(1, int(seconds/.12))
    w = np.hanning(2*width+1)
    sm = np.convolve(np.pad(e, width, mode='edge'), w/w.sum(), 'valid')
    curve = (np.mean(e)/(sm+np.mean(e)*.14+1e-9))**(amount*.5)
    gain = np.interp(np.arange(len(x)), start+d/2, curve)
    return x*gain.reshape((-1,)+(1,)*(x.ndim-1))

def sustain(rng, bank, k, seconds, colour=1):
    # Stretch each recorded note into a slowly evolving stereo resonance.
    # Sampled partial levels retain each instrument's own timbre.
    _, mags, _ = extract(bank, nearest(bank, k, rng))
    size = frames(seconds)
    n = 1<<int(np.ceil(np.log2(size)))
    freq = hz(k)*2**(rng.uniform(-1.3, 1.3)/1200)
    width = (.0041, .0062, .0027)[bank]
    tint = (.25, .12, .33)[bank]
    spectrum = np.zeros((n//2+1, 2), complex)
    for i, mag in enumerate(mags):
        h = i+1
        center = freq*h*(1+0.000014*h*h)
        if center>4600:
            break
        spread = .42+width*center
        indices = np.arange(max(1, int((center-4*spread)*n/RATE)), int((center+4*spread)*n/RATE)+1)
        offset = (indices*(RATE/n)-center)/spread
        envelope = np.exp(-.5*offset**2)
        depth = 1 if h==1 else (mag*.77+tint/h**.93)*colour
        depth *= low(center/(1490, 1720, 1280)[bank])
        noise = rng.standard_normal((len(indices), 3))+1j*rng.standard_normal((len(indices), 3))
        # Correlate lows to avoid a thin result from a mono phone speaker.
        sides = .19+.6*min(1, center/650)
        field = noise[:, 0:1]+sides*noise[:, 1:]
        spectrum[indices] += field*(envelope/np.linalg.norm(envelope)*depth)[:, None]
    output = np.fft.irfft(spectrum, axis=0, n=n)[:size]*n
    return norm(soften_motion(output, 1.15, .85))

PIANO = ('D3', 'F#3', 'A#3', 'D4', 'F#4', 'A#4')
PIANO_TUNING = (61.87, 65.91, 69.93, 74.0, 78.0, 82.04)
@functools.lru_cache(None)
def acoustic(j):
    path = piano/('GPiano_sus_'+PIANO[j]+'_v1_rr1_Player.wav')
    raw=subprocess.check_output([ff,'-v','error','-nostdin','-i',str(path),'-ar',str(RATE),'-ac','2','-f','f32le','-'])
    v = np.frombuffer(raw, '<f4').reshape(-1, 2).astype(float)
    n = 2**19
    f = np.fft.rfftfreq(n, 1/RATE)
    # Keep the real velocity-one piano decay, remove footfall and room rumble.
    mask = (1-low(f/148))*low(f/2810)
    return np.fft.irfft(np.fft.rfft(v, n=n, axis=0)*mask[:, None], n=n, axis=0)[:len(v)]

def ivory(rng, k, colour):
    # Slowing a note a little gives it a warmer attack. Account for the tuning
    # of each recorded string, which also varies slightly across octaves.
    idx = min(range(6), key=lambda j:abs(PIANO_TUNING[j]-k-colour))
    speed = 2**((k-PIANO_TUNING[idx]+rng.uniform(-.011, .011))/12)
    sample = acoustic(idx)
    length = min(9.9, (len(sample)-2)/RATE/speed)
    t = np.arange(frames(length))/RATE
    phase = t*RATE*speed
    steps = phase.astype(int)
    a = sample[steps]
    x = a+(sample[steps+1]-a)*(phase-steps)[:, None]
    x *= ease(t[:, None]/rng.uniform(.027, .071))*ease((length-t[:, None])/1.85)
    x *= np.exp(-.107*t[:, None])
    return x/max(1e-8, rms(x[:frames(1.55)]))

def phrase_note(rng, bank, k):
    """A filtered note with a long acoustic release, no repeated attack."""
    ref, mags, sample = extract(bank, nearest(bank, k, rng))
    pitch = hz(k)*2**(rng.uniform(-1.2, 1.2)/1200)
    speed = pitch/ref
    n = frames(7.5)
    t = np.arange(n)/RATE
    sig = np.interp(t*speed*RATE, np.arange(len(sample)), sample, right=0)
    env = ease(t/.185)*ease((1.10/speed-t)/(.42/speed))
    sig = norm((sig*env)[:frames(1.55)])
    x = np.zeros((n, 2))
    x[:len(sig)]=sig[:, None]
    # Two softly detuned sympathetic strings continue the sampled note.
    tail = np.zeros_like(x)
    for h, mag in enumerate(mags[:8], 1):
        f = pitch*h*(1+.00006*(h*h-1))
        a = mag*low(f/1450)
        if a<.006:
            continue
        shape = np.exp(-t*(.59+.102*h))
        ph = rng.random()*np.pi*2
        for c in range(2):
            wave = np.sin(2*np.pi*f*(1+(c-.5)*.0011)*t+ph)
            tail[:, c] += a*shape*wave
    x += tail/max(1e-6, rms(tail[:frames(1.55)]))*ease((t[:, None]-.16)/.74)*.77
    return x*ease((t[-1]-t[:, None])/.72)

def diffuse(x, rng, rt, bright):
    """A stereo diffuse tail with a faster high-frequency decay."""
    n = 2**18
    seconds = min(7.35, rt*1.1)
    t = np.arange(frames(seconds))/RATE
    f = np.fft.rfftfreq(n, 1/RATE)
    ir = np.zeros((n//2+1, 2), complex)
    for freq, decay, mix in [(bright, rt, .94), (bright*2, rt*.56, .55)]:
        env = np.exp(-6.9*t/decay)*ease((t-.028)/.045)*ease((seconds-t)/.18)
        raw = np.fft.rfft(rng.standard_normal((len(t), 2))*env[:, None], n=n, axis=0)
        ir += raw*mix*(low(f/freq)*(1-low(f/88)))[:, None]
    ir /= np.sqrt(np.mean(abs(ir)**2))
    wet = np.zeros_like(x)
    stride = n-len(t)
    for i in range(0, len(x), stride):
        block = np.fft.rfft(x[i:i+stride], n=n, axis=0)
        wet[i:i+n] += np.fft.irfft(block*ir, n=n, axis=0)[:min(n, len(x)-i)]
    return wet*max(rms(x), 1e-8)/max(rms(wet), 1e-8)

def pan(p):
    return np.sqrt([1-p, 1+p])

def render(bank, changes, phrases):
    length = LENGTHS[bank]
    rng = np.random.default_rng(59100+bank)
    head = 7.5
    output = np.zeros((frames(length+head+2), 2))
    for j, (when, notes) in enumerate(changes):
        nexttime = changes[j+1][0] if j+1<len(changes) else length+4
        for i, note_name in enumerate(notes.split()):
            k = key(note_name)
            left = rng.uniform(3.1, 5.9)
            right = rng.uniform(3.25, 5.4)
            start = head+when-left+rng.uniform(-.65, .65)
            end = head+nexttime+right+rng.uniform(-.5, .5)
            dur = end-start
            t = np.arange(frames(dur))/RATE
            shape = ease(t/(1.74*left))*ease((dur-t)/(1.78*right))
            pad = sustain(rng, bank, k, dur, rng.uniform(.78, 1.08))
            wt = [.85, 1, .75, .49, .35, .29][i]*rng.uniform(.86, 1.1)
            p = rng.uniform(-.32, .32) if i else rng.uniform(-.10, .10)
            region = output[frames(start):frames(start)+len(t)]
            region+= (wt*pad*pan(p)*shape[:, None])[:len(region)]
    pad = norm(soften_motion(output, 2.4, .32))
    st = np.arange(len(pad))/RATE-head
    notes = np.zeros_like(output)
    for at, name, vol, source in phrases:
        k = key(name)
        if source in (3, 4):
            x = ivory(rng, k, 1.3 if source==3 else .15)
        else:
            x = phrase_note(rng, source, k)
        region = notes[frames(at+head):frames(at+head)+len(x)]
        region+= x[:len(region)]*power(vol)*pan(rng.uniform(-.25, .25))
    if bank==0:
        # Sunlit clearings with space for the piano to hang in the air.
        level = np.interp(st, [0, 3, 7, 12, 23, 29, 36, 43, 51, 59, 64, 71, 81, 91, 97, 102],
                         [ .95, .74, .39, .82, .59, .46, .88, .47, .77, .50, .31, .64, .76, .53, .85, .85])
        keyscale = 1.09
    elif bank==1:
        # Slow changes of register and reversed high notes below the surface.
        level = np.interp(st, [0, 7, 17, 28, 40, 52, 60, 74, 86, 97, 105, 116],
                         [.80, .82, .52, .96, .79, .53, .68, .94, .55, .72, .92, .78])
        keyscale = .66
        for at, name in [(13.4, 'D5'), (30.2, 'F#5'), (47.0, 'C5'), (69.7, 'A5'), (78.4, 'D5'), (100.65, 'B4')]:
            high = ivory(rng, key(name), .45)[::-1]
            t = np.arange(len(high))/RATE
            high *= ease(t[:, None]/2.3)*ease((t[-1]-t[:, None])/2.3)
            notes[frames(at+head)-len(high):frames(at+head)]+=norm(high)*.145*pan(rng.uniform(-.5, .5))
    else:
        level = np.interp(st, [0, 10, 14, 24, 32, 40, 54, 67, 80, 89, 101, 106],
                         [.80, .6, .82, .49, .79, .42, .90, .63, .47, .87, .51, .73])
        keyscale = .67
        # A low counterline that swells in and out independently of the upper chords.
        for at, dur, name in [(1.2, 15, 'G2'), (13.7, 11, 'D3'), (24.4, 16, 'A2'), (41.8, 16, 'C3'),
                            (53.5, 17, 'F2'), (65.6, 20, 'Bb2'), (83.4, 13, 'A2'), (93, 17, 'C3')]:
            lowtone = sustain(rng, bank, key(name), dur, .5)
            t = np.arange(len(lowtone))/RATE
            lowtone *= np.sin(np.pi*t[:, None]/dur)**2
            region = pad[frames(at+head):frames(at+head)+len(lowtone)]
            region += .63*lowtone[:len(region)]
    pad *= level[:, None]
    keys = keyscale*(notes+diffuse(notes, rng, (5.1, 7.05, 5.1)[bank], 1900)*(.77, 1.16, .85)[bank])
    mix = pad+diffuse(pad, rng, 4.7, 1610)*.35+keys
    mix = soften_motion(mix, 2.45, .29)[frames(head):frames(head+length)]
    t = np.arange(len(mix))/RATE
    mix*= (ease(t/1.35)*ease((length-t)/1.70))[:, None]
    return mix

# Cue positions are in seconds. There is deliberately no shared pulse.
# Chords use start time in seconds and pitches. Phrases use start, pitch, dB and bank.
# Banks 0–2 are the cue-specific resonances, 3 and 4 are warm and open Kawai notes.
FERNS = (
 [(0, 'F3 C4 G4 A4'), (11.9, 'D3 A3 F4 E4'), (22.7, 'Bb2 F3 C4 D4 A4'),
  (34.6, 'C3 G3 D4 E4'), (42.4, 'A2 E3 A3 C4 G4'), (54.9, 'D3 A3 C4 F4'),
  (65.5, 'F3 C4 G4 A4'), (78.1, 'C3 G3 E4 D5'), (89.7, 'G2 D3 G3 A3 D4')],
 [(3.12, 'C4', -7, 3), (4.04, 'A4', -4.9, 3), (7.7, 'G4', -6, 3), (14.55, 'A3', -7, 3), (15.03, 'E4', -4.9, 4), (17.92, 'D4', -6.2, 3),
  (26.52, 'D4', -4.7, 3), (30.0, 'C4', -6.7, 3), (38.83, 'E4', -7.5, 4), (39.94, 'G4', -5.8, 4),
  (48.24, 'E4', -7.8, 0), (52.7, 'C4', -5.8, 3), (59.94, 'A3', -6, 3), (61.03, 'F4', -7.2, 3), (63.82, 'D4', -5.0, 3),
  (73.26, 'G4', -5.4, 4), (74.12, 'A4', -8.2, 3), (77.16, 'E4', -6.5, 3), (86.13, 'D4', -5.6, 3), (91.0, 'G3', -6.9, 3)])
CURRENT = (
 [(0, 'G3 D4 B4 D5'), (12.85, 'E3 D4 G4 B4'), (26.0, 'B2 D4 A4 F#5'),
  (37.42, 'A2 E3 B3 C4 G4'), (52.4, 'C3 G3 E4 D5'), (65.81, 'D3 A3 E4 G4'),
  (77.30, 'G2 D3 B3 F#4 A4'), (91.4, 'E3 B3 G4 D5'), (105.4, 'C3 G3 E4 D4')],
 [(7.88, 'D5', -7.8, 4), (13.1, 'B4', -7, 1), (21.64, 'G4', -3, 4),
  (32.27, 'F#4', -5.3, 1), (45.31, 'E4', -3, 1), (50.66, 'B3', -4, 3),
  (59.6, 'D4', -2, 1), (71.38, 'A4', -4, 4), (75.13, 'G4', -5, 1),
  (85.6, 'D4', -3, 3), (96.32, 'B4', -5, 4), (100.47, 'G4', -4.4, 1), (107.61, 'E4', -5, 4)])
AMBER = (
 [(0, 'G2 D3 B3 A4'), (13.71, 'D3 A3 E4 F#4'), (23.9, 'A2 E3 C4 G4'),
  (34.31, 'E3 B3 G4'), (46.43, 'C3 G3 E4 A4'), (57.7, 'F3 C4 G4 A4'),
  (68.80, 'Bb2 F3 D4 C4'), (82.36, 'A2 E3 C4 G4'), (94.88, 'F3 C4 G4 A4')],
 [(5.66, 'B3', -2, 3), (10.7, 'D4', -3, 2), (18.3, 'A3', -2.2, 3), (26.42, 'C4', -3, 3),
  (29.13, 'E4', -3.1, 3), (38.6, 'G4', -4, 4), (43.32, 'D4', -3.2, 2), (53.71, 'C4', -3, 3),
  (62.3, 'A3', -2, 3), (73.3, 'F4', -4, 3), (78.65, 'D4', -3, 2),
  (87.69, 'C4', -4, 3), (92.05, 'A3', -4, 3), (98.4, 'F3', -4.5, 3)])
SCORES = (FERNS, CURRENT, AMBER)

# Final stereo levels at 24 kHz. Keep the notes below the ride and its ambience.
RMS_LEVELS = (.064, .061, .064)

def encode(index, samples, destination):
    signal = norm(samples) * RMS_LEVELS[index]
    if not np.all(np.isfinite(signal)) or np.abs(signal).max() >= .97:
        raise ValueError(f'Check levels on {NAMES[index]} before encoding')
    with NamedTemporaryFile(dir=destination.parent, suffix='.mp3', delete=False) as handle:
        scratch = Path(handle.name)
    try:
        subprocess.run(
            [ff, '-v', 'error', '-nostdin', '-y', '-f', 's16le', '-ar', str(RATE), '-ac', '2',
             '-i', 'pipe:0', '-map_metadata', '-1', '-codec:a', 'libmp3lame',
             '-compression_level', '0', '-b:a', '64k', '-id3v2_version', '0',
             '-write_id3v1', '0', '-write_xing', '1', str(scratch)],
            input = (signal * 32767).astype('<i2').tobytes(), check=True)
        if not scratch.stat().st_size:
            raise ValueError('Empty audio file')
        os.chmod(scratch, 0o644)
        os.replace(scratch, destination)
        print(f'{destination.name}  {len(samples) / RATE:.2f} s  {destination.stat().st_size:,} bytes', flush=True)
    finally:
        scratch.unlink(missing_ok=True)

def main():
    global ff, piano, library
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--masters', type=Path, required=True, help='Folder of Underbough - <title>.wav masters')
    parser.add_argument('--piano', type=Path, required=True, help='Kawai Sustains folder in VCSL')
    parser.add_argument('--ffmpeg', default='ffmpeg', help='FFmpeg executable with libmp3lame')
    parser.add_argument('--out', type=Path, required=True, help='Folder in which to replace the selected MP3s')
    parser.add_argument('--cue', choices=['ferns', 'current', 'amber'], help='Render one arrangement only')
    args = parser.parse_args()
    ff, piano = args.ffmpeg, args.piano
    selected = range(3) if not args.cue else [('ferns', 'current', 'amber').index(args.cue)]
    masters = [args.masters / f'Underbough - {name}.wav' for name in NAMES]
    for path in [masters[index] for index in selected] + [piano / f'GPiano_sus_{p}_v1_rr1_Player.wav' for p in PIANO]:
        if not path.is_file():
            raise FileNotFoundError(path)
    args.out.mkdir(exist_ok=True, parents=True)
    for index in selected:
        library = {index: decoded(masters[index])}
        name = NAMES[index].lower().replace(' ', '-') + '.mp3'
        encode(index, render(index, *SCORES[index]), args.out / name)

if __name__ == '__main__':
    main()
