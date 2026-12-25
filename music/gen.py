import numpy as np, wave, subprocess
SR = 22050
def midi(n): return 440 * 2 ** ((n - 69) / 12)
def env(n, a, d, sus, rel):
    t = np.arange(n) / SR
    e = np.minimum(1, t / a) * (sus + (1 - sus) * np.exp(-t / d))
    r = np.minimum(1, (n - np.arange(n)) / SR / rel)
    return e * r
def note(buf, start, dur, m, amp, kind):
    i0 = int(start * SR); n = int(dur * SR)
    if i0 >= len(buf): return
    n = min(n, len(buf) - i0); t = np.arange(n) / SR; f = midi(m)
    if kind == 'piano':
        s = sum(np.sin(2 * np.pi * f * k * t) / k ** 1.8 for k in (1, 2, 3, 4))
        e = env(n, .008, .6, .25, .08)
    elif kind == 'bell':
        s = np.sin(2 * np.pi * f * t) + .35 * np.sin(2 * np.pi * f * 3.01 * t) * np.exp(-t * 6)
        e = env(n, .004, .35, .05, .05)
    elif kind == 'pluck':
        s = np.sin(2 * np.pi * f * t) + .4 * np.sin(4 * np.pi * f * t) + .15 * np.sin(6 * np.pi * f * t)
        e = env(n, .005, .18, .1, .05)
    elif kind == 'pad':
        s = np.sin(2 * np.pi * f * t) + .3 * np.sin(2 * np.pi * f * 2 * t) + .1 * np.sin(2 * np.pi * f * 3 * t)
        s *= 1 + .05 * np.sin(2 * np.pi * 4.5 * t)
        e = env(n, .6, 99, 1, .8)
    elif kind == 'bass':
        s = np.sin(2 * np.pi * f * t) + .25 * np.sin(4 * np.pi * f * t)
        e = env(n, .01, .3, .3, .05)
    buf[i0:i0 + n] += amp * s * e
def drum(buf, start, kind, amp):
    i0 = int(start * SR)
    if kind == 'kick':
        n = int(.18 * SR); t = np.arange(n) / SR
        s = np.sin(2 * np.pi * (50 + 90 * np.exp(-t * 30)) * t) * np.exp(-t * 18)
    elif kind == 'shaker':
        n = int(.06 * SR); t = np.arange(n) / SR
        s = np.random.randn(n) * np.exp(-t * 70); s = np.diff(np.concatenate([[0], s]))
    else:
        n = int(.12 * SR); t = np.arange(n) / SR
        s = np.random.randn(n) * np.exp(-t * 35) * .5
    n = min(n, len(buf) - i0)
    if n > 0: buf[i0:i0 + n] += amp * s[:n]
def reverb(x, amt=.25):
    y = x.copy()
    for d, g in ((.037, .5), (.053, .42), (.079, .35), (.113, .28), (.151, .2)):
        k = int(d * SR); y[k:] += amt * g * x[:-k]
    return y
def render(name, spec):
    bpm = spec['bpm']; beat = 60 / bpm
    bars = spec['bars']; total = bars * 4 * beat
    buf = np.zeros(int((total + 1.5) * SR))
    prog = spec['prog']
    for b in range(bars):
        ch = prog[b % len(prog)]
        t0 = b * 4 * beat
        root = ch[0] - 24
        if spec.get('pad'):
            for m in ch: note(buf, t0, 4 * beat, m, .07, 'pad')
        for k, pat in enumerate(spec['arp']):
            note(buf, t0 + k * beat * spec['arpstep'], beat * 1.6, ch[pat % len(ch)] + 12 * (pat // len(ch)), spec['arpamp'], spec['arpkind'])
        for k in spec['bass']:
            note(buf, t0 + k * beat, beat * .9, root + 12, .16, 'bass')
    mel = spec['mel']; step = spec['melstep'] * beat
    t = 0; i = 0
    while t < total - .01:
        m, ln = mel[i % len(mel)]
        if m: note(buf, t, ln * step * 1.3, m, spec['melamp'], spec['melkind'])
        t += ln * step; i += 1
    if spec.get('drums'):
        for b in range(bars * 4):
            tb = b * beat
            drum(buf, tb, 'kick', .26 if b % 2 == 0 else .12)
            # no shaker / hi-hat: the constant high hiss was too noisy. keep only a soft kick for bounce.
    # loop crossfade tail into start
    L = int(total * SR); tail = buf[L:]
    buf[:len(tail)] += tail
    out = reverb(buf[:L], spec.get('rev', .25))
    out /= np.max(np.abs(out)) + 1e-9; out *= .8
    f = int(.02 * SR); out[:f] *= np.linspace(1, 1, f)  # keep loop seamless
    pcm = (out * 32767).astype(np.int16)
    with wave.open(name + '.wav', 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', name + '.wav', '-b:a', '48k', name + '.mp3'], check=True)

C4, D4, E4, F4, G4, A4, B4, C5, D5, E5, F5, G5, A5 = 60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81
# indoor: slow, gentle lullaby-waltz feel
render('indoor', dict(bpm=66, bars=16, prog=[[C4, E4, G4], [A4-12, C4, E4], [F4-12, A4-12, C4], [G4-12, B4-12, D4]],
    pad=True, arp=[0, 1, 2, 4, 2, 1], arpstep=2/3, arpamp=.09, arpkind='piano', bass=[0, 2],
    mel=[(E5, 2), (D5, 1), (C5, 3), (G4, 1), (A4, 2), (C5, 1), (B4, 3), (0, 1), (D5, 2), (E5, 1), (G5, 3), (E5, 1), (D5, 2), (B4, 1), (C5, 4)],
    melstep=2/3, melamp=.13, melkind='piano', rev=.35))
# outdoor 1: bouncy
render('out1', dict(bpm=120, bars=16, prog=[[C4, E4, G4], [G4-12, B4-12, D4], [A4-12, C4, E4], [F4-12, A4-12, C4]],
    arp=[0, 2, 1, 2, 0, 2, 1, 2], arpstep=.5, arpamp=.07, arpkind='pluck', bass=[0, 1, 2, 3], drums='swing',
    mel=[(C5, 1), (E5, 1), (G5, 1), (E5, 1), (A5, 2), (G5, 2), (E5, 1), (D5, 1), (C5, 1), (D5, 1), (E5, 2), (0, 2),
         (F5, 1), (E5, 1), (D5, 1), (E5, 1), (C5, 2), (G4, 2), (A4, 1), (C5, 1), (E5, 1), (D5, 1), (C5, 4)],
    melstep=.5, melamp=.14, melkind='bell'))
# outdoor 2: skipping
render('out2', dict(bpm=132, bars=16, prog=[[G4, B4, D5], [E4, G4, B4], [C4, E4, G4], [D4, F4+1, A4]],
    arp=[0, 1, 2, 1], arpstep=.5, arpamp=.07, arpkind='bell', bass=[0, 2], drums='march',
    mel=[(G5, 1), (G5, .5), (A5, .5), (G5, 1), (E5, 1), (D5, 1), (E5, 1), (G5, 2), (B4, 1), (D5, 1), (G5, 1), (A5, 1), (B4+12, 2), (0, 1),
         (A5, 1), (G5, 1), (E5, 1), (G5, 1), (D5, 2), (B4, 2), (C5, 1), (D5, 1), (E5, 1), (F5+1, 1), (G5, 3)],
    melstep=.5, melamp=.13, melkind='pluck'))
# outdoor 3: cheerful march in F
render('out3', dict(bpm=112, bars=16, prog=[[F4, A4, C5], [A4-12+0, C4, F4], [0+58, 62, 65], [C4, E4, G4]],
    arp=[0, 2, 1, 2], arpstep=.5, arpamp=.07, arpkind='piano', bass=[0, 1.5, 2, 3.5], drums='march',
    mel=[(C5, 1), (F5, 1.5), (F5, .5), (A5, 1), (G5, 1), (F5, 2), (D5, 1), (D5, 1), (C5, 1), (A4, 1), (C5, 2), (0, 1),
         (A4, 1), (C5, 1), (D5, 1), (F5, 1), (E5, 1.5), (D5, .5), (C5, 2), (G4, 1), (A4, 1), (F4, 3)],
    melstep=.5, melamp=.14, melkind='bell'))
# outdoor 4: playful pentatonic
render('out4', dict(bpm=126, bars=16, prog=[[C4, E4, G4], [F4-12, A4-12, C4], [G4-12, B4-12, D4], [C4, E4, G4]],
    arp=[2, 0, 1, 0, 2, 1], arpstep=2/3, arpamp=.07, arpkind='pluck', bass=[0, 2], drums='swing',
    mel=[(G5, 1), (A5, 1), (G5, 1), (E5, 1), (D5, 1), (E5, 1), (G4, 2), (A4, 1), (C5, 1), (D5, 1), (E5, 1), (D5, 2), (0, 1),
         (E5, 1), (G5, 1), (A5, 1), (G5, 1), (E5, 1), (D5, 1), (C5, 2), (D5, 1), (E5, 1), (C5, 3)],
    melstep=.5, melamp=.13, melkind='bell'))
# outdoor 5: sunny skipping tune
render('out5', dict(bpm=116, bars=16, prog=[[A4-12, C4, E4], [F4-12, A4-12, C4], [C4, E4, G4], [G4-12, B4-12, D4]],
    arp=[0, 1, 2, 3, 2, 1], arpstep=2/3, arpamp=.07, arpkind='piano', bass=[0, 2], drums='march',
    mel=[(E5, 1), (E5, .5), (F5, .5), (G5, 1), (E5, 1), (C5, 1), (D5, 1), (E5, 2), (A4, 1), (C5, 1), (E5, 1), (D5, 1), (C5, 2),
         (D5, 1), (E5, 1), (F5, 1), (D5, 1), (E5, 1), (C5, 1), (A4, 2), (B4, 1), (C5, 1), (D5, 1), (B4, 1), (C5, 3)],
    melstep=.5, melamp=.13, melkind='pluck'))
