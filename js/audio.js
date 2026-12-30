import { $, R, pick, V, renderer, scene, cam, d, tex, noise, M, mesh, box, cyl, instanced, put } from './core.js';

// Audio sintetis ringan: suara mesin, angin, klakson dan melodi orisinal bernuansa Melayu.
let ac, o1, o2, engineGain, wind, music = true, step = 0;
function tone(frequency, start, duration, type, volume) {
  if (!ac) return;
  const oscillator = ac.createOscillator();
  const gain = ac.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(.001, start + duration);
  oscillator.connect(gain).connect(ac.destination);
  oscillator.start(start);
  oscillator.stop(start + duration);
}

for (const id of ['go', 'free-ride']) $(id).addEventListener('click', () => {
  $('start').classList.add('hidden');
  if (ac) return;
  ac = new AudioContext();
  engineGain = ac.createGain(); engineGain.gain.value = .045;
  const lowpass = ac.createBiquadFilter(); lowpass.frequency.value = 720;
  lowpass.connect(engineGain).connect(ac.destination);
  [o1, o2] = ['sawtooth', 'square'].map(type => {
    const oscillator = ac.createOscillator();
    oscillator.type = type; oscillator.connect(lowpass); oscillator.start();
    return oscillator;
  });
  const buffer = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = R(1, -1);
  const source = ac.createBufferSource(); source.buffer = buffer; source.loop = true;
  const filter = ac.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = 600;
  wind = ac.createGain(); wind.gain.value = 0;
  source.connect(filter).connect(wind).connect(ac.destination); source.start();
  setInterval(() => {
    if (!music || document.hidden || !ac) return;
    const t = ac.currentTime, s = step++;
    if (s % 8 === 0) tone([110, 147, 165, 147][(s / 8) % 4], t, 1.8, 'sine', .12);
    if (s % 4 === 0 || s % 8 === 3) tone(70, t, .18, 'sine', .2);
    if (Math.random() < .6) tone(pick([440, 494, 554, 659, 740, 880]), t, .6, 'triangle', .05);
  }, 240);
});

export function horn() {
  if (!ac) return;
  tone(415, ac.currentTime, .45, 'square', .1);
  tone(520, ac.currentTime, .45, 'square', .08);
}
export function toggleMusic() { music = !music; }
export function engine(speed, gas, wet) {
  if (!ac || !engineGain) return;
  const s = Math.abs(speed);
  const gear = Math.min(4, s / 7 | 0);
  const frequency = 45 + (s - gear * 7) * 11 + gear * 9 + (gas > 0 ? 12 : 0);
  o1.frequency.setTargetAtTime(frequency, ac.currentTime, .05);
  o2.frequency.setTargetAtTime(frequency * .5, ac.currentTime, .05);
  engineGain.gain.value = gas > 0 ? .08 : .045;
  wind.gain.value = s * .002 + wet * .06;
}
