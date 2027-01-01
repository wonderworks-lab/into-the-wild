// User-initiated, non-musical ambience. All samples are local filtered noise.
export function ambience() {
  let audio,
    volume,
    flame,
    enabled = false,
    crackle,
    id;
  function start() {
    audio = new (window.AudioContext || window.webkitAudioContext)();
    volume = audio.createGain();
    volume.gain.value = 0;
    volume.connect(audio.destination);
    const length = audio.sampleRate * 6;
    const noise = audio.createBuffer(1, length, audio.sampleRate),
      arr = noise.getChannelData(0);
    for (let i = 0; i < length; i++) arr[i] = Math.random() * 2 - 1;
    function channel(freq, amount, q) {
      const src = audio.createBufferSource(),
        filter = audio.createBiquadFilter(),
        gain = audio.createGain();
      src.buffer = noise;
      src.loop = true;
      filter.type = 'bandpass';
      filter.frequency.value = freq;
      filter.Q.value = q;
      gain.gain.value = amount;
      src.connect(filter).connect(gain).connect(volume);
      src.start();
      return gain;
    }
    const wind = channel(350, 0.115, 0.55);
    const gust = audio.createOscillator(),
      scale = audio.createGain();
    gust.frequency.value = 0.082;
    scale.gain.value = 0.049;
    gust.connect(scale).connect(wind.gain);
    gust.start();
    flame = channel(118, 0.26, 0.84);
    function pop() {
      if (!audio || audio.state !== 'running' || !enabled) return;
      const t = audio.currentTime,
        b = audio.createBufferSource(),
        f = audio.createBiquadFilter(),
        v = audio.createGain();
      b.buffer = noise;
      f.type = 'lowpass';
      f.frequency.value = 950 + Math.random() * 2700;
      b.connect(f).connect(v).connect(volume);
      v.gain.setValueAtTime((0.06 + Math.random() * 0.28) * flame.gain.value, t);
      v.gain.exponentialRampToValueAtTime(0.0001, t + 0.013 + Math.random() * 0.089);
      b.start(t, Math.random() * 4, 0.11);
    }
    crackle = () => {
      if (enabled) {
        pop();
        id = setTimeout(crackle, 88 + Math.random() ** 2 * 620);
      }
    };
    document.addEventListener('visibilitychange', () => {
      if (!enabled) return;
      document.hidden ? audio.suspend() : audio.resume();
    });
  }
  return {
    async toggle() {
      if (!audio) start();
      if (!enabled) await audio.resume();
      enabled = !enabled;
      volume.gain.setTargetAtTime(enabled ? 0.74 : 0, audio.currentTime, 0.24);
      clearTimeout(id);
      if (enabled) crackle();
      else
        setTimeout(() => {
          if (!enabled) audio.suspend();
        }, 1400);
      return enabled;
    },
    update(distance) {
      if (enabled) flame.gain.setTargetAtTime(Math.min(0.4, 0.8 / distance), audio.currentTime, 0.3);
    },
  };
}
