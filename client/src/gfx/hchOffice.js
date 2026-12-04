import * as THREE from 'three';

// Seat centres and orientations are local to the matching furniture variant.
// One row of office desks seats two salespeople. Both desk rows are populated.
const seats = {
  reception_desk: [[-0.45, -0.78, 0.15, 'reception', 'female']],
  service_desk: [[-1.63, -0.86, -0.12, 'service', 'male']],
  meeting_table: [[-1.85, 1.34, Math.PI + 0.14, 'meeting', 'male']],
  inspect_table: [[0.35, 1.06, Math.PI + 0.25, 'warehouse', 'female']],
  office_desk: [[-1.64, 0.94, Math.PI - 0.01, 'sales', 'male'],
    [1.64, -0.94, 0.29, 'sales', 'female']],
  exec_desk: [[0, -0.92, -0.08, 'director', 'male']],
};

export function createOfficeOccupants(parent, map) {
  const actors = [];
  const sphere = new THREE.SphereGeometry(1, 12, 9);
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const materials = new Map();
  function piece(group, geometry, color, x, y, z, w, h, d) {
    if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({color, roughness: 0.83}));
    const mesh = new THREE.Mesh(geometry, materials.get(color));
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    group.add(mesh);
    return mesh;
  }
  function pivot(group, x, y, z) {
    const joint = new THREE.Group();
    joint.position.set(x, y, z);
    group.add(joint);
    return joint;
  }

  for (const item of map.decor) {
    if (item.k !== 'hch_furniture' || !seats[item.variant]) continue;
    const anchor = pivot(parent, ...item.p);
    anchor.rotation.y = item.r?.[1] ?? item.ry ?? 0;
    for (const [x,z,yaw,role,gender] of seats[item.variant]) {
      const root = pivot(anchor, x, 0, z);
      root.rotation.y = yaw;
      const female = gender === 'female';
      const skin = ['#c89172','#dcac8a','#cfa084'][actors.length % 3];
      const hair = actors.length % 3 === 1 ? '#44302a' : '#241f20';
      const jacket = role === 'director' ? '#263345' : role === 'warehouse' ? '#687657' : '#1b65a3';
      const trousers = '#2b3544';
      for (const side of [-1,1]) {
        const lx = side * 0.104;
        piece(root,sphere,trousers,lx,0.535,0.105,0.105,0.09,0.205);
        piece(root,sphere,trousers,lx,0.31,0.245,0.082,0.205,0.084);
        piece(root,sphere,'#24262a',lx,0.101,0.292,0.087,0.062,0.14);
      }
      const chest = pivot(root,0,0.61,0);
      piece(chest,sphere,jacket,0,0.17,0,female ? 0.185 : 0.21,0.275,0.138);
      piece(chest,cube,'#eff0e8',0.078,0.245,0.121,0.065,0.038,0.009);
      if (role === 'director') piece(chest,cube,'#93414a',0,0.255,0.135,0.036,0.19,0.015);
      const head = pivot(chest,0,0.448,0);
      piece(head,sphere,skin,0,0.065,0,0.11,0.142,0.105);
      piece(head,sphere,hair,0,0.153,-0.012,0.114,0.071,0.108);
      if (female) piece(head,sphere,hair,0,0.064,-0.10,0.078,0.115,0.078);
      for (const side of [-1,1]) piece(head,sphere,'#393030',side*0.039,0.085,0.097,0.011,0.009,0.007);
      const hands = [];
      for (const side of [-1,1]) {
        const arm = pivot(chest,side*0.174,0.29,0.02);
        piece(arm,sphere,jacket,side*0.025,-0.092,0.024,0.068,0.135,0.071);
        const wrist = pivot(arm,side*0.025,-0.185,0.048);
        piece(wrist,sphere,skin,0,0.003,0.104,0.049,0.046,0.134);
        piece(wrist,sphere,skin,0,0.006,0.228,0.052,0.031,0.064);
        hands.push(wrist);
      }
      actors.push({head,chest,hands,phase:Math.random()*6.28,timer:0,look:0,pose:0});
    }
  }
  return {
    update(dt) {
      for (const a of actors) {
        a.phase += dt;
        a.timer -= dt;
        if (a.timer <= 0) {
          a.timer = 1.6 + Math.random()*4.8;
          a.pose = Math.floor(Math.random()*3);
          a.look = (Math.random()-0.5)*(a.pose === 2 ? 1.1 : 0.35);
        }
        const blend = 1-Math.exp(-4*dt);
        a.head.rotation.y += (a.look-a.head.rotation.y)*blend;
        a.head.rotation.x += ((a.pose === 1 ? 0.18 : 0.03)-a.head.rotation.x)*blend;
        a.chest.rotation.x = 0.045 + 0.018*Math.sin(a.phase*1.8);
        for (let i=0;i<2;i++) {
          const goal = a.pose === 0 ? Math.sin(a.phase*6+i*2)*0.11 : a.pose === 2 && i===0 ? -0.42 : -0.035;
          a.hands[i].rotation.x += (goal-a.hands[i].rotation.x)*blend;
        }
      }
    },
  };
}
