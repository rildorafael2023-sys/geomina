# Trilha sonora sintetizada para os vídeos (aventura subterrânea, pentatônica).
import sys, wave, numpy as np
dur, out, epic = float(sys.argv[1]), sys.argv[2], sys.argv[3] == '1'
sr = 44100; n = int(dur * sr); t = np.arange(n) / sr
mix = np.zeros(n)
rng = np.random.default_rng(7)
def note(f, start, length, vol, kind='tri'):
    a, b = int(start * sr), min(n, int((start + length) * sr))
    if a >= n: return
    tt = np.arange(b - a) / sr
    if kind == 'tri': w = 2 * np.abs(2 * ((tt * f) % 1) - 1) - 1
    else: w = np.sin(2 * np.pi * f * tt)
    env = np.exp(-tt * (3.5 / length)) * np.minimum(1, tt * 200)
    mix[a:b] += w * env * vol
# drone e vento da caverna
mix += 0.06 * np.sin(2 * np.pi * 55 * t) + 0.04 * np.sin(2 * np.pi * 82.4 * t)
noise = rng.standard_normal(n); k = 400
mix += 0.05 * np.convolve(noise, np.ones(k) / k, mode='same') * 8
scale = [220, 247, 294, 330, 392, 440, 494, 587, 659, 784]
bpm = 104 if epic else 88; beat = 60 / bpm
prog = [220, 196, 174.6, 196]
s = 0.0; i = 0
while s < dur:
    bar = int(s / (beat * 4)); root = prog[bar % 4]
    if i % 4 == 0: note(root / 2, s, beat * 4, 0.22, 'sin'); note(root / 4, s, beat * 4, 0.12, 'sin')
    if epic and bar >= 2 and i % 2 == 0: note(root / 2, s, beat * 0.5, 0.18, 'tri')  # pulso
    if rng.random() < 0.7: note(scale[rng.integers(len(scale))] * (2 if epic and bar >= 6 and rng.random() < 0.3 else 1), s, beat * 1.5, 0.09)
    if epic and i % 16 == 0 and bar >= 4: note(root * 2, s, beat * 3, 0.07, 'sin')
    s += beat / 2; i += 1
# eco simples
d = int(0.28 * sr); echo = np.zeros(n); echo[d:] = mix[:-d] * 0.35; mix += echo
mix *= np.minimum(1, t / 1.5) * np.minimum(1, (dur - t) / 2.0)
mix = mix / (np.max(np.abs(mix)) + 1e-9) * 0.85
data = (mix * 32767).astype(np.int16)
st = np.repeat(data[:, None], 2, axis=1)
with wave.open(out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(sr); w.writeframes(st.tobytes())
