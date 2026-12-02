'use strict';
/* =========================================================
   アップグレード機械（セーフルーム。upgrades.js の後に読む）

   画面の流れ
     HOME ─ 1.アイテム購入 ─ 1.チップ購入 / 2.改造パーツ購入 ─ 一覧 ─ 購入確認（はい／いいえ）→ 購入完了 → 一覧へ
          └ 2.アイテム付け替え ─ 身体改造（チップとパーツを同じ画面で付ける・外す・入れ替える）
   ・画面が変わるときはカメラを切り替える（補間しない）。一覧の選択を動かしてもカメラは動かさない
   ・購入の画面は機械のモニター（3D の板に描いた CanvasTexture）。XP は右上、操作ガイドは右下に常に出す
   ・身体改造は本物の 3D の頭。マウスで所持品をドラッグして頭に付け、付いている物を掴んで引き抜く
     （マウスはロックしたまま。画面に仮想カーソルを出し、移動量で動かす）
   ・Esc（マウスのロック解除）でどの画面からでも終了。ドラッグ中なら何も変えずに終わる

   main.js / stage.js から呼ぶ入口：
     buildUpgradeBench(L, p)（stage.js の buildProp）／ openUpgradeBench()（F）
     upgBenchOpen() / upgHidesHands() / upgKeyHook(e) / upgCameraHook(rdt)
     benchMouseDown(e) / benchMouseUp(e) / benchMouseMove(e) / benchUpdate(rdt)（upgrades.js の upgUpdate から）
   ========================================================= */

const BENCH_CFG = {
  fov: 55,                 // 機械を使っているあいだの画角
  pullThreshold: 90,       // 引き抜くのに必要なマウスの移動量(px)。アイテムの removeAnim.threshold を掛ける（軽め）
  pullMaxOffset: 0.045,    // 引き抜く前に頭から浮く最大の距離(m)（抵抗で頭打ちになる）
  pullShakeFrom: 0.7,      // しきい値のこの割合から小刻みに震える
  snapPx: 150,             // パーツの取り付け位置に吸い付く画面上の距離(px)（広め）
  swapPx: 34,              // 付いているチップに重ねたと見なす画面上の距離(px)
  rotSpeed: 2.2,           // A/D の回転(rad/s)
  tiltSpeed: 1.6, tiltMax: 0.75,
  anim: { insert: 0.28, attach: 0.32, back: 0.22, toList: 0.3, pop: 0.12, fallMax: 1.6 },
  fallGravity: 3.2,        // 抜いた物をその場で離したときの落ち方(m/s^2)。画面の外まで落ちたら所持品に戻る
  flashTime: 1.1,          // 「購入完了」の表示(s)
  noteTime: 1.8,
};

const BENCH = { prop: null, open: null };
function upgBenchOpen() { return !!BENCH.open; }
function upgHidesHands() { return !!BENCH.open; }

/* =========================================================
   機械の見た目（stage.js の buildProp から type:'upgradeBench' で呼ばれる）
   台の正面（部屋の内側）が +z。頭の正面も +z を向く
   ========================================================= */
function buildUpgradeBench(L, p) {
  const F = propFrame(L, p), B = L.batches;
  // 台座と床板
  lbox(B.metal, F, -1.1, 1.1, 0, 0.12, -0.8, 0.8, 0x3a3e40);
  lcyl(B.metal, F, 0, 0.12, 0.95, 0, 0.16, 0x585e62, 14);
  lcyl(B.metal, F, 0, 0.95, 1.0, 0, 0.22, 0x6a7074, 14);
  for (let k = 0; k < 3; k++) {          // 頭を固定する爪
    const a = k / 3 * Math.PI * 2;
    lbox(B.metal, F, Math.cos(a) * 0.2 - 0.025, Math.cos(a) * 0.2 + 0.025, 0.98, 1.08, Math.sin(a) * 0.2 - 0.025, Math.sin(a) * 0.2 + 0.025, 0x8a9094);
  }
  // モニターの支柱（頭の右）と計器盤（左）
  lbox(B.metal, F, 0.72, 0.84, 0.12, 1.2, -0.12, 0.0, 0x4a5054);
  lbox(B.metal, F, -1.05, -0.65, 0.12, 1.25, -0.7, -0.4, 0x4c524c);
  addRod(B.metal, F.at(-0.9, 1.1, -0.6), F.at(-0.9, 2.6, -0.95), 0.03, 0x8a6a40);
  addRod(B.metal, F.at(0.78, 1.2, -0.06), F.at(0.78, 2.8, -0.95), 0.025, 0x2a2a2a);
  addRod(B.metal, F.at(-0.3, 0.13, -0.6), F.at(-0.3, 0.13, -0.95), 0.04, 0x2a2a2a);
  addRod(B.metal, F.at(0.2, 0.13, -0.6), F.at(0.2, 0.13, -0.95), 0.03, 0x6a2a24);
  textPlane(L, ['頭部改造装置', 'BK-7'], 'plate', 1.1, 0.4, ...F.at(0, 2.45, -0.92), p.face);
  addSolid(L, F, 2.2, 1.6);

  const g = new THREE.Group();
  g.position.set(F.x, 0, F.z);
  g.rotation.y = F.yaw;
  L.group.add(g);
  // 頭（機械に固定された自分の頭）。headRoot が頭の座標系（前は -z）。A/D で回す
  const headRoot = new THREE.Group();
  headRoot.position.set(0, 1.32, 0);
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.24, 32, 24), upgMat(0xe8e4da));
  sphere.name = 'benchHead';
  headRoot.add(sphere);
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.018, 0.01), new THREE.MeshBasicMaterial({ color: 0x1a1210 }));
    eye.position.set(sx * 0.08, 0.04, -0.236); headRoot.add(eye);
  }
  const neck = new THREE.Mesh(new THREE.CircleGeometry(0.1, 16), new THREE.MeshBasicMaterial({ color: 0x5a1410 }));
  neck.rotation.x = Math.PI / 2; neck.position.y = -0.232; headRoot.add(neck);
  const rig = new THREE.Group(); rig.name = 'benchRig'; headRoot.add(rig);
  // パーツの取り付け位置の印（ドラッグ中のパーツのものだけ光る）
  const markRoot = new THREE.Group(); headRoot.add(markRoot);
  const markers = {};
  for (const it of UPG_ITEMS) {
    if (it.attach !== 'fixed') continue;
    const grp = new THREE.Group(); grp.visible = false;
    for (const s of it.sockets) {
      const pos = new THREE.Vector3().fromArray(it.anchor.pos).add(new THREE.Vector3().fromArray(s));
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.007, 6, 24), new THREE.MeshBasicMaterial({ color: 0x40e0ff, transparent: true, opacity: 0.8, depthTest: false, depthWrite: false }));
      ring.renderOrder = 5;
      ring.position.copy(pos);
      const n = pos.clone().normalize();
      ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      grp.add(ring);
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), new THREE.MeshBasicMaterial({ color: 0x9af4ff, depthTest: false }));
      dot.renderOrder = 5; dot.position.copy(pos); grp.add(dot);
    }
    markRoot.add(grp);
    markers[it.id] = grp;
  }
  headRoot.visible = false;              // 使っているときだけ置く（普段は空の台）
  g.add(headRoot);
  // モニター（頭の右。少し内向き）
  const mon = new THREE.Group();
  mon.position.set(0.8, 1.52, 0.02); mon.rotation.y = -0.42;
  const MW = 0.84, MH = 0.525;
  mon.add(new THREE.Mesh(new THREE.BoxGeometry(MW + 0.1, MH + 0.1, 0.12), upgMat(0x2a2c2a)));
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 640;
  const tex = new THREE.CanvasTexture(cv);
  tex.minFilter = THREE.LinearFilter;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(MW, MH), new THREE.MeshBasicMaterial({ map: tex }));
  scr.position.z = 0.061; mon.add(scr);
  g.add(mon);
  // 計器（針が振れる）と警告灯
  const gauges = [];
  for (let k = 0; k < 2; k++) {
    const dial = new THREE.Mesh(new THREE.CircleGeometry(0.08, 18), new THREE.MeshBasicMaterial({ color: 0xe0dccc }));
    dial.position.set(-0.85, 0.95 - k * 0.3, -0.395); g.add(dial);
    const needle = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.07, 0.004), new THREE.MeshBasicMaterial({ color: 0x8a1a10 }));
    needle.geometry.translate(0, 0.03, 0);
    needle.position.set(-0.85, 0.95 - k * 0.3, -0.39); g.add(needle);
    gauges.push(needle);
  }
  const warn = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 10), new THREE.MeshBasicMaterial({ color: 0x5a2410 }));
  warn.position.set(0.8, 1.9, 0.0); g.add(warn);
  // ロボットアーム（左右。飾り）
  const arms = [];
  for (const sx of [-1, 1]) {
    const base = new THREE.Group(); base.position.set(sx * 0.62, 0.12, -0.45); g.add(base);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.3, 10), upgMat(0x8a6a28)); col.position.y = 0.15; base.add(col);
    const shoulder = new THREE.Group(); shoulder.position.y = 0.3; base.add(shoulder);
    const up = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.7, 0.08), upgMat(0xc89a30)); up.position.y = 0.35; shoulder.add(up);
    const elbow = new THREE.Group(); elbow.position.y = 0.7; shoulder.add(elbow);
    const lo = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.55, 0.06), upgMat(0xc89a30)); lo.position.y = 0.275; elbow.add(lo);
    const tip = new THREE.Group(); tip.position.y = 0.55; elbow.add(tip);
    for (const fx of [-1, 1]) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.08, 0.03), upgMat(0x404448)); f.position.set(fx * 0.025, 0.04, 0); tip.add(f); }
    arms.push({ sx, base, shoulder, elbow });
  }
  BENCH.prop = { L, F, g, headRoot, sphere, rig, markers, mon, MW, MH, cv, ctx: cv.getContext('2d'), tex, gauges, warn, arms, face: p.face,
    headWorld: () => headRoot.getWorldPosition(new THREE.Vector3()) };
  UPG.benchProp = BENCH.prop;            // stage.js の会話候補（台の位置）から使う
  benchDrawStandby();
}
function benchDrawStandby() {
  const P = BENCH.prop, c = P.ctx;
  c.fillStyle = '#041008'; c.fillRect(0, 0, 1024, 640);
  c.fillStyle = '#3a8a4a'; c.font = 'bold 44px sans-serif'; c.fillText('BK-7  STANDBY', 60, 110);
  c.font = '28px sans-serif'; c.fillText('頭部を台座に固定してください', 60, 170);
  benchScanlines(c);
  P.tex.needsUpdate = true;
}

/* =========================================================
   HTML（右上の XP・右下の操作ガイド・身体改造の所持品と情報・仮想カーソル）
   ========================================================= */
const benchUi = (() => {
  const root = document.createElement('div');
  root.id = 'bench';
  root.className = 'hidden';
  root.innerHTML =
    '<div id="benchXp"><span>XP</span><b>0</b><i></i></div>' +
    '<div id="benchGuide"></div>' +
    '<div id="benchMod" class="hidden">' +
      '<div id="benchInv"><div class="hd">所持品<small>ドラッグして頭へ</small></div>' +
        '<div class="tabs"><span data-tab="chip">チップ<i></i></span><span data-tab="part">改造パーツ<i></i></span></div><ul></ul></div>' +
      '<div id="benchInfo"></div>' +
      '<div id="benchChipCount"></div>' +
      '<div id="benchMsg"></div>' +
      '<div id="benchCursor"></div>' +
    '</div>';
  document.body.appendChild(root);
  return { root, xp: root.querySelector('#benchXp b'), xpDelta: root.querySelector('#benchXp i'), guide: root.querySelector('#benchGuide'),
    mod: root.querySelector('#benchMod'), inv: root.querySelector('#benchInv'), invList: root.querySelector('#benchInv ul'), tabs: root.querySelectorAll('#benchInv .tabs span'),
    info: root.querySelector('#benchInfo'), chipCount: root.querySelector('#benchChipCount'), msg: root.querySelector('#benchMsg'), cursor: root.querySelector('#benchCursor') };
})();

/* ---------- アイテムの仮画像（形ごとに描き分ける） ---------- */
function benchDrawIcon(c, it, x, y, s) {
  const col = it.icon.color;
  c.save();
  c.translate(x, y); c.scale(s / 100, s / 100);
  c.lineWidth = 4; c.lineJoin = 'round'; c.lineCap = 'round';
  c.fillStyle = '#10161a'; c.fillRect(0, 0, 100, 100);
  c.strokeStyle = 'rgba(160,200,170,0.35)'; c.strokeRect(2, 2, 96, 96);
  const fill = (f) => { c.fillStyle = f; }, stroke = (s2) => { c.strokeStyle = s2; };
  const glow = (r) => { c.shadowColor = col; c.shadowBlur = r; };
  switch (it.icon.shape) {
    case 'tube':
      fill('#3a3430'); c.fillRect(34, 66, 32, 14);
      stroke('#c8b070'); for (const px of [40, 50, 60]) { c.beginPath(); c.moveTo(px, 80); c.lineTo(px, 92); c.stroke(); }
      stroke('rgba(255,230,190,0.8)'); c.beginPath(); c.moveTo(36, 66); c.lineTo(36, 30); c.arc(50, 30, 14, Math.PI, 0); c.lineTo(64, 66); c.stroke();
      glow(18); stroke(col); c.lineWidth = 6; c.beginPath(); c.moveTo(50, 62); c.lineTo(50, 34); c.stroke();
      break;
    case 'dial':
      fill('#2a2a2a'); c.beginPath(); c.arc(50, 52, 34, 0, Math.PI * 2); c.fill();
      stroke('#e0e0d0'); c.lineWidth = 3; for (let k = 0; k < 10; k++) { const a = -Math.PI * 1.25 + k * Math.PI * 1.5 / 9; c.beginPath(); c.moveTo(50 + Math.cos(a) * 30, 52 + Math.sin(a) * 30); c.lineTo(50 + Math.cos(a) * 36, 52 + Math.sin(a) * 36); c.stroke(); }
      fill(col); c.beginPath(); c.arc(50, 52, 22, 0, Math.PI * 2); c.fill();
      stroke('#fff'); c.lineWidth = 5; c.beginPath(); c.moveTo(50, 52); c.lineTo(66, 36); c.stroke();
      break;
    case 'terminal':
      fill('#2e4a6a'); c.fillRect(24, 26, 52, 30);
      stroke('#d0d4d8'); c.lineWidth = 4; for (const px of [34, 50, 66]) { c.beginPath(); c.moveTo(px, 56); c.lineTo(px, 86); c.stroke(); }
      fill('#d8b860'); for (const px of [34, 50, 66]) c.fillRect(px - 4, 16, 8, 10);
      glow(14); fill(col); c.beginPath(); c.arc(68, 34, 5, 0, Math.PI * 2); c.fill();
      fill('rgba(200,40,30,0.8)'); c.shadowBlur = 0; for (const px of [34, 50, 66]) { c.beginPath(); c.arc(px, 88, 3, 0, Math.PI * 2); c.fill(); }
      break;
    case 'lamp':
      fill('#4a4e50'); c.fillRect(26, 64, 48, 16);
      fill('#8a9094'); c.fillRect(32, 58, 36, 8);
      glow(26); fill(col); c.beginPath(); c.arc(50, 58, 20, Math.PI, 0); c.fill();
      c.shadowBlur = 0; fill('rgba(255,255,255,0.6)'); c.beginPath(); c.arc(44, 50, 5, 0, Math.PI * 2); c.fill();
      break;
    case 'toggle':
      fill('#2a2a2a'); c.fillRect(22, 62, 56, 20);
      fill('#ffd040'); c.fillRect(26, 84, 48, 4);
      stroke('#d0d4d8'); c.lineWidth = 6; c.beginPath(); c.moveTo(50, 64); c.lineTo(66, 26); c.stroke();
      glow(12); fill(col); c.beginPath(); c.arc(67, 24, 9, 0, Math.PI * 2); c.fill();
      break;
    case 'vulcan':
      for (const yy of [30, 62]) {
        fill('#4a4e52'); c.fillRect(46, yy, 34, 22);
        stroke('#202224'); c.lineWidth = 4; for (const d of [-6, 0, 6]) { c.beginPath(); c.moveTo(46, yy + 11 + d); c.lineTo(14, yy + 11 + d); c.stroke(); }
        fill('#6a6e72'); c.fillRect(80, yy + 6, 10, 10);
      }
      break;
    case 'beam':
      for (const px of [32, 68]) {
        fill('#3a3a3a'); c.beginPath(); c.arc(px, 50, 16, 0, Math.PI * 2); c.fill();
        glow(20); fill(col); c.beginPath(); c.arc(px, 50, 10, 0, Math.PI * 2); c.fill(); c.shadowBlur = 0;
      }
      stroke('rgba(255,90,50,0.7)'); c.lineWidth = 3; for (const px of [32, 68]) { c.beginPath(); c.moveTo(px, 66); c.lineTo(px + (px < 50 ? -8 : 8), 94); c.stroke(); }
      break;
    case 'jetpack':
      for (const px of [32, 68]) {
        fill('#7a8088'); c.fillRect(px - 11, 22, 22, 46);
        fill('#8a9098'); c.beginPath(); c.arc(px, 22, 11, Math.PI, 0); c.fill();
        fill('#2a2a2a'); c.fillRect(px - 7, 68, 14, 8);
        glow(16); fill('#ffa040'); c.beginPath(); c.moveTo(px - 7, 76); c.lineTo(px + 7, 76); c.lineTo(px, 96); c.closePath(); c.fill(); c.shadowBlur = 0;
      }
      fill('#3a3430'); c.fillRect(20, 40, 60, 8);
      break;
    case 'legs':
      fill('#5a5e64'); c.beginPath(); c.ellipse(50, 30, 26, 10, 0, 0, Math.PI * 2); c.fill();
      stroke('#9aa0a8'); c.lineWidth = 5;
      for (const [hx, kx, fx] of [[32, 18, 12], [44, 36, 30], [56, 64, 70], [68, 82, 88]]) { c.beginPath(); c.moveTo(hx, 36); c.lineTo(kx, 56); c.lineTo(fx, 90); c.stroke(); }
      fill('#40444a'); for (const kx of [18, 36, 64, 82]) { c.beginPath(); c.arc(kx, 56, 5, 0, Math.PI * 2); c.fill(); }
      break;
  }
  c.restore();
}
const _iconCache = {};
function benchIconUrl(id) {
  if (_iconCache[id]) return _iconCache[id];
  const cv = document.createElement('canvas'); cv.width = cv.height = 96;
  benchDrawIcon(cv.getContext('2d'), UPG_ITEM[id], 0, 0, 96);
  return (_iconCache[id] = cv.toDataURL());
}

/* =========================================================
   開く・閉じる
   ========================================================= */
function openUpgradeBench() {
  const P = BENCH.prop;
  if (!P || BENCH.open) return;
  if (state !== S.HUMAN) { stageMsg('アップグレード機械：人間の体で機械の前に立ってください。', 2.6); return; }
  cancelCurrentAction();
  UPG.eHeld = false;
  BENCH.open = {
    screen: 'home', homeIdx: 0, shopIdx: 0, cat: 'chip', listIdx: { chip: 0, part: 0 }, confirmYes: false,
    flash: null, note: null, cam: null, savedFov: camera.fov, drawT: 0, dirty: true,
    xpShown: UPG.save.xp, xpAnim: null,
    mod: null,
  };
  P.headRoot.visible = true;
  P.headRoot.rotation.set(0.12, Math.PI, 0);
  upgBuildRig(P.rig);
  benchUi.root.classList.remove('hidden');
  document.body.classList.add('upg-open');
  upgSfx('open');
  benchGo('home', true);
}
// どの画面からでも終了する。ドラッグ・引き抜きの途中なら何も変えずに元へ戻す（セーブは落とした瞬間にしか変わらない）
function benchClose() {
  const o = BENCH.open, P = BENCH.prop;
  if (!o) return;
  if (o.mod) benchModAbort();
  BENCH.open = null;
  P.headRoot.visible = false;
  for (const id in P.markers) P.markers[id].visible = false;
  benchUi.root.classList.add('hidden');
  benchUi.mod.classList.add('hidden');
  document.body.classList.remove('upg-open');
  camera.fov = o.savedFov; camera.updateProjectionMatrix();
  benchDrawStandby();
}
document.addEventListener('pointerlockchange', () => { if (!locked() && BENCH.open) benchClose(); });

/* =========================================================
   画面とカメラ（画面が変わるときだけ切り替える。補間しない）
   ========================================================= */
const BENCH_SCREENS = {
  home: { path: 'HOME', items: ['アイテム購入', 'アイテム付け替え'] },
  shop: { path: 'HOME ＞ アイテム購入', items: ['チップ購入', '改造パーツ購入'] },
  list: {}, confirm: {}, modify: { path: 'HOME ＞ アイテム付け替え' },
};
function benchListItems(cat) { return UPG_ITEMS.filter((it) => it.category === cat); }
function benchLocal(x, y, z) { return BENCH.prop.g.localToWorld(new THREE.Vector3(x, y, z)); }
// モニターの正面から距離 d（yawOff だけ横から）
function benchMonitorView(fill, yawOff, up) {
  const P = BENCH.prop;
  const vf = BENCH_CFG.fov * Math.PI / 180, aspect = window.innerWidth / Math.max(1, window.innerHeight);
  const hf = 2 * Math.atan(Math.tan(vf / 2) * aspect);
  const d = Math.max((P.MH / 2) / Math.tan(vf / 2), (P.MW / 2) / Math.tan(hf / 2)) / fill;
  const a = P.mon.rotation.y + yawOff;
  const c = P.mon.position;
  return { pos: new THREE.Vector3(c.x + Math.sin(a) * d, c.y + (up || 0), c.z + Math.cos(a) * d), look: c.clone() };
}
function benchCamFor(screen) {
  const o = BENCH.open;
  let v;
  if (screen === 'home') v = { pos: new THREE.Vector3(0.42, 1.6, 1.95), look: new THREE.Vector3(0.4, 1.4, 0) };
  else if (screen === 'shop') { v = benchMonitorView(0.62, 0.32, 0.12); }
  else if (screen === 'list' || screen === 'confirm') v = benchMonitorView(0.8, o.cat === 'chip' ? -0.1 : 0.1, 0);
  else if (screen === 'modify') {
    // 頭を画面の右寄り（左に所持品の欄）に大きく
    const vf = BENCH_CFG.fov * Math.PI / 180;
    const d = 0.42 / Math.tan(vf / 2);
    v = { pos: new THREE.Vector3(0.05, 1.42, d + 0.02), look: new THREE.Vector3(-0.2, 1.33, 0) };
  }
  const pos = benchLocal(v.pos.x, v.pos.y, v.pos.z), look = benchLocal(v.look.x, v.look.y, v.look.z);
  const m = new THREE.Matrix4().lookAt(pos, look, new THREE.Vector3(0, 1, 0));
  return { pos, q: new THREE.Quaternion().setFromRotationMatrix(m), screen };
}
function benchGo(screen, first) {
  const o = BENCH.open;
  const prev = o.screen;
  o.screen = screen;
  o.dirty = true;
  // 購入確認は一覧の上に重ねるだけ（カメラは一覧のまま）
  const camKey = screen === 'confirm' ? 'list' : screen;
  if (first || !o.cam || o.cam.screen !== camKey + ':' + o.cat) {
    o.cam = benchCamFor(camKey);
    o.cam.screen = camKey + ':' + o.cat;
    if (!first) upgSfx('cut');
  }
  upgCameraHook();                       // カメラをすぐ切り替える（このあとの当たり判定も新しい視点で）
  if (screen === 'modify' && prev !== 'modify') benchModEnter();
  if (screen !== 'modify' && prev === 'modify') benchModLeave();
  benchUi.mod.classList.toggle('hidden', screen !== 'modify');
  benchRenderGuide();
}
function upgCameraHook() {
  const o = BENCH.open;
  if (!o || !o.cam) return;
  camera.position.copy(o.cam.pos);
  camera.quaternion.copy(o.cam.q);
  if (Math.abs(camera.fov - BENCH_CFG.fov) > 0.01) { camera.fov = BENCH_CFG.fov; camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld();
}
window.addEventListener('resize', () => { const o = BENCH.open; if (o && o.cam) { const k = o.cam.screen; o.cam = benchCamFor(k.split(':')[0]); o.cam.screen = k; } });

/* ---------- 操作ガイド（右下） ---------- */
const BENCH_GUIDES = {
  home: [['W / S', '選択'], ['F・左クリック', '決定'], ['右クリック', '機械から離れる'], ['Esc', '終了']],
  shop: [['W / S', '選択'], ['F・左クリック', '決定'], ['右クリック', '戻る'], ['Esc', '終了']],
  list: [['W / S', '選択'], ['F・左クリック', '購入'], ['右クリック', '戻る'], ['Esc', '終了']],
  confirm: [['W / S', 'はい／いいえ'], ['F・左クリック', '決定'], ['右クリック', 'いいえ'], ['Esc', '終了']],
  modify: [['ドラッグ', '所持品を頭に付ける'], ['付いた物を掴んで引く', '取り外し'], ['Q / E・タブをクリック', 'チップ／改造パーツ'], ['A / D', '頭を回す'], ['W / S', '頭を傾ける'], ['右クリック', '戻る'], ['Esc', '終了']],
  modDrag: [['頭の上で離す', '装着'], ['付いているチップに重ねる', '入れ替え'], ['所持品の欄で離す', '外す'], ['右クリック', 'キャンセル'], ['A / D', '頭を回す']],
  modDragHead: [['頭の上で離す', '付け直す'], ['付いているチップに重ねる', '入れ替え'], ['ほかの場所で離す', '外す（落ちて所持品へ）'], ['右クリック', '元に戻す'], ['A / D', '頭を回す']],
  modPull: [['そのまま引く', '引き抜く'], ['途中で離す', '元に戻る'], ['右クリック', 'キャンセル']],
};
let _guideKey = '';
function benchRenderGuide() {
  const o = BENCH.open;
  if (!o) return;
  let k = o.screen;
  if (k === 'modify' && o.mod) k = o.mod.pull ? 'modPull' : o.mod.drag ? (o.mod.drag.from === 'head' ? 'modDragHead' : 'modDrag') : 'modify';
  if (k === _guideKey) return;
  _guideKey = k;
  benchUi.guide.innerHTML = BENCH_GUIDES[k].map(([a, b]) => '<div><kbd>' + a + '</kbd><span>' + b + '</span></div>').join('');
}

/* =========================================================
   入力
   ========================================================= */
// main.js の keydown から。機械を開いているあいだは true を返してほかへ回さない
function upgKeyHook(e) {
  const o = BENCH.open;
  if (!o) return false;
  if (e.code === 'Escape') { benchClose(); return true; }
  if (o.screen === 'modify') {
    if (e.code === 'Backspace') benchBack();
    else if (e.code === 'KeyQ' || e.code === 'Digit1') benchSetTab('chip');     // タブ：Q / E（1 / 2）でも切り替え
    else if (e.code === 'KeyE' || e.code === 'Digit2') benchSetTab('part');
    return true;            // A/D・W/S は押しているあいだ benchUpdate で見る
  }
  const up = e.code === 'KeyW' || e.code === 'ArrowUp', down = e.code === 'KeyS' || e.code === 'ArrowDown';
  if (o.screen === 'confirm') {
    if (up || down || e.code === 'KeyA' || e.code === 'KeyD' || e.code === 'ArrowLeft' || e.code === 'ArrowRight') { o.confirmYes = !o.confirmYes; o.dirty = true; upgSfx('move'); }
    else if (e.code === 'KeyF' || e.code === 'Enter' || e.code === 'Space') benchDecide();
    else if (e.code === 'Backspace') benchBack();
    return true;
  }
  if (up) benchMove(-1);
  else if (down) benchMove(1);
  else if (e.code === 'KeyF' || e.code === 'Enter' || e.code === 'Space') benchDecide();
  else if (e.code === 'Backspace') benchBack();
  else if ((e.code === 'Digit1' || e.code === 'Digit2') && (o.screen === 'home' || o.screen === 'shop')) {
    const i = e.code === 'Digit1' ? 0 : 1;
    if (o.screen === 'home') o.homeIdx = i; else o.shopIdx = i;
    benchDecide();
  }
  return true;
}
function benchMove(d) {
  const o = BENCH.open;
  if (o.screen === 'home') o.homeIdx = (o.homeIdx + 2 + d) % 2;
  else if (o.screen === 'shop') o.shopIdx = (o.shopIdx + 2 + d) % 2;
  else if (o.screen === 'list') { const n = benchListItems(o.cat).length; o.listIdx[o.cat] = (o.listIdx[o.cat] + n + d) % n; }
  o.dirty = true;
  upgSfx('move');
}
function benchNote(text, col) { const o = BENCH.open; o.note = { text, col: col || 'ng', t: BENCH_CFG.noteTime }; o.dirty = true; }
function benchDecide() {
  const o = BENCH.open;
  if (o.screen === 'home') { upgSfx('decide'); benchGo(o.homeIdx === 0 ? 'shop' : 'modify'); return; }
  if (o.screen === 'shop') { upgSfx('decide'); o.cat = o.shopIdx === 0 ? 'chip' : 'part'; o.note = null; benchGo('list'); return; }
  if (o.screen === 'list') {
    const it = benchListItems(o.cat)[o.listIdx[o.cat]];
    if (upgOwned(it.id)) { benchNote('購入済みです'); upgSfx('deny'); return; }
    if (UPG.save.xp < it.price) { benchNote('XPが足りません（あと ' + (it.price - UPG.save.xp).toLocaleString() + ' XP）'); upgSfx('deny'); return; }
    o.confirmYes = false;                 // 最初は「いいえ」
    o.note = null;
    upgSfx('decide');
    benchGo('confirm');
    return;
  }
  if (o.screen === 'confirm') {
    const it = benchListItems(o.cat)[o.listIdx[o.cat]];
    if (!o.confirmYes) { upgSfx('back'); benchGo('list'); return; }
    const before = UPG.save.xp;
    const r = upgBuy(it.id);
    if (r === 'ok') {
      o.xpAnim = { from: o.xpShown, to: UPG.save.xp, t: 0 };
      benchUi.xpDelta.textContent = '-' + (before - UPG.save.xp).toLocaleString();
      benchUi.xpDelta.className = 'show';
      o.flash = { text: '購入完了', sub: it.name + ' を所持品に追加しました', t: BENCH_CFG.flashTime };
      upgSfx('buy');
    } else { benchNote(r === 'owned' ? '購入済みです' : 'XPが足りません'); upgSfx('deny'); }
    benchGo('list');                      // 一覧へ戻る（選んでいた位置はそのまま）
  }
}
function benchBack() {
  const o = BENCH.open;
  upgSfx('back');
  if (o.screen === 'home') { benchClose(); return; }
  if (o.screen === 'shop') benchGo('home');
  else if (o.screen === 'list') benchGo('shop');
  else if (o.screen === 'confirm') benchGo('list');
  else if (o.screen === 'modify') benchGo('home');
}
function benchMouseDown(e) {
  const o = BENCH.open;
  if (!o) return;
  if (o.screen === 'modify') { benchModDown(e); return; }
  if (e.button === 0) benchDecide();
  else if (e.button === 2) benchBack();
}
function benchMouseUp(e) {
  const o = BENCH.open;
  if (o && o.screen === 'modify') benchModUp(e);
}
function benchMouseMove(e) {
  const o = BENCH.open;
  if (!o || o.screen !== 'modify' || !o.mod) return;
  const m = o.mod;
  m.cx = Math.max(0, Math.min(window.innerWidth - 1, m.cx + (e.movementX || 0)));
  m.cy = Math.max(0, Math.min(window.innerHeight - 1, m.cy + (e.movementY || 0)));
  benchModMove();
}

/* =========================================================
   モニターの描画（購入の画面）
   ========================================================= */
function benchScanlines(c) {
  c.fillStyle = 'rgba(0,0,0,0.22)';
  for (let y = 0; y < 640; y += 4) c.fillRect(0, y, 1024, 2);
  const gr = c.createRadialGradient(512, 320, 260, 512, 320, 640);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.55)');
  c.fillStyle = gr; c.fillRect(0, 0, 1024, 640);
}
// 日本語を幅で折り返す（文字単位）
function benchWrap(c, text, x, y, w, lh, maxLines) {
  let line = '', n = 0;
  for (const ch of String(text)) {
    if (c.measureText(line + ch).width > w && line) {
      c.fillText(line, x, y + n * lh); n++; line = '';
      if (maxLines && n >= maxLines) return n;
    }
    line += ch;
  }
  if (line) { c.fillText(line, x, y + n * lh); n++; }
  return n;
}
const BC = { bg: '#04140a', fg: '#8dff9e', dim: '#3f8a50', hi: '#e8ffb0', warn: '#ff8a70', own: '#8ad8ff', sel: 'rgba(140,255,160,0.16)' };
function benchStatus(it) {
  if (upgOwned(it.id)) return { tag: '購入済', col: BC.own };
  if (UPG.save.xp < it.price) return { tag: 'XP不足', col: BC.warn };
  return { tag: '購入可', col: BC.fg };
}
function benchDraw() {
  const o = BENCH.open, P = BENCH.prop, c = P.ctx;
  c.save();
  c.fillStyle = BC.bg; c.fillRect(0, 0, 1024, 640);
  c.textBaseline = 'alphabetic';
  // 見出し
  c.fillStyle = BC.fg; c.font = 'bold 26px sans-serif'; c.fillText('頭部改造装置 BK-7', 32, 46);
  const path = o.screen === 'list' || o.screen === 'confirm' ? 'HOME ＞ アイテム購入 ＞ ' + (o.cat === 'chip' ? 'チップ購入' : '改造パーツ購入') : BENCH_SCREENS[o.screen].path;
  c.font = '20px sans-serif'; c.fillStyle = BC.dim;
  c.textAlign = 'right'; c.fillText(path, 992, 44); c.textAlign = 'left';
  c.fillStyle = BC.dim; c.fillRect(32, 60, 960, 2);
  if (o.screen === 'home' || o.screen === 'shop') benchDrawMenu(c);
  else if (o.screen === 'list' || o.screen === 'confirm') benchDrawList(c);
  else if (o.screen === 'modify') {
    c.fillStyle = BC.fg; c.font = 'bold 40px sans-serif'; c.fillText('身体改造モード', 60, 160);
    c.font = '26px sans-serif'; c.fillStyle = BC.dim;
    c.fillText('チップ ' + UPG.save.chips.length + ' / ' + upgChipLimit(), 60, 220);
    let y = 270;
    for (const slot of ['headAction', 'jump', 'headAttack']) { const id = upgPartIn(slot); c.fillText(UPG_SLOTS[slot].name + '：' + (id ? UPG_ITEM[id].name : '―'), 60, y); y += 40; }
  }
  if (o.screen === 'confirm') benchDrawConfirm(c);
  if (o.note && o.note.t > 0) {
    c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(32, 578, 960, 46);
    c.fillStyle = o.note.col === 'ok' ? BC.hi : BC.warn; c.font = 'bold 26px sans-serif'; c.fillText(o.note.text, 52, 610);
  }
  if (o.flash && o.flash.t > 0) {
    const k = Math.min(1, (BENCH_CFG.flashTime - o.flash.t) / 0.12);
    c.fillStyle = 'rgba(4,30,12,' + (0.88 * k) + ')'; c.fillRect(140, 220, 744, 200);
    c.strokeStyle = BC.hi; c.lineWidth = 4; c.strokeRect(140, 220, 744, 200);
    c.fillStyle = BC.hi; c.font = 'bold 64px sans-serif'; c.textAlign = 'center';
    c.fillText(o.flash.text, 512, 312);
    c.font = '26px sans-serif'; c.fillStyle = BC.fg; c.fillText(o.flash.sub, 512, 372);
    c.textAlign = 'left';
  }
  benchScanlines(c);
  c.restore();
  P.tex.needsUpdate = true;
}
function benchDrawMenu(c) {
  const o = BENCH.open;
  const items = BENCH_SCREENS[o.screen].items, idx = o.screen === 'home' ? o.homeIdx : o.shopIdx;
  c.font = 'bold 30px sans-serif'; c.fillStyle = BC.dim;
  c.fillText(o.screen === 'home' ? 'メニュー' : 'アイテム購入', 60, 120);
  items.forEach((t, i) => {
    const y = 160 + i * 110;
    if (i === idx) { c.fillStyle = BC.sel; c.fillRect(52, y, 560, 86); c.strokeStyle = BC.fg; c.lineWidth = 3; c.strokeRect(52, y, 560, 86); }
    c.fillStyle = i === idx ? BC.hi : BC.fg; c.font = 'bold 40px sans-serif';
    c.fillText((i === idx ? '▶ ' : '　') + (i + 1) + '. ' + t, 70, y + 58);
  });
  // 右：状態
  c.font = '22px sans-serif'; c.fillStyle = BC.dim;
  let y = 160;
  const line = (t, col) => { c.fillStyle = col || BC.dim; c.fillText(t, 660, y); y += 36; };
  if (o.screen === 'home') {
    line('装着状態', BC.fg);
    line('チップ　' + UPG.save.chips.length + ' / ' + upgChipLimit());
    for (const cc of UPG.save.chips) line('・' + UPG_ITEM[cc.id].name);
    for (const slot of ['headAction', 'jump', 'headAttack']) line(UPG_SLOTS[slot].name.replace('頭モード', '頭') + '：' + (upgPartIn(slot) ? UPG_ITEM[upgPartIn(slot)].name : '―'));
  } else {
    for (const cat of ['chip', 'part']) {
      const all = benchListItems(cat), own = all.filter((it) => upgOwned(it.id)).length;
      line((cat === 'chip' ? 'チップ' : '改造パーツ') + '　' + own + ' / ' + all.length + ' 購入済', cat === (o.shopIdx === 0 ? 'chip' : 'part') ? BC.fg : BC.dim);
    }
  }
}
function benchDrawList(c) {
  const o = BENCH.open, items = benchListItems(o.cat), idx = o.listIdx[o.cat], cur = items[idx];
  // 左：一覧
  items.forEach((it, i) => {
    const y = 80 + i * 92, st = benchStatus(it);
    if (i === idx) { c.fillStyle = BC.sel; c.fillRect(28, y, 392, 84); c.strokeStyle = BC.fg; c.lineWidth = 3; c.strokeRect(28, y, 392, 84); }
    c.globalAlpha = st.tag === 'XP不足' ? 0.55 : 1;
    benchDrawIcon(c, it, 40, y + 10, 64);
    c.fillStyle = i === idx ? BC.hi : BC.fg; c.font = 'bold 24px sans-serif';
    benchWrap(c, it.name, 116, y + 36, 290, 26, 1);
    c.font = '20px sans-serif'; c.fillStyle = BC.dim; c.fillText(it.price.toLocaleString() + ' XP', 116, y + 68);
    c.fillStyle = st.col; c.font = 'bold 20px sans-serif'; c.textAlign = 'right'; c.fillText(st.tag, 408, y + 68); c.textAlign = 'left';
    c.globalAlpha = 1;
    if (upgOwned(it.id) && upgEquipped(it.id)) { c.fillStyle = BC.hi; c.font = '16px sans-serif'; c.textAlign = 'right'; c.fillText('装着中', 408, y + 30); c.textAlign = 'left'; }
  });
  // 右：詳細
  const x = 446, st = benchStatus(cur);
  c.strokeStyle = BC.dim; c.lineWidth = 2; c.strokeRect(x, 80, 546, 488);
  c.fillStyle = BC.hi; c.font = 'bold 34px sans-serif'; c.fillText(cur.name, x + 20, 124);
  benchDrawIcon(c, cur, x + 20, 140, 150);
  c.font = 'bold 30px sans-serif'; c.fillStyle = st.col; c.fillText(cur.price.toLocaleString() + ' XP', x + 190, 176);
  c.font = 'bold 22px sans-serif'; c.fillText(st.tag + (upgOwned(cur.id) ? (upgEquipped(cur.id) ? '・装着中' : '・所持品') : ''), x + 190, 210);
  c.font = '18px sans-serif'; c.fillStyle = BC.dim;
  c.fillText('種類：' + (cur.category === 'chip' ? 'チップ（頭の好きな場所に刺す）' : '改造パーツ（決まった場所に付く）'), x + 190, 244);
  c.fillText('スロット：' + UPG_SLOTS[cur.slot].name, x + 190, 274);
  let y = 322;
  const sec = (label, text, col) => {
    c.font = 'bold 20px sans-serif'; c.fillStyle = BC.dim; c.fillText(label, x + 20, y);
    c.font = '21px sans-serif'; c.fillStyle = col || BC.fg;
    y += 28 * benchWrap(c, text, x + 132, y, 396, 28, 3) + 8;
  };
  sec('効果', cur.effectText);
  sec('デメリット', cur.demerit, cur.demerit === 'なし' ? BC.dim : BC.warn);
  sec('操作', UPG_SLOTS[cur.slot].key);
  sec('説明', cur.desc, BC.dim);
}
function benchDrawConfirm(c) {
  const o = BENCH.open, it = benchListItems(o.cat)[o.listIdx[o.cat]];
  c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(0, 64, 1024, 576);
  c.fillStyle = '#062010'; c.fillRect(170, 150, 684, 340);
  c.strokeStyle = BC.hi; c.lineWidth = 4; c.strokeRect(170, 150, 684, 340);
  c.fillStyle = BC.hi; c.font = 'bold 34px sans-serif'; c.textAlign = 'center';
  c.fillText('購入しますか？', 512, 206);
  c.font = 'bold 30px sans-serif'; c.fillStyle = BC.fg; c.fillText(it.name, 512, 256);
  c.font = '24px sans-serif'; c.fillStyle = BC.dim;
  c.fillText(it.price.toLocaleString() + ' XP　（所持 ' + UPG.save.xp.toLocaleString() + ' → ' + (UPG.save.xp - it.price).toLocaleString() + '）', 512, 300);
  c.fillText('購入したアイテムは「アイテム付け替え」で装着します', 512, 336);
  [['はい', true], ['いいえ', false]].forEach(([t, v], i) => {
    const bx = 290 + i * 250, on = o.confirmYes === v;
    c.fillStyle = on ? BC.sel : 'rgba(0,0,0,0)'; c.fillRect(bx, 380, 200, 70);
    c.strokeStyle = on ? BC.hi : BC.dim; c.lineWidth = on ? 4 : 2; c.strokeRect(bx, 380, 200, 70);
    c.fillStyle = on ? BC.hi : BC.dim; c.font = 'bold 32px sans-serif'; c.fillText((on ? '▶ ' : '') + t, bx + 100, 427);
  });
  c.textAlign = 'left';
}

/* =========================================================
   身体改造（ドラッグ＆ドロップ・引き抜き）
   ========================================================= */
const _ray = new THREE.Raycaster();
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q1 = new THREE.Quaternion();
const BENCH_UP = new THREE.Vector3(0, 1, 0);
function benchModEnter() {
  const o = BENCH.open;
  o.mod = { tab: 'chip', cx: window.innerWidth * 0.62, cy: window.innerHeight * 0.5, spin: 0, tilt: 0.12, hover: null, sel: null,
    drag: null, pull: null, anims: [], msg: null, invRev: -1 };
  BENCH.prop.headRoot.rotation.set(o.mod.tilt, Math.PI, 0);
  upgBuildRig(BENCH.prop.rig);
  benchRenderInv();
  benchModMove();
}
function benchModLeave() { benchModAbort(); BENCH.open.mod = null; }
// ドラッグ・引き抜き・演出を打ち切って、セーブどおりの見た目に戻す
function benchModAbort() {
  const m = BENCH.open && BENCH.open.mod;
  if (!m) return;
  if (m.drag && m.drag.ghost) benchDisposeGhost(m.drag.ghost);
  for (const a of m.anims) if (a.ghost) benchDisposeGhost(a.ghost);
  m.drag = null; m.pull = null; m.anims = [];
  for (const id in BENCH.prop.markers) BENCH.prop.markers[id].visible = false;
  upgBuildRig(BENCH.prop.rig);
}
function benchItems() { return BENCH.prop.rig.userData.items || { parts: {}, chips: {} }; }
function benchObjOf(id) { const it = benchItems(); return it.parts[id] || it.chips[id] || null; }

/* ---------- 所持品の欄（左） ---------- */
// 上のタブ（チップ／改造パーツ）で欄に出す物を切り替える
const BENCH_TABS = { chip: 'チップ', part: '改造パーツ' };
function benchSetTab(tab) {
  const m = BENCH.open && BENCH.open.mod;
  if (!m || !BENCH_TABS[tab] || m.tab === tab) return;
  m.tab = tab;
  upgSfx('move');
  benchRenderInv();
  if (!m.drag) benchModMove();
}
function benchRenderInv() {
  const m = BENCH.open.mod;
  for (const t of benchUi.tabs) {
    const cat = t.dataset.tab, all = UPG_ITEMS.filter((it) => it.category === cat && upgOwned(it.id));
    t.classList.toggle('on', cat === m.tab);
    t.querySelector('i').textContent = cat === 'chip' ? '装着 ' + UPG.save.chips.length + '/' + upgChipLimit() : '所持 ' + all.length;
  }
  const own = UPG_ITEMS.filter((it) => it.category === m.tab && upgOwned(it.id));
  benchUi.invList.innerHTML = own.length ? '' : '<li class="empty">' + BENCH_TABS[m.tab] + 'を持っていません<br>「アイテム購入」で購入してください</li>';
  for (const it of own) {
    const li = document.createElement('li');
    li.dataset.id = it.id;
    const eq = upgEquipped(it.id);
    li.className = (eq ? 'eq ' : '') + it.category;
    li.innerHTML = '<img alt=""><div><b></b><small></small></div><em></em>';
    li.querySelector('img').src = benchIconUrl(it.id);
    li.querySelector('b').textContent = it.name;
    li.querySelector('small').textContent = it.category === 'chip' ? 'チップ' : UPG_SLOTS[it.slot].name;
    li.querySelector('em').textContent = eq ? '装着中' : '';
    benchUi.invList.appendChild(li);
  }
  m.invRev = UPG.rev;
  benchUi.chipCount.textContent = 'チップ ' + UPG.save.chips.length + ' / ' + upgChipLimit();
  benchUi.chipCount.classList.toggle('full', UPG.save.chips.length >= upgChipLimit());
}
// 所持品の欄に戻ってきた行を光らせる（落ちた物が戻った合図）
function benchInvFlash(id) {
  const flash = (el) => { el.classList.remove('back'); void el.offsetWidth; el.classList.add('back'); };
  let shown = false;
  for (const li of benchUi.invList.children) if (li.dataset.id === id) { flash(li); shown = true; }
  if (!shown) for (const t of benchUi.tabs) if (t.dataset.tab === UPG_ITEM[id].category) flash(t);   // 別のタブにいるときはタブを光らせる
  upgSfx('snap');
}
function benchOverInv(m) {
  const r = benchUi.inv.getBoundingClientRect();
  return m.cx >= r.left && m.cx <= r.right && m.cy >= r.top && m.cy <= r.bottom;
}
function benchInvRowAt(m) {
  for (const li of benchUi.invList.children) {
    if (!li.dataset.id) continue;
    const r = li.getBoundingClientRect();
    if (m.cx >= r.left && m.cx <= r.right && m.cy >= r.top && m.cy <= r.bottom) return li.dataset.id;
  }
  return null;
}
function benchTabAt(m) {
  for (const t of benchUi.tabs) {
    const r = t.getBoundingClientRect();
    if (m.cx >= r.left && m.cx <= r.right && m.cy >= r.top && m.cy <= r.bottom) return t.dataset.tab;
  }
  return null;
}
function benchInvRowCenter(id) {
  for (const li of benchUi.invList.children) if (li.dataset.id === id) { const r = li.getBoundingClientRect(); return [r.left + 50, r.top + r.height / 2]; }
  for (const t of benchUi.tabs) if (t.dataset.tab === UPG_ITEM[id].category) { const r = t.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }
  const r = benchUi.inv.getBoundingClientRect();
  return [r.left + r.width / 2, r.top + 60];
}

/* ---------- 画面の座標 → 3D ---------- */
function benchSetRay(cx, cy) {
  _ray.setFromCamera({ x: cx / window.innerWidth * 2 - 1, y: -(cy / window.innerHeight) * 2 + 1 }, camera);
  return _ray.ray;
}
// 頭の球との交点（ワールド）。中心からの向きが法線
function benchHitHead() {
  const P = BENCH.prop, c = P.headRoot.getWorldPosition(_v1);
  const hit = new THREE.Vector3();
  if (!_ray.ray.intersectSphere(new THREE.Sphere(c, 0.24), hit)) return null;
  return { point: hit, normal: hit.clone().sub(c).normalize() };
}
function benchVisible(o) { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; }
// 頭に付いている物（見えているもの）の当たり。ignore は除く
function benchHitItem(ignore) {
  const hits = _ray.intersectObjects(BENCH.prop.rig.children, true);
  for (const h of hits) {
    const id = h.object.userData.itemId;
    if (!id || id === ignore || !benchVisible(h.object)) continue;
    return { id, point: h.point };
  }
  return null;
}
function benchToScreen(w) {
  const v = w.clone().project(camera);
  return [(v.x + 1) / 2 * window.innerWidth, (1 - v.y) / 2 * window.innerHeight, v.z];
}
// 画面の点の、カメラから距離 d の位置
function benchRayPoint(cx, cy, d) { benchSetRay(cx, cy); return _ray.ray.origin.clone().addScaledVector(_ray.ray.direction, d); }
function benchHeadDist() { return camera.position.distanceTo(BENCH.prop.headRoot.getWorldPosition(_v2)); }

/* ---------- 半透明の複製（ドラッグ中の見た目・外れて飛んでいく物） ---------- */
function benchMakeGhost(id, opacity) {
  const g = upgMakeModel(id);
  g.traverse((o) => {
    if (!o.isMesh) return;
    o.material = o.material.clone();
    o.material.transparent = true;
    o.material.opacity = (o.material.opacity == null ? 1 : o.material.opacity) * (opacity == null ? 0.6 : opacity);
    o.material.depthWrite = false;
    o.userData.baseOpacity = o.material.opacity;
    o.userData.itemId = null;           // 当たり判定に入れない
    o.renderOrder = 4;
  });
  scene.add(g);
  return g;
}
function benchTintGhost(g, kind) {
  const col = kind === 'ok' ? 0x2aa04a : kind === 'ng' ? 0xb02a1a : kind === 'swap' ? 0xc0a020 : 0x000000;
  g.traverse((o) => { if (o.isMesh && o.material.emissive) o.material.emissive.setHex(col); });
}
function benchGhostOpacity(g, k) { g.traverse((o) => { if (o.isMesh) o.material.opacity = o.userData.baseOpacity * k; }); }
function benchDisposeGhost(g) { scene.remove(g); g.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); }
// 頭に付いている物のワールドの姿勢を写す
function benchCopyWorld(dst, src) {
  src.updateMatrixWorld(true);
  src.matrixWorld.decompose(dst.position, dst.quaternion, _v1);
}
// 頭基準の姿勢（p, q）をワールドで ghost に当てる
function benchPlaceInRig(ghost, p, q) {
  const rig = BENCH.prop.rig;
  rig.updateMatrixWorld(true);
  ghost.position.fromArray(p).applyMatrix4(rig.matrixWorld);
  rig.getWorldQuaternion(ghost.quaternion).multiply(_q1.fromArray(q));
}
function benchSetHighlight(id, hex) {
  const obj = benchObjOf(id);
  if (!obj) return;
  obj.traverse((o) => { if (o.isMesh && o.material.emissive) { if (o.userData.baseEm == null) o.userData.baseEm = o.material.emissive.getHex(); o.material.emissive.setHex(hex == null ? o.userData.baseEm : hex); } });
}

/* ---------- 小さな血しぶき（チップを刺す・抜く） ---------- */
const _drops = [];
function benchBlood(pos, dir, n) {
  for (let i = 0; i < n; i++) {
    let d = _drops.find((q) => q.life <= 0);
    if (!d) {
      if (_drops.length > 60) break;
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.006, 5, 4), new THREE.MeshBasicMaterial({ color: 0x8a0a08, transparent: true }));
      scene.add(m);
      d = { m, v: new THREE.Vector3(), life: 0 };
      _drops.push(d);
    }
    d.m.position.copy(pos);
    d.v.copy(dir).multiplyScalar(0.5 + Math.random() * 0.7).add(new THREE.Vector3((Math.random() - 0.5) * 0.6, Math.random() * 0.4, (Math.random() - 0.5) * 0.6));
    d.life = 0.35 + Math.random() * 0.25;
    d.m.scale.setScalar(0.6 + Math.random() * 1.2);
    d.m.visible = true;
  }
}
function benchUpdateBlood(rdt) {
  for (const d of _drops) {
    if (d.life <= 0) continue;
    d.life -= rdt; d.v.y -= 3.5 * rdt;
    d.m.position.addScaledVector(d.v, rdt);
    d.m.material.opacity = Math.min(1, d.life * 3);
    if (d.life <= 0) d.m.visible = false;
  }
}

/* ---------- マウス ---------- */
function benchModDown(e) {
  const m = BENCH.open.mod;
  if (!m) return;
  if (e.button === 2) {                  // 右クリック：ドラッグ・引き抜きを取り消す。何もしていなければ戻る
    if (m.drag) benchDragFail(true);
    else if (m.pull) benchPullCancel();
    else benchBack();
    return;
  }
  if (e.button !== 0 || m.drag || m.pull) return;
  if (benchOverInv(m)) {
    const tab = benchTabAt(m);
    if (tab) { benchSetTab(tab); return; }
    const id = benchInvRowAt(m);
    if (!id) return;
    m.sel = id;
    if (upgEquipped(id)) { benchModMsg('外すときは、頭に付いている「' + UPG_ITEM[id].name + '」を掴んで引き抜きます', 'info'); upgSfx('move'); benchModInfo(); return; }
    benchStartDrag(id, 'list');
    return;
  }
  const hit = m.hover && m.hover.type === 'head' ? m.hover.id : null;
  if (hit) benchStartPull(hit);
}
function benchModUp(e) {
  const m = BENCH.open && BENCH.open.mod;
  if (!m || e.button !== 0) return;
  if (m.pull) benchPullCancel();
  else if (m.drag) benchDrop();
}
function benchModMsg(text, kind) { const m = BENCH.open.mod; m.msg = { text, kind: kind || 'ng', t: 2.2 }; }

/* ---------- ドラッグ（所持品から／引き抜いたあと） ---------- */
function benchStartDrag(id, from, startWorld) {
  const m = BENCH.open.mod, it = UPG_ITEM[id];
  m.drag = { id, from, ghost: benchMakeGhost(id, 0.62), place: null, swap: null, snap: false, reason: null };
  if (startWorld) m.drag.ghost.position.copy(startWorld);
  if (it.attach === 'fixed') BENCH.prop.markers[id].visible = true;   // このパーツの取り付け位置だけ光らせる
  m.sel = id;
  upgSfx('grab');
  benchRenderGuide();
  benchModMove();
}
function benchUpdateDrag() {
  const m = BENCH.open.mod, d = m.drag, it = UPG_ITEM[d.id], P = BENCH.prop;
  benchSetRay(m.cx, m.cy);
  if (d.swap) { benchSetHighlight(d.swap, null); d.swap = null; }
  d.place = null; d.snap = false; d.reason = null;
  const free = () => {
    d.ghost.position.copy(benchRayPoint(m.cx, m.cy, benchHeadDist() - 0.12));
    P.rig.getWorldQuaternion(d.ghost.quaternion);
    if (it.attach === 'free') d.ghost.quaternion.multiply(_q1.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.6));
    benchTintGhost(d.ghost, 'none');
  };
  if (benchOverInv(m)) { benchSetTab(it.category); free(); return; }   // 棚の上に来たら、その物のタブを出す
  if (it.attach === 'free') {
    let other = benchHitItem(d.id);
    // 画面上でチップのすぐ近く（BENCH_CFG.swapPx 以内）でも、そのチップに重ねたことにする
    if (!other || UPG_ITEM[other.id].category !== 'chip') {
      P.rig.updateMatrixWorld(true);
      let best = BENCH_CFG.swapPx;
      for (const c of UPG.save.chips) {
        if (c.id === d.id) continue;
        // 根元から先端（頭から 7cm 外）までの線分と、カーソルの距離
        const [ax, ay, az] = benchToScreen(_v1.fromArray(c.p).applyMatrix4(P.rig.matrixWorld));
        const [bx, by] = benchToScreen(_v1.fromArray(c.p).multiplyScalar(1.3).applyMatrix4(P.rig.matrixWorld));
        const vx = bx - ax, vy = by - ay, L2 = vx * vx + vy * vy || 1;
        const t = Math.max(0, Math.min(1, ((m.cx - ax) * vx + (m.cy - ay) * vy) / L2));
        const dd = Math.hypot(ax + vx * t - m.cx, ay + vy * t - m.cy);
        if (az < 1 && dd < best && benchVisible(benchObjOf(c.id) || P.rig)) { best = dd; other = { id: c.id }; }
      }
    }
    const otherIt = other && UPG_ITEM[other.id];
    if (otherIt && otherIt.category === 'chip') {
      // 付いているチップに重ねる → 入れ替え（そのチップは所持品に戻る）
      d.swap = other.id;
      benchSetHighlight(other.id, 0x806010);
      const e = upgChipEntry(other.id);
      benchPlaceInRig(d.ghost, e.p, e.q);
      d.ghost.position.addScaledVector(d.ghost.position.clone().sub(P.headRoot.getWorldPosition(_v2)).normalize(), 0.012);
      benchTintGhost(d.ghost, 'swap');
      return;
    }
    const h = benchHitHead();
    if (!h) { free(); return; }
    // 頭基準の位置と向き（根元を頭に少し埋める）
    P.rig.updateMatrixWorld(true);
    const local = P.rig.worldToLocal(h.point.clone()).normalize();
    const p = local.clone().multiplyScalar(0.236).toArray();
    // 付いているチップのすぐそば（重なる距離）で離しても入れ替え（小さな部品を正確に狙わなくてよい）
    let nearId = null, nd = UPG_CHIP_GAP;
    for (const c of UPG.save.chips) {
      if (c.id === d.id) continue;
      const dd = Math.hypot(p[0] - c.p[0], p[1] - c.p[1], p[2] - c.p[2]);
      if (dd < nd) { nd = dd; nearId = c.id; }
    }
    if (nearId) {
      d.swap = nearId;
      benchSetHighlight(nearId, 0x806010);
      const e = upgChipEntry(nearId);
      benchPlaceInRig(d.ghost, e.p, e.q);
      d.ghost.position.addScaledVector(d.ghost.position.clone().sub(P.headRoot.getWorldPosition(_v2)).normalize(), 0.012);
      benchTintGhost(d.ghost, 'swap');
      return;
    }
    const q = new THREE.Quaternion().setFromUnitVectors(BENCH_UP, local).toArray();
    const ok = upgChipPlaceOk(d.id, p, d.from === 'head' ? d.id : null);
    d.reason = ok === 'ok' ? null : ok;
    if (ok === 'ok') d.place = { p, q };
    benchPlaceInRig(d.ghost, p, q);
    benchTintGhost(d.ghost, ok === 'ok' ? 'ok' : 'ng');
    return;
  }
  // 改造パーツ：取り付け位置（光っている印のどれか）の近く（画面で snapPx 以内）なら吸い付く
  P.rig.updateMatrixWorld(true);
  let best = Infinity;
  for (const s of it.sockets) {
    const w = new THREE.Vector3().fromArray(it.anchor.pos).add(_v1.fromArray(s)).applyMatrix4(P.rig.matrixWorld);
    const [sx, sy, sz] = benchToScreen(w);
    if (sz < 1) best = Math.min(best, Math.hypot(sx - m.cx, sy - m.cy));
  }
  if (best <= BENCH_CFG.snapPx) {
    d.snap = true;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...it.anchor.rot)).toArray();
    benchPlaceInRig(d.ghost, it.anchor.pos, q);
    benchTintGhost(d.ghost, 'ok');
    return;
  }
  free();
}
// 落とした
function benchDrop() {
  const m = BENCH.open.mod, d = m.drag, it = UPG_ITEM[d.id];
  benchUpdateDrag();
  if (benchOverInv(m)) {
    if (d.from === 'head') benchCommitRemove(d);     // 頭から抜いた物を所持品へ → 外す
    else benchDragFail(false, true);                 // 所持品から出して戻しただけ
    return;
  }
  if (it.attach === 'free') {
    if (d.swap) { benchCommitChip(d, d.swap); return; }
    if (d.place) { benchCommitChip(d, null); return; }
    if (d.from === 'head') { benchCommitRemove(d, true); return; }   // 抜いた物をその場で離した → 落ちて所持品へ
    benchModMsg(d.reason === 'limit' ? 'チップは' + upgChipLimit() + '個まで。付いているチップに重ねると入れ替えます'
      : d.reason === 'near' ? 'ほかのチップに近すぎます' : d.reason === 'part' ? '改造パーツと干渉します' : '頭の上で離すと装着します');
    benchDragFail(false);
    return;
  }
  if (d.snap) { benchCommitPart(d); return; }
  if (d.from === 'head') { benchCommitRemove(d, true); return; }
  benchModMsg('光っている取り付け位置の近くで離すと装着します');
  benchDragFail(false);
}
// 失敗・取り消し：所持品から出した物は欄へ戻り、頭から抜いた物は元の場所へ戻る（セーブは変えない）
function benchDragFail(cancel, quiet) {
  const m = BENCH.open.mod, d = m.drag;
  m.drag = null;
  BENCH.prop.markers[d.id] && (BENCH.prop.markers[d.id].visible = false);
  if (d.swap) benchSetHighlight(d.swap, null);
  upgSfx(quiet ? 'drop' : cancel ? 'back' : 'fail');
  if (d.from === 'head') {
    const obj = benchObjOf(d.id);
    if (obj) {
      const to = new THREE.Object3D(); benchCopyWorld(to, obj);
      benchAnim({ kind: 'return', ghost: d.ghost, from: d.ghost.position.clone(), fromQ: d.ghost.quaternion.clone(), to: to.position, toQ: to.quaternion, dur: BENCH_CFG.anim.back,
        done: () => { obj.visible = true; } });
      benchRenderGuide();
      return;
    }
  }
  benchFlyToList(d.ghost, d.id);
  benchRenderGuide();
}
function benchFlyToList(ghost, id) {
  const [lx, ly] = benchInvRowCenter(id);
  benchAnim({ kind: 'toList', ghost, from: ghost.position.clone(), to: benchRayPoint(lx, ly, 0.45), dur: BENCH_CFG.anim.toList });
}
// 外す（所持品へ）
// fall：所持品の欄の外で離した。その場から落ちて画面の外へ消え、そのあと所持品の欄に戻る（外す扱いは離した瞬間に確定）
function benchCommitRemove(d, fall) {
  const m = BENCH.open.mod, it = UPG_ITEM[d.id];
  m.drag = null;
  BENCH.prop.markers[d.id] && (BENCH.prop.markers[d.id].visible = false);
  if (d.swap) benchSetHighlight(d.swap, null);
  if (it.category === 'chip') upgRemoveChip(d.id); else upgUnequipPart(d.id);
  upgOnItemRemoved(d.id);
  upgBuildRig(BENCH.prop.rig);
  upgSfx('drop');
  if (fall) {
    // 少し横へ弾んでから重力で落ちる。手前に少し寄せて、台や頭に隠れずに見えるようにする
    const toCam = camera.position.clone().sub(d.ghost.position).normalize();
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const v = right.multiplyScalar((Math.random() - 0.5) * 0.5).addScaledVector(toCam, 0.2).add(new THREE.Vector3(0, 0.45, 0));
    // 落ちる途中で頭や台座の陰に隠れないよう、いちばん手前に描く
    d.ghost.traverse((o) => { if (o.isMesh) { o.material.depthTest = false; o.renderOrder = 8; } });
    benchGhostOpacity(d.ghost, 1.5);
    const spin = new THREE.Vector3((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10);
    benchAnim({ kind: 'fall', ghost: d.ghost, v, spin, dur: BENCH_CFG.anim.fallMax, id: d.id });
    benchModMsg(it.name + ' を外しました（所持品に戻ります）', 'ok');
  } else {
    benchFlyToList(d.ghost, d.id);
    benchModMsg(it.name + ' を外しました', 'ok');
  }
  benchRenderInv();
  benchRenderGuide();
}
// チップを刺す（swapId があれば、そのチップと入れ替え）
function benchCommitChip(d, swapId) {
  const m = BENCH.open.mod, P = BENCH.prop;
  let p, q;
  if (swapId) { const e = upgChipEntry(swapId); p = e.p.slice(); q = e.q.slice(); }
  else { p = d.place.p; q = d.place.q; }
  // 入れ替えで外れるチップの見た目（いまの位置から浮いて所持品へ）
  let outGhost = null;
  if (swapId) {
    const obj = benchObjOf(swapId);
    outGhost = benchMakeGhost(swapId, 1);
    benchCopyWorld(outGhost, obj);
  }
  if (!upgPlaceChip(d.id, p, q, swapId)) { benchDragFail(false); if (outGhost) benchDisposeGhost(outGhost); return; }
  if (swapId) upgOnItemRemoved(swapId);
  m.drag = null;
  benchDisposeGhost(d.ghost);
  upgBuildRig(P.rig);
  benchStartInsert(d.id);
  if (outGhost) {
    const n = outGhost.position.clone().sub(P.headRoot.getWorldPosition(_v2)).normalize();
    benchAnim({ kind: 'popOut', ghost: outGhost, from: outGhost.position.clone(), to: outGhost.position.clone().addScaledVector(n, 0.07), dur: BENCH_CFG.anim.pop,
      done: () => benchFlyToList(outGhost, swapId) });
    benchBlood(outGhost.position, n, 4);
    benchModMsg(UPG_ITEM[swapId].name + ' と入れ替えました', 'ok');
  } else benchModMsg(UPG_ITEM[d.id].name + ' を装着しました', 'ok');
  benchRenderInv();
  benchRenderGuide();
}
// 刺さる演出：法線の外から根元まで押し込む。終わりに音と血
function benchStartInsert(id) {
  const obj = benchObjOf(id), it = UPG_ITEM[id];
  if (!obj) return;
  const base = obj.position.clone(), n = base.clone().normalize();
  benchAnim({ kind: 'insert', obj, base, dir: n, off: 0.05, dur: it.attachAnim.time || BENCH_CFG.anim.insert, ease: (k) => k * k,
    done: () => {
      upgSfx('insert');
      const w = new THREE.Vector3(); obj.getWorldPosition(w);
      const wn = w.clone().sub(BENCH.prop.headRoot.getWorldPosition(_v2)).normalize();
      benchBlood(w, wn, it.pierce ? 9 : 4);
      benchJolt(0.04);
    } });
}
// 改造パーツを付ける。同じスロットの物は外れて所持品へ、干渉するチップも戻る
function benchCommitPart(d) {
  const m = BENCH.open.mod, P = BENCH.prop, it = UPG_ITEM[d.id];
  // 外れる物の見た目を先に取る（作り直す前）
  const outs = [];
  const prevId = upgPartIn(it.slot);
  const snapshot = (id) => { const obj = benchObjOf(id); if (!obj || id === d.id) return; const g = benchMakeGhost(id, 1); benchCopyWorld(g, obj); outs.push({ id, g }); };
  if (prevId && prevId !== d.id) snapshot(prevId);
  for (const c of UPG.save.chips) if (upgChipHitsKeepout(c.p, 0, [d.id])) snapshot(c.id);
  const r = upgEquipPart(d.id);
  if (!r.ok) { for (const o2 of outs) benchDisposeGhost(o2.g); benchDragFail(false); return; }
  for (const id of r.bumped) upgOnItemRemoved(id);
  m.drag = null;
  P.markers[d.id].visible = false;
  benchDisposeGhost(d.ghost);
  upgBuildRig(P.rig);
  const obj = benchObjOf(d.id);
  if (obj) {
    const base = obj.position.clone(), ap = new THREE.Vector3().fromArray(it.approach);
    benchAnim({ kind: 'attach', obj, base, dir: ap.clone().normalize(), off: ap.length(), dur: it.attachAnim.time || BENCH_CFG.anim.attach, ease: (k) => k * k * k,
      done: () => { upgSfx('metal'); benchJolt(0.07); } });
  }
  for (const o2 of outs) {
    const n = o2.g.position.clone().sub(P.headRoot.getWorldPosition(_v2)).normalize();
    benchAnim({ kind: 'popOut', ghost: o2.g, from: o2.g.position.clone(), to: o2.g.position.clone().addScaledVector(n, 0.1), dur: BENCH_CFG.anim.pop,
      done: () => benchFlyToList(o2.g, o2.id) });
  }
  if (r.prev) benchModMsg(UPG_ITEM[r.prev].name + ' を外して ' + it.name + ' を装着しました（' + UPG_SLOTS[it.slot].name + '）', 'ok');
  else if (r.bumped.length) benchModMsg(it.name + ' と干渉するチップを外しました', 'ok');
  else benchModMsg(it.name + ' を装着しました', 'ok');
  benchRenderInv();
  benchRenderGuide();
}

/* ---------- 引き抜き（付いている物を直接掴む） ---------- */
function benchStartPull(id) {
  const m = BENCH.open.mod, it = UPG_ITEM[id], obj = benchObjOf(id);
  if (!obj) return;
  const base = obj.position.clone();
  const dir = it.category === 'chip' ? base.clone().normalize() : new THREE.Vector3().fromArray(it.approach).normalize();
  m.pull = { id, obj, base, dir, sx: m.cx, sy: m.cy, d: 0, sfxT: 0, threshold: BENCH_CFG.pullThreshold * (it.removeAnim.threshold || 1) };
  m.sel = id;
  benchSetHighlight(id, 0x6a5020);
  upgSfx('grab');
  benchRenderGuide();
}
// 抵抗：引いた量に対して浮く距離は頭打ち（1-exp）。しきい値の手前で震え、超えた瞬間に抜ける
function benchUpdatePull(rdt) {
  const m = BENCH.open.mod, p = m.pull;
  p.d = Math.hypot(m.cx - p.sx, m.cy - p.sy);
  const T = p.threshold, k = p.d / T;
  if (k >= 1) { benchPullRelease(); return; }
  const off = BENCH_CFG.pullMaxOffset * (1 - Math.exp(-k * 2.2));
  p.obj.position.copy(p.base).addScaledVector(p.dir, off);
  if (k > BENCH_CFG.pullShakeFrom) {
    const a = 0.0025 + 0.006 * (k - BENCH_CFG.pullShakeFrom) / (1 - BENCH_CFG.pullShakeFrom);
    p.obj.position.x += (Math.random() - 0.5) * a; p.obj.position.y += (Math.random() - 0.5) * a; p.obj.position.z += (Math.random() - 0.5) * a;
    benchSetHighlight(p.id, 0x8a2a10);
  } else benchSetHighlight(p.id, 0x6a5020);
  p.sfxT -= rdt;
  if (p.sfxT <= 0 && p.d > 6) { p.sfxT = 0.13; upgSfx('pull', Math.min(4, Math.floor(k * 5))); }
}
function benchPullRelease() {
  const m = BENCH.open.mod, p = m.pull, it = UPG_ITEM[p.id];
  m.pull = null;
  p.obj.position.copy(p.base);
  benchSetHighlight(p.id, null);
  const w = new THREE.Vector3(); p.obj.getWorldPosition(w);
  const g = new THREE.Object3D(); benchCopyWorld(g, p.obj);
  p.obj.visible = false;                 // 抜けた（セーブは落とすまで変えない）
  upgSfx('pop');
  benchJolt(it.category === 'chip' ? 0.05 : 0.08);
  if (it.category === 'chip') benchBlood(w, w.clone().sub(BENCH.prop.headRoot.getWorldPosition(_v2)).normalize(), it.pierce ? 10 : 5);
  benchStartDrag(p.id, 'head', g.position);
  m.drag.ghost.quaternion.copy(g.quaternion);
}
function benchPullCancel() {
  const m = BENCH.open.mod, p = m.pull;
  m.pull = null;
  benchSetHighlight(p.id, null);
  const from = p.obj.position.clone();
  benchAnim({ kind: 'spring', obj: p.obj, base: p.base, from, dur: BENCH_CFG.anim.back });
  upgSfx('drop');
  benchRenderGuide();
}

/* ---------- 演出（0.2〜0.4秒） ---------- */
function benchAnim(a) { a.t = 0; BENCH.open.mod.anims.push(a); }
function benchJolt(power) { const m = BENCH.open && BENCH.open.mod; if (m) m.jolt = Math.max(m.jolt || 0, power); }
function benchUpdateAnims(rdt) {
  const m = BENCH.open.mod;
  for (let i = 0; i < m.anims.length; i++) {
    const a = m.anims[i];
    a.t += rdt;
    const k = Math.min(1, a.t / a.dur);
    const e = a.ease ? a.ease(k) : 1 - Math.pow(1 - k, 3);
    if (a.kind === 'insert' || a.kind === 'attach') a.obj.position.copy(a.base).addScaledVector(a.dir, a.off * (1 - e));
    else if (a.kind === 'spring') {
      const s = 1 + Math.sin(k * Math.PI) * 0.25 * (1 - k);   // 少し行き過ぎて戻る
      a.obj.position.copy(a.base).lerp(a.from, (1 - e) * s);
    } else if (a.kind === 'popOut') a.ghost.position.lerpVectors(a.from, a.to, e);
    else if (a.kind === 'return') { a.ghost.position.lerpVectors(a.from, a.to, e); a.ghost.quaternion.copy(a.fromQ).slerp(a.toQ, e); }
    else if (a.kind === 'fall') {
      a.v.y -= BENCH_CFG.fallGravity * rdt;
      a.ghost.position.addScaledVector(a.v, rdt);
      a.ghost.rotation.x += a.spin.x * rdt; a.ghost.rotation.y += a.spin.y * rdt; a.ghost.rotation.z += a.spin.z * rdt;
      // 画面の下に消えたら終わり（念のため時間でも打ち切る）
      if (benchToScreen(a.ghost.position)[1] > window.innerHeight + 80) a.t = a.dur;
    } else if (a.kind === 'toList') {
      a.ghost.position.lerpVectors(a.from, a.to, e);
      a.ghost.scale.setScalar(1 - 0.6 * e);
      benchGhostOpacity(a.ghost, 1 - k);
    }
    if (k >= 1) {
      m.anims.splice(i--, 1);
      if (a.kind === 'toList' || a.kind === 'return' || a.kind === 'fall') benchDisposeGhost(a.ghost);
      if (a.kind === 'fall') benchInvFlash(a.id);
      if (a.done) a.done();
    }
  }
}

/* ---------- 毎フレーム（身体改造） ---------- */
function benchModMove() {
  const m = BENCH.open.mod;
  if (!m) return;
  benchUi.cursor.style.transform = 'translate(' + m.cx + 'px,' + m.cy + 'px)';
  if (m.drag) { benchUpdateDrag(); return; }
  if (m.pull) return;
  // 何もしていないとき：所持品の行か、頭に付いている物の上か
  let hover = null;
  if (benchOverInv(m)) { const id = benchInvRowAt(m); if (id) hover = { type: 'list', id }; else if (benchTabAt(m)) hover = { type: 'tab', id: null, tab: benchTabAt(m) }; }
  else { benchSetRay(m.cx, m.cy); const h = benchHitItem(null); if (h) hover = { type: 'head', id: h.id }; }
  const prev = m.hover;
  if (prev && prev.type === 'head' && (!hover || hover.id !== prev.id)) benchSetHighlight(prev.id, null);
  if (hover && hover.type === 'head') benchSetHighlight(hover.id, 0x3a3a20);
  if ((hover && hover.id) !== (prev && prev.id) && hover && hover.type === 'head') upgSfx('snap');
  m.hover = hover;
  for (const li of benchUi.invList.children) li.classList.toggle('hover', !!hover && hover.type === 'list' && li.dataset.id === hover.id);
  for (const t of benchUi.tabs) t.classList.toggle('hover', !!hover && hover.type === 'tab' && hover.tab === t.dataset.tab);
}
let _infoKey = '';
function benchModInfo() {
  const m = BENCH.open.mod;
  const id = (m.drag && m.drag.id) || (m.pull && m.pull.id) || (m.hover && m.hover.id) || m.sel;
  const key = (id || '') + ':' + UPG.rev;
  if (key === _infoKey) return;
  _infoKey = key;
  if (!id) { benchUi.info.innerHTML = '<div class="dim">アイテムにカーソルを合わせると説明が出ます</div>'; return; }
  const it = UPG_ITEM[id];
  benchUi.info.innerHTML = '<b></b><div class="sl"></div><div class="ef"></div><div class="dm"></div><div class="ky"></div>';
  benchUi.info.querySelector('b').textContent = it.name + (upgEquipped(id) ? '（装着中）' : '');
  benchUi.info.querySelector('.sl').textContent = (it.category === 'chip' ? 'チップ：頭の好きな場所に刺す' : '改造パーツ：' + UPG_SLOTS[it.slot].name);
  benchUi.info.querySelector('.ef').textContent = '効果：' + it.effectText;
  benchUi.info.querySelector('.dm').textContent = 'デメリット：' + it.demerit;
  benchUi.info.querySelector('.ky').textContent = '操作：' + UPG_SLOTS[it.slot].key;
}
function benchUpdateMod(rdt) {
  const m = BENCH.open.mod, P = BENCH.prop;
  if (!m) return;
  // A/D で回す・W/S で傾ける（押しているあいだ）
  const r = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  const t = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
  m.spin += r * BENCH_CFG.rotSpeed * rdt;
  m.tilt = Math.max(-BENCH_CFG.tiltMax, Math.min(BENCH_CFG.tiltMax, m.tilt + t * BENCH_CFG.tiltSpeed * rdt));
  let jx = 0, jz = 0;
  if (m.jolt > 0) { jx = (Math.random() - 0.5) * m.jolt; jz = (Math.random() - 0.5) * m.jolt; m.jolt = Math.max(0, m.jolt - rdt * 0.5); }
  P.headRoot.rotation.set(m.tilt + jx, Math.PI + m.spin, jz);
  P.headRoot.updateMatrixWorld(true);
  // セーブがほかから変わった（コンソールなど）ら、操作していないときに見た目を合わせる
  if (P.rig.userData.rev !== UPG.rev && !m.drag && !m.pull && !m.anims.length) upgBuildRig(P.rig);
  if (m.pull) benchUpdatePull(rdt);
  if (r || t || m.drag) benchModMove();   // 頭が回ったら、カーソルの下も変わる
  benchUpdateAnims(rdt);
  if (m.invRev !== UPG.rev) benchRenderInv();
  benchModInfo();
  // 取り付け位置の印は点滅させる
  for (const id in P.markers) if (P.markers[id].visible) {
    const s = 1 + Math.sin(UPG.t * 9) * 0.12 * (m.drag && m.drag.snap ? 2 : 1);
    P.markers[id].children.forEach((c) => { c.scale.setScalar(s); if (c.material) c.material.color.setHex(m.drag && m.drag.snap ? 0x9aff9a : 0x40e0ff); });
  }
  // チップの数（頭の左上）
  const hp = P.headRoot.getWorldPosition(new THREE.Vector3());
  const [sx, sy] = benchToScreen(hp.add(_v1.set(0, 0.3, 0)));
  benchUi.chipCount.style.transform = 'translate(' + Math.round(sx - 300) + 'px,' + Math.round(sy - 10) + 'px)';
  // メッセージ
  if (m.msg && m.msg.t > 0) m.msg.t -= rdt;
  const why = m.drag && m.drag.reason;
  if (why) {                              // ドラッグ中に置けない理由（いま見ている場所の）
    benchUi.msg.textContent = why === 'limit' ? 'チップは' + upgChipLimit() + '個まで。付いているチップに重ねると入れ替えます'
      : why === 'near' ? 'ほかのチップに近すぎます' : '改造パーツと干渉します';
    benchUi.msg.className = 'show ng';
  } else if (m.msg && m.msg.t > 0) {
    benchUi.msg.textContent = m.msg.text;
    benchUi.msg.className = 'show ' + m.msg.kind;
  } else benchUi.msg.className = '';
  upgAnimateRig(benchItems(), { flying: false, walk: false });
}

/* =========================================================
   毎フレーム（upgrades.js の upgUpdate から）
   ========================================================= */
function benchUpdate(rdt) {
  const P = BENCH.prop, o = BENCH.open;
  benchUpdateBlood(rdt);
  if (!P) return;
  // 計器と警告灯はいつも少し動く
  const busy = o && o.mod && (o.mod.anims.length || o.mod.pull);
  P.gauges.forEach((n, i) => { n.rotation.z = Math.sin(UPG.t * (1.3 + i) + i) * 0.5 + (busy ? Math.sin(UPG.t * 23) * 0.4 : 0); });
  P.warn.material.color.setHex(busy ? (Math.sin(UPG.t * 14) > 0 ? 0xff6020 : 0x5a2410) : o ? 0x2a6a2a : 0x5a2410);
  // 身体改造のあいだはアームを外へ逃がす（頭を隠さない）
  const away = o && o.screen === 'modify';
  for (const a of P.arms) {
    const sh = away ? -0.55 : 0.35 + Math.sin(UPG.t * 0.7 + a.sx) * 0.05, el = away ? -0.2 : -0.6;
    a.shoulder.rotation.z += (sh * a.sx - a.shoulder.rotation.z) * Math.min(1, rdt * 8);
    a.elbow.rotation.z += (el * a.sx - a.elbow.rotation.z) * Math.min(1, rdt * 8);
  }
  if (!o) return;
  // 機械から離れた（ステージ移動・死亡など）ら閉じる
  if (typeof STG === 'undefined' || STG.area !== 'safe' || state !== S.HUMAN || STG.fade || STG.L !== P.L) { benchClose(); return; }
  // XP の表示（実際の XP とは別に、減っていく演出）
  if (o.xpAnim) {
    o.xpAnim.t += rdt;
    const k = Math.min(1, o.xpAnim.t / UPG_CFG.xpAnimTime), e = 1 - Math.pow(1 - k, 2);
    o.xpShown = Math.round(o.xpAnim.from + (o.xpAnim.to - o.xpAnim.from) * e);
    if (k >= 1) { o.xpAnim = null; benchUi.xpDelta.className = ''; }
  } else o.xpShown = UPG.save.xp;
  benchUi.xp.textContent = o.xpShown.toLocaleString();
  if (o.flash) { o.flash.t -= rdt; o.dirty = true; if (o.flash.t <= 0) o.flash = null; }
  if (o.note) { o.note.t -= rdt; if (o.note.t <= 0) { o.note = null; o.dirty = true; } }
  o.drawT -= rdt;
  if (o.dirty && o.drawT <= 0) { o.dirty = false; o.drawT = 0.033; benchDraw(); }
  if (o.screen === 'modify') { benchUpdateMod(rdt); benchRenderGuide(); }
}
