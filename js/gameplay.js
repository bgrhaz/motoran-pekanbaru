import * as THREE from 'three';
import { $, scene, M, box, cyl } from './core.js';

const SAVE_KEY = 'motoran-pekanbaru-career-v1';
const START_CASH = 35000;
const START_FUEL = 82;
const FUEL_PRICE = 250; // Rupiah per 1% fuel.

const missions = [
  {
    name: 'Bundaran Tugu Zapin',
    short: 'Tugu Zapin',
    x: 0, z: -10,
    reward: 7500,
    description: 'Antarkan paket kuliner ke pusat Kota Pekanbaru.'
  },
  {
    name: 'Kawasan Masjid Agung An-Nur',
    short: 'An-Nur',
    x: 80, z: -80,
    reward: 9500,
    description: 'Antarkan pesanan warga ke kawasan Masjid Agung An-Nur.'
  },
  {
    name: 'Perpustakaan Soeman H.S.',
    short: 'Perpustakaan',
    x: -80, z: -80,
    reward: 11000,
    description: 'Bawa dokumen penting menuju Perpustakaan Soeman H.S.'
  },
  {
    name: 'Jembatan Siak',
    short: 'Jembatan Siak',
    x: 0, z: -430,
    reward: 16000,
    description: 'Selesaikan perjalanan lintas kota menuju Jembatan Siak.'
  }
];

const stations = [
  { name: 'SPBU Sudirman', x: 12, z: -160 },
  { name: 'SPBU Gajah Mada', x: -12, z: -320 },
  { name: 'SPBU Harapan Raya', x: 92, z: 80 }
];

function loadProgress() {
  const fallback = { cash: START_CASH, fuel: START_FUEL, missionIndex: 0, distanceKm: 0 };
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (!saved || typeof saved !== 'object') return fallback;
    return {
      cash: Number.isFinite(saved.cash) ? Math.max(0, saved.cash) : fallback.cash,
      fuel: Number.isFinite(saved.fuel) ? THREE.MathUtils.clamp(saved.fuel, 0, 100) : fallback.fuel,
      missionIndex: Number.isInteger(saved.missionIndex) ? THREE.MathUtils.clamp(saved.missionIndex, 0, missions.length) : 0,
      distanceKm: Number.isFinite(saved.distanceKm) ? Math.max(0, saved.distanceKm) : 0
    };
  } catch {
    return fallback;
  }
}

function formatMoney(value) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Math.round(value));
}

function createStation(station) {
  const group = new THREE.Group();
  group.position.set(station.x, 0, station.z);
  const concrete = M(0x59615e, { roughness: .92 });
  const roofMat = M(0xe7e4d8, { roughness: .54, metalness: .12 });
  const green = M(0x087b52, { roughness: .45, metalness: .12 });
  const red = M(0xc83b32, { roughness: .48 });
  const white = M(0xf0eee5, { roughness: .48 });
  const black = M(0x1a2424, { roughness: .55 });
  box(7.2, .18, 6.2, concrete, 0, .09, 0, group);
  box(7.6, .38, 6.5, roofMat, 0, 3.55, 0, group);
  box(7.6, .16, 6.5, green, 0, 3.82, 0, group);
  for (const x of [-3.25, 3.25]) {
    for (const z of [-2.65, 2.65]) box(.18, 3.45, .18, white, x, 1.78, z, group);
  }
  for (const x of [-1.55, 1.55]) {
    box(.92, 1.28, .78, white, x, .82, .35, group);
    box(.94, .2, .8, red, x, 1.54, .35, group);
    box(.57, .27, .045, black, x, 1.08, .755, group);
    box(.14, .36, .1, green, x + .31, .98, .82, group);
    cyl(.055, .055, .18, black, x + .31, .78, .82, group, 10).rotation.x = Math.PI / 2;
  }
  box(3.6, .95, .18, green, 0, 4.55, -2.95, group);
  box(2.8, .12, .19, white, 0, 4.55, -2.83, group);
  scene.add(group);
  return group;
}

export function createGameplay() {
  const progress = loadProgress();
  let mode = 'career';
  let activeStation = null;
  let elapsed = 0;
  let uiTimer = 0;
  let saveTimer = 0;
  let collisionCooldown = 0;
  let toastTimer = 0;
  let marker = null;
  let markerRing = null;
  let latestSpeed = 0;
  stations.forEach(createStation);

  const markerMaterial = new THREE.MeshStandardMaterial({
    color: 0xffca68,
    emissive: 0xffa52c,
    emissiveIntensity: 1.25,
    metalness: .18,
    roughness: .28
  });
  const beamMaterial = new THREE.MeshBasicMaterial({ color: 0xffc45f, transparent: true, opacity: .19, depthWrite: false });
  const arrowMaterial = new THREE.MeshStandardMaterial({ color: 0xffedbd, emissive: 0xe7a641, emissiveIntensity: .7, roughness: .34 });
  function removeMarker() {
    if (marker) {
      scene.remove(marker);
      marker.traverse(object => {
        if (object.geometry) object.geometry.dispose();
      });
      marker = null;
      markerRing = null;
    }
  }
  function updateMarker() {
    removeMarker();
    if (mode !== 'career' || progress.missionIndex >= missions.length) return;
    const mission = missions[progress.missionIndex];
    marker = new THREE.Group();
    marker.position.set(mission.x, .08, mission.z);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(5.2, .22, 10, 44), markerMaterial);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = .18;
    ring.castShadow = false;
    marker.add(ring);
    markerRing = ring;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, 7, 10, 1, true), beamMaterial);
    beam.position.y = 3.8;
    marker.add(beam);
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(.7, 1.25, 5), arrowMaterial);
    arrow.position.y = 7.8;
    marker.add(arrow);
    scene.add(marker);
  }

  function save() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(progress)); } catch { /* Storage may be unavailable in private browsing. */ }
  }

  function toast(message, duration = 3.2) {
    toastTimer = duration;
    const el = $('game-toast');
    if (el) {
      el.textContent = message;
      el.classList.add('visible');
    }
  }

  function currentMission() {
    return mode === 'career' ? missions[progress.missionIndex] || null : null;
  }

  function getTarget() {
    const mission = currentMission();
    return mission ? { x: mission.x, z: mission.z, name: mission.name } : null;
  }

  function start(nextMode = 'career') {
    mode = nextMode === 'free' ? 'free' : 'career';
    updateMarker();
    $('career-panel')?.classList.remove('hidden');
    $('game-toast')?.classList.remove('visible');
    toast(mode === 'career' ? 'Misi dimulai. Ikuti penanda emas di peta.' : 'Mode jelajah bebas dimulai. Nikmati perjalanan!');
    renderUI(null, 0);
  }

  function completeMission() {
    const mission = currentMission();
    if (!mission) return;
    const parkingBonus = Math.abs(latestSpeed) <= 2.2 ? 1500 : 0;
    const totalReward = mission.reward + parkingBonus;
    progress.cash += totalReward;
    progress.missionIndex += 1;
    save();
    updateMarker();
    const bonusText = parkingBonus ? ` termasuk bonus parkir aman ${formatMoney(parkingBonus)}` : '';
    if (progress.missionIndex >= missions.length) {
      toast(`MISI SELESAI! +${formatMoney(totalReward)}${bonusText}. Semua rute utama dituntaskan!`, 6);
    } else {
      toast(`Paket terkirim! +${formatMoney(totalReward)}${bonusText}. Misi berikutnya terbuka.`, 5);
    }
    renderUI(null, 0);
  }

  function refuel(speed = 0) {
    if (!activeStation) {
      toast('Datangi area SPBU untuk mengisi bensin.');
      return false;
    }
    if (Math.abs(speed) > 2.5) {
      toast('Berhenti terlebih dahulu sebelum mengisi bensin.');
      return false;
    }
    if (progress.fuel >= 99.8) {
      toast('Tangki bensin sudah penuh.');
      return false;
    }
    const affordablePercent = progress.cash / FUEL_PRICE;
    const amount = Math.min(100 - progress.fuel, affordablePercent);
    if (amount < .5) {
      toast('Uang tidak cukup untuk membeli bensin. Selesaikan misi untuk mendapat uang.');
      return false;
    }
    const cost = Math.ceil(amount * FUEL_PRICE);
    progress.fuel = Math.min(100, progress.fuel + amount);
    progress.cash = Math.max(0, progress.cash - cost);
    save();
    toast(`Bensin bertambah ${amount.toFixed(0)}%. Biaya ${formatMoney(cost)}.`);
    renderUI(null, 0);
    return true;
  }

  function reportCollision() {
    if (collisionCooldown > 0) return;
    collisionCooldown = 2.8;
    const fine = Math.min(750, progress.cash);
    progress.cash -= fine;
    save();
    toast(`Benturan dengan kendaraan! Biaya perbaikan ${formatMoney(fine)}.`, 3.5);
  }

  function getPowerFactor() {
    return progress.fuel > .1 ? 1 : .12;
  }

  function update(dt, position, speed, throttle) {
    elapsed += dt;
    latestSpeed = speed;
    collisionCooldown = Math.max(0, collisionCooldown - dt);
    toastTimer = Math.max(0, toastTimer - dt);
    const toastEl = $('game-toast');
    if (toastEl && toastTimer <= 0) toastEl.classList.remove('visible');

    if (dt > 0 && Math.abs(throttle) > .05 && Math.abs(speed) > .5 && progress.fuel > 0) {
      // Consumption is distance-based, so fuel use is predictable at different frame rates.
      progress.fuel = Math.max(0, progress.fuel - Math.abs(speed) * dt * .006);
    }
    if (dt > 0 && Math.abs(speed) > .5) {
      progress.distanceKm += Math.abs(speed) * dt / 1000;
    }
    if (dt > 0) {
      saveTimer += dt;
      if (saveTimer >= 5) {
        saveTimer = 0;
        save();
      }
    }

    activeStation = null;
    let nearest = Infinity;
    for (const station of stations) {
      const distance = Math.hypot(position.x - station.x, position.z - station.z);
      if (distance < nearest) { nearest = distance; activeStation = distance <= 10.5 ? station : null; }
    }

    const mission = currentMission();
    let missionDistance = null;
    if (mission) {
      missionDistance = Math.hypot(position.x - mission.x, position.z - mission.z);
      if (dt > 0 && missionDistance <= 10.5) {
        if (Math.abs(speed) <= 8) completeMission();
        else if (toastTimer <= 0) toast('Kurangi kecepatan untuk menyelesaikan pengantaran.', 1.1);
      }
    }

    if (marker) {
      markerRing.rotation.z = Math.sin(elapsed * 1.8) * .06;
      markerRing.material.emissiveIntensity = 1.05 + Math.sin(elapsed * 3.2) * .35;
      marker.children[1].material.opacity = .13 + (Math.sin(elapsed * 2.2) + 1) * .045;
    }

    uiTimer += dt;
    if (uiTimer >= .12 || dt === 0) {
      uiTimer = 0;
      renderUI(missionDistance, speed);
    }
    if (progress.fuel <= .1 && dt > 0 && throttle > .05 && toastTimer <= 0) {
      toast('Bensin hampir habis! Cari SPBU terdekat.', 2.5);
    }
  }

  function renderUI(missionDistance, speed = 0) {
    const cashEl = $('cash-value');
    const fuelEl = $('fuel-value');
    const fuelBar = $('fuel-fill');
    const missionName = $('mission-name');
    const missionDesc = $('mission-description');
    const missionDistanceEl = $('mission-distance');
    const rewardEl = $('mission-reward');
    const kickerLabel = $('mission-kicker-label');
    const modeEl = $('career-mode');
    const serviceBtn = $('refuel-btn');
    const odometer = $('odometer-value');
    if (cashEl) cashEl.textContent = formatMoney(progress.cash);
    if (fuelEl) fuelEl.textContent = `${Math.ceil(progress.fuel)}%`;
    if (fuelBar) {
      fuelBar.style.width = `${progress.fuel}%`;
      fuelBar.classList.toggle('low', progress.fuel < 22);
    }
    if (odometer) odometer.textContent = `${progress.distanceKm.toFixed(1)} km`;
    if (modeEl) modeEl.textContent = mode === 'career' ? 'MODE MISI' : 'JELAJAH BEBAS';
    const mission = currentMission();
    if (kickerLabel) kickerLabel.textContent = mission ? 'MISI AKTIF' : (mode === 'free' ? 'JELAJAH BEBAS' : 'PROGRES SELESAI');
    if (missionName) missionName.textContent = mission ? mission.name : (mode === 'career' ? 'Semua misi selesai!' : 'Jelajahi Kota Pekanbaru');
    if (missionDesc) missionDesc.textContent = mission ? mission.description : (mode === 'career' ? 'Seluruh rute utama berhasil kamu selesaikan. Bebas menjelajahi kota!' : 'Tidak ada target wajib. Berkendara ke mana pun kamu suka.');
    if (missionDistanceEl) {
      if (!mission) missionDistanceEl.textContent = '—';
      else if (missionDistance != null) missionDistanceEl.textContent = missionDistance < 1000 ? `${Math.round(missionDistance)} m` : `${(missionDistance / 1000).toFixed(2)} km`;
      else missionDistanceEl.textContent = 'Menghitung…';
    }
    if (rewardEl) rewardEl.textContent = mission ? formatMoney(mission.reward) : '—';
    if (serviceBtn) {
      serviceBtn.classList.toggle('hidden', !activeStation);
      serviceBtn.disabled = !activeStation || progress.fuel >= 99.8 || Math.abs(speed) > 2.5 || progress.cash < FUEL_PRICE;
      serviceBtn.textContent = activeStation ? `ISI BENSIN · ${formatMoney(Math.ceil((100 - progress.fuel) * FUEL_PRICE))}` : 'ISI BENSIN';
      if (activeStation && Math.abs(speed) <= 2.5 && progress.fuel < 99.8) serviceBtn.textContent = `ISI BENSIN · E`;
    }
  }

  $('refuel-btn')?.addEventListener('click', () => refuel(latestSpeed));
  window.addEventListener('pagehide', save);

  updateMarker();
  renderUI(null, 0);

  return {
    start,
    update,
    refuel,
    reportCollision,
    getPowerFactor,
    getTarget,
    getStations: () => stations,
    getFuel: () => progress.fuel,
    getMode: () => mode
  };
}
