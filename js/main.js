import * as THREE from 'three';
import { $, R, pick, V, renderer, scene, cam, d, tex, noise, M, mesh, box, cyl, instanced, put } from './core.js';
import { walls, bulb, asphalt } from './city.js';
import { traffic, player } from './vehicles.js';
import { updatePeople } from './people.js';
import { sunDir, U, skyMat, sky, sun, hemi, lampu, rain } from './sky.js';
import { rt, P, pScene, pCam, quality, cycleQuality } from './post.js';
import { horn, toggleMusic, engine } from './audio.js';
import { createGameplay } from './gameplay.js';

const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
envScene.add(new THREE.Mesh(sky.geometry, skyMat));
let env, time = 0, wet = 0, view = 0;
const TIMES = [
  ['Sore', [.6, .22, .75], 0x2c5d9b, 0xf0a667, 0xffb066, 3.2, .8, 0],
  ['Siang', [.35, .85, .4], 0x2a72cc, 0xb8d4e8, 0xfff4e0, 3, 1, 0],
  ['Malam', [-.3, .5, .6], 0x02050f, 0x141c33, 0x7f9cff, .35, .25, 1.6]
];
function setTime(i) {
  const [, s, top, hor, col, sunIntensity, hemiIntensity, night] = TIMES[time = i];
  sunDir.set(...s).normalize();
  U.top.value.set(top);
  U.hor.value.set(hor);
  P.fog.value.set(hor);
  sun.color.set(col);
  sun.intensity = sunIntensity;
  hemi.intensity = hemiIntensity;
  walls.forEach(m => { m.emissiveIntensity = night * .45; });
  bulb.emissiveIntensity = night * 5;
  lampu.intensity = night * 34;
  env?.dispose();
  env = pmrem.fromScene(envScene, 0, .1, 2000);
  scene.environment = env.texture;
  scene.environmentIntensity = 1.35;
}
setTime(0);

const key = Object.create(null);
let paused = true;
let started = false;
let gameplay = null;
function pauseGame(value = !paused) {
  if (!started) return;
  paused = value;
  $('pause').classList.toggle('hidden', !paused);
  $('pause-btn').textContent = paused ? 'Lanjutkan' : 'Jeda';
  if (paused) {
    for (const k in key) key[k] = 0;
    engine(0, 0, wet);
  }
}
function beginRide(mode = 'career') {
  started = true;
  paused = false;
  $('start').classList.add('hidden');
  gameplay?.start(mode);
}
$('go').addEventListener('click', () => beginRide('career'));
$('free-ride').addEventListener('click', () => beginRide('free'));
$('resume').addEventListener('click', () => pauseGame(false));
$('pause-btn').addEventListener('click', () => pauseGame());
$('cam-btn').addEventListener('click', () => { view = (view + 1) % 3; });
$('time-btn').addEventListener('click', () => setTime((time + 1) % 3));
$('weather-btn').addEventListener('click', () => { wet = 1 - wet; });
$('horn-btn').addEventListener('click', () => horn());
$('restart-hint').addEventListener('click', () => {
  pos.set(3.5, 0, -120); h = 0; v = 0;
  pauseGame(false);
});

onkeydown = e => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'Escape') { pauseGame(); return; }
  if (e.code === 'KeyT') setTime((time + 1) % 3);
  if (e.code === 'KeyR') wet = 1 - wet;
  if (e.code === 'KeyC') view = (view + 1) % 3;
  if (e.code === 'KeyM') toggleMusic();
  if (e.code === 'KeyQ') cycleQuality();
  if (e.code === 'KeyH') horn();
  if (e.code === 'KeyE') gameplay?.refuel(v);
  key[e.code] = 1;
};
onkeyup = e => { key[e.code] = 0; };
onblur = () => { for (const k in key) key[k] = 0; };

// Touch controls mirror the keyboard and are only shown on smaller screens.
document.querySelectorAll('[data-key]').forEach(button => {
  const code = button.dataset.key;
  const release = e => { e.preventDefault(); key[code] = 0; button.classList.remove('pressed'); };
  button.addEventListener('pointerdown', e => {
    e.preventDefault();
    button.setPointerCapture?.(e.pointerId);
    key[code] = 1;
    button.classList.add('pressed');
  });
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
  button.addEventListener('lostpointercapture', release);
});

// Driving model with progressive acceleration, braking, traction and a restrained lean.
const pos = V(3.5, 0, -120), camPos = V(3.5, 3, -127), look = V();
let h = 0, v = 0, lean = 0, last = performance.now(), first = true, fps = 60;
gameplay = createGameplay();
const off = a => Math.abs(a - 80 * Math.round(a / 80));
const bridgeLane = (x, z) => Math.abs(x) < 11.5 && z < -392 && z > -555;
const blocked = (x, z) => (off(x) > 10.5 && off(z) > 10.5) || Math.hypot(x, z) < 4.1 || Math.abs(x) > 405 || (Math.abs(z) > 405 && !bridgeLane(x, z));
const mm = $('map').getContext('2d');
const forward = V(), desiredCam = V(), targetLook = V();
const landmarks = [
  [0, 0, 'Tugu Zapin'],
  [40, -40, 'Masjid Agung An-Nur'],
  [-40, -40, 'Perpustakaan Soeman H.S.'],
  [0, -470, 'Jembatan Siak']
];
function currentPlace() {
  for (const [x, z, name] of landmarks) if (Math.hypot(pos.x - x, pos.z - z) < (z < -400 ? 55 : 34)) return name;
  if (Math.abs(pos.x) < 14) return 'Jalan Jenderal Sudirman';
  if (Math.abs(pos.z) < 14) return 'Jalan Gajah Mada';
  return 'Kota Pekanbaru';
}
function drawMap() {
  const w = mm.canvas.width, hh = mm.canvas.height;
  mm.clearRect(0, 0, w, hh);
  mm.fillStyle = '#152e32'; mm.fillRect(0, 0, w, hh);
  mm.save();
  mm.translate(w / 2, hh / 2);
  mm.rotate(h - Math.PI); // heading-up: arah maju selalu ke atas
  const scaleMap = w / 320;
  const X = x => (x - pos.x) * scaleMap;
  const Z = z => (z - pos.z) * scaleMap;
  mm.lineCap = 'round';
  mm.strokeStyle = '#5d6868'; mm.lineWidth = 8;
  for (let i = -5; i <= 5; i++) {
    mm.beginPath(); mm.moveTo(X(i * 80), Z(-405)); mm.lineTo(X(i * 80), Z(405)); mm.stroke();
    mm.beginPath(); mm.moveTo(X(-405), Z(i * 80)); mm.lineTo(X(405), Z(i * 80)); mm.stroke();
  }
  mm.strokeStyle = '#d1b66b'; mm.lineWidth = 1.5; mm.setLineDash([5, 7]);
  for (let i = -5; i <= 5; i++) {
    mm.beginPath(); mm.moveTo(X(i * 80), Z(-405)); mm.lineTo(X(i * 80), Z(405)); mm.stroke();
    mm.beginPath(); mm.moveTo(X(-405), Z(i * 80)); mm.lineTo(X(405), Z(i * 80)); mm.stroke();
  }
  mm.setLineDash([]);
  mm.strokeStyle = '#347a8a'; mm.lineWidth = 13;
  mm.beginPath(); mm.moveTo(X(-420), Z(-470)); mm.lineTo(X(420), Z(-470)); mm.stroke();
  mm.strokeStyle = '#b45b49'; mm.lineWidth = 3;
  mm.beginPath(); mm.moveTo(X(0), Z(-545)); mm.lineTo(X(0), Z(-395)); mm.stroke();
  mm.fillStyle = '#4a9a82';
  for (const [x, z] of landmarks.slice(0, 3)) {
    mm.beginPath(); mm.arc(X(x), Z(z), 5, 0, Math.PI * 2); mm.fill();
  }
  for (const station of gameplay.getStations()) {
    mm.fillStyle = '#66cda4';
    mm.fillRect(X(station.x) - 3, Z(station.z) - 3, 6, 6);
  }
  const target = gameplay.getTarget();
  if (target) {
    mm.strokeStyle = '#ffd16a'; mm.lineWidth = 2; mm.setLineDash([4, 4]);
    mm.beginPath(); mm.moveTo(0, 0); mm.lineTo(X(target.x), Z(target.z)); mm.stroke(); mm.setLineDash([]);
    mm.fillStyle = '#ffd16a'; mm.shadowColor = '#ffd16a'; mm.shadowBlur = 10;
    mm.beginPath(); mm.arc(X(target.x), Z(target.z), 6, 0, Math.PI * 2); mm.fill(); mm.shadowBlur = 0;
  }
  mm.rotate(Math.PI - h);
  mm.shadowColor = '#ffb24d'; mm.shadowBlur = 9;
  mm.fillStyle = '#ffd16a'; mm.beginPath(); mm.moveTo(0, -12); mm.lineTo(8, 8); mm.lineTo(0, 5); mm.lineTo(-8, 8); mm.closePath(); mm.fill();
  mm.restore();
}

function loop(now) {
  const rawDt = Math.min((now - last) / 1000, .05);
  last = now;
  const dt = paused ? 0 : rawDt;
  const T = now / 1000;
  fps += (1 / Math.max(rawDt, .001) - fps) * .045;

  const gas = paused ? 0 : (key.KeyW || key.ArrowUp ? 1 : 0) - (key.KeyS || key.ArrowDown ? 1 : 0);
  const steer = paused ? 0 : (key.KeyA || key.ArrowLeft ? 1 : 0) - (key.KeyD || key.ArrowRight ? 1 : 0);
  const braking = !paused && !!key.Space;
  const fuelPower = gameplay.getPowerFactor();
  const acceleration = (gas < 0 ? 5.5 : 7.8) * fuelPower;
  v += gas * acceleration * dt;
  v -= v * (braking ? 5.8 : .22) * dt;
  v = THREE.MathUtils.clamp(v, -5.5, 34);
  if (paused) v *= Math.exp(-rawDt * 3.8);

  const speedFactor = THREE.MathUtils.clamp(Math.abs(v) / 7, 0, 1);
  h += steer * dt * Math.sign(v || 1) * speedFactor * (1.85 - Math.abs(v) / 39);
  lean += (-steer * Math.min(Math.abs(v) / 28, .46) - lean) * dt * 4.6;
  const nx = pos.x + Math.sin(h) * v * dt;
  const nz = pos.z + Math.cos(h) * v * dt;
  if (!blocked(nx, pos.z)) pos.x = nx; else v *= .84;
  if (!blocked(pos.x, nz)) pos.z = nz; else v *= .84;

  for (const t of traffic) {
    const lane = t.line + (t.axis ? -3.5 : 3.5) * t.dir;
    const x = t.axis ? t.s : lane;
    const z = t.axis ? lane : t.s;
    const gap = Math.hypot(x - pos.x, z - pos.z);
    const ahead = ((t.axis ? pos.x : pos.z) - t.s) * t.dir;
    const waiting = gap < 7 && ahead > 0;
    if (!waiting && !paused) t.s += t.v * t.dir * dt;
    if (t.s > 400) t.s = -400;
    if (t.s < -400) t.s = 400;
    if (gap < 1.65) {
      v *= .86;
      if (!paused) gameplay.reportCollision();
    }
    t.m.visible = gap < [100, 175, 420][quality];
    t.m.position.set(x, 0, z);
    t.m.rotation.y = t.axis ? t.dir * Math.PI / 2 : (t.dir > 0 ? 0 : Math.PI);
  }

  updatePeople(dt, T, pos, quality);
  window.__motoranSpeed = v;
  gameplay.update(dt, pos, v, gas);
  player.position.copy(pos);
  player.rotation.set(0, h, lean);
  player.visible = view !== 1;

  forward.set(Math.sin(h), 0, Math.cos(h));
  desiredCam.copy(pos).addScaledVector(forward, view === 1 ? .15 : view === 2 ? -3.1 : -6.2);
  desiredCam.y = view === 1 ? 1.92 : view === 2 ? 1.15 : 3.05;
  if (view === 2) {
    desiredCam.x += Math.cos(h) * 3.2;
    desiredCam.z -= Math.sin(h) * 3.2;
  }
  camPos.lerp(desiredCam, view === 1 ? 1 : 1 - Math.exp(-rawDt * 5.8));
  cam.position.copy(camPos);
  targetLook.copy(pos).addScaledVector(forward, view === 2 ? .5 : 8.5);
  targetLook.y = view === 1 ? 1.68 : 1.18;
  cam.lookAt(targetLook);
  cam.updateMatrixWorld();

  sky.position.copy(cam.position);
  U.t.value = T;
  sun.position.copy(pos).addScaledVector(sunDir, 200);
  sun.target.position.copy(pos);
  lampu.position.copy(pos).setY(1.2);
  lampu.target.position.copy(pos).addScaledVector(forward, 12);
  rain.visible = !!wet;
  rain.position.set(pos.x, -(T * 22 % 10), pos.z);
  asphalt.roughness = wet ? .19 : .86;
  P.vp.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  P.inv.value.copy(P.vp.value).invert();
  P.eye.value.copy(cam.position);
  if (first) { P.prev.value.copy(P.vp.value); first = false; }
  const sunScreen = cam.position.clone().addScaledVector(sunDir, 500);
  const front = sunScreen.clone().applyMatrix4(cam.matrixWorldInverse).z < 0;
  sunScreen.project(cam);
  P.sun2.value.set(sunScreen.x * .5 + .5, sunScreen.y * .5 + .5, front && time < 2 ? 1 : -1);
  P.wet.value = wet;

  renderer.setRenderTarget(rt);
  renderer.render(scene, cam);
  renderer.setRenderTarget(null);
  renderer.render(pScene, pCam);
  P.prev.value.copy(P.vp.value);
  engine(v, gas, wet);

  const place = currentPlace();
  $('spd').textContent = String(Math.abs(v * 3.6) | 0).padStart(2, '0');
  $('place-name').textContent = place;
  $('time-label').textContent = TIMES[time][0];
  $('weather-label').textContent = wet ? 'Hujan' : 'Cerah';
  $('view-label').textContent = ['Kejar', 'Kokpit', 'Samping'][view];
  $('quality-label').textContent = ['Hemat', 'Tinggi', 'Ultra'][quality];
  $('rpm-fill').style.transform = `scaleX(${Math.min(1, Math.abs(v) / 34)})`;
  $('speed-note').textContent = v < -.1 ? 'MUNDUR' : braking ? 'PENGEREMAN' : gas > 0 ? 'AKSELERASI' : 'JALAN SANTAI';
  $('info').textContent = `${fps | 0} FPS  •  bensin ${Math.ceil(gameplay.getFuel())}%  •  ${wet ? 'permukaan basah' : 'cuaca cerah'}  •  ${['hemat', 'tinggi', 'ultra'][quality]}`;
  drawMap();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
