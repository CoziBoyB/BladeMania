/**
 * Audio: plays the cues listed in data/audio.json. Until Will supplies recordings, every cue
 * is a tiny synthesised placeholder ("synth:crack" and so on). Swap a cue's "src" for a file
 * path such as "audio/lightning.ogg" and the game plays that instead.
 * Browsers only allow sound after the first tap, so unlock() is called on the first touch.
 */
export interface Cue { src: string; volume?: number }

export class Audio {
  private ac: AudioContext | null = null;
  private buffers = new Map<string, AudioBuffer>();
  muted = false;
  constructor(private cues: Record<string, Cue>) {}

  unlock(): void {
    if (this.ac) return;
    try { this.ac = new (window.AudioContext || (window as any).webkitAudioContext)(); } catch { this.ac = null; }
  }

  async play(name: string): Promise<void> {
    const ac = this.ac, cue = this.cues[name];
    if (!ac || !cue || this.muted) return;
    const vol = cue.volume ?? 0.5;
    if (cue.src.startsWith('synth:')) { this.synth(cue.src.slice(6), vol); return; }
    try {
      let buf = this.buffers.get(cue.src);
      if (!buf) { const r = await fetch(cue.src); buf = await ac.decodeAudioData(await r.arrayBuffer()); this.buffers.set(cue.src, buf); }
      const s = ac.createBufferSource(), g = ac.createGain(); g.gain.value = vol; s.buffer = buf; s.connect(g).connect(ac.destination); s.start();
    } catch { /* a missing file must never stop the game */ }
  }

  private noise(dur: number): AudioBufferSourceNode {
    const ac = this.ac!, b = ac.createBuffer(1, Math.floor(ac.sampleRate * dur), ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = ac.createBufferSource(); s.buffer = b; return s;
  }

  private synth(kind: string, vol: number): void {
    const ac = this.ac!, t = ac.currentTime, g = ac.createGain();
    g.connect(ac.destination);
    if (kind === 'crack' || kind === 'splash') {
      const n = this.noise(kind === 'crack' ? 0.9 : 0.7), f = ac.createBiquadFilter();
      f.type = kind === 'crack' ? 'lowpass' : 'bandpass';
      f.frequency.setValueAtTime(kind === 'crack' ? 3000 : 900, t);
      f.frequency.exponentialRampToValueAtTime(kind === 'crack' ? 120 : 300, t + 0.7);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + (kind === 'crack' ? 0.9 : 0.7));
      n.connect(f).connect(g); n.start(t);
    } else {
      const notes = kind === 'chime' ? [880, 1320] : kind === 'sting' ? [220, 330, 440] : [660];
      notes.forEach((hz, i) => {
        const o = ac.createOscillator(), og = ac.createGain();
        o.type = kind === 'sting' ? 'square' : 'triangle'; o.frequency.value = hz;
        og.gain.setValueAtTime(0, t + i * 0.06); og.gain.linearRampToValueAtTime(vol * 0.4, t + i * 0.06 + 0.01); og.gain.exponentialRampToValueAtTime(0.001, t + i * 0.06 + 0.35);
        o.connect(og).connect(ac.destination); o.start(t + i * 0.06); o.stop(t + i * 0.06 + 0.4);
      });
    }
  }
}
