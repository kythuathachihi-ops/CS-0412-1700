import { buildStreetCar } from './vehicles.js';

const between = (min, max) => min + Math.random() * (max - min);

export function createHchStreet(parent, buildWalker) {
  const walkers = [];
  const shirts = ['#e3b24e', '#547e93', '#bb7056', '#79987a', '#8a7395', '#dfc69e'];
  for (let i = 0; i < shirts.length; i++) {
    const mesh = buildWalker({
      shirt: shirts[i], pants: i % 2 ? '#414a54' : '#625647',
      skin: i % 2 ? '#c99474' : '#dbad89', hat: ['cap', 'hair', 'nonla'][i % 3],
    });
    const pavement = i % 2 ? 34.1 : 18.95;
    mesh.group.position.set(-30 + i * 12, 0.085, pavement);
    parent.add(mesh.group);
    walkers.push({ mesh, pavement, speed: between(0.95, 1.45), phase: between(0, 6),
      targetX: null, targetZ: pavement, pause: between(0, 0.9) });
  }

  // One vehicle per lane. Start the next pass beyond the boundary after a random gap.
  const cars = [1, -1].map((direction, i) => {
    const mesh = buildStreetCar(parent, { k: 'street_car', variant: i ? 'suv' : 'sedan',
      p: [-direction * 44, 0.025, i ? 27.6 : 23.58], r: [0, i ? Math.PI : 0, 0],
      c: i ? '#354e60' : '#b7c7d0' });
    return { mesh, direction, speed: between(4.6, 7), delay: between(0.2, 3) };
  });

  function update(dt) {
    for (const car of cars) {
      if (car.delay > 0) {
        car.delay -= dt;
        continue;
      }
      car.mesh.position.x += car.direction * car.speed * dt;
      if (car.direction * car.mesh.position.x > 44) {
        car.mesh.position.x = -car.direction * 44;
        car.delay = between(2, 8);
        car.speed = between(4.6, 7);
      }
    }
    for (const w of walkers) {
      const { group, legL, legR, armL, armR } = w.mesh;
      if (w.pause > 0) {
        w.pause -= dt;
        legL.rotation.x = legR.rotation.x = armL.rotation.x = armR.rotation.x = 0;
        continue;
      }
      if (w.targetX === null) {
        const x = group.position.x;
        const direction = x > 23 ? -1 : x < -23 ? 1 : Math.random() < 0.5 ? -1 : 1;
        w.targetX = Math.max(-36, Math.min(36, x + direction * between(5, 16)));
        w.targetZ = w.pavement + between(-0.22, 0.22);
      }
      const dx = w.targetX - group.position.x;
      const dz = w.targetZ - group.position.z;
      const distance = Math.hypot(dx, dz);
      if (distance < 0.05) {
        w.targetX = null;
        w.pause = between(0.15, 1.5);
        continue;
      }
      const fraction = Math.min(1, dt * w.speed / distance);
      group.position.x += dx * fraction;
      group.position.z += dz * fraction;
      group.rotation.y = Math.atan2(-dx, -dz);
      w.phase += 6 * w.speed * dt;
      const swing = Math.sin(w.phase);
      legL.rotation.x = 0.4 * swing;
      legR.rotation.x = -0.4 * swing;
      armL.rotation.x = -0.27 * swing;
      armR.rotation.x = 0.27 * swing;
    }
  }
  function dispose() {
    // Geometry and mesh materials are released by AmbientLifeSystem.disposeGroup.
    for (const car of cars) {
      for (const texture of car.mesh.userData.ownedTextures || []) texture.dispose();
    }
  }
  return { update, dispose };
}
