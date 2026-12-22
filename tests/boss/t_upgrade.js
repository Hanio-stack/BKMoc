// 成長システム（XP・経験値の塊・アップグレード機械・購入・身体改造・チップ・改造パーツ・効果・保存）のテスト。
// 操作はキー入力とマウス（ロック中のマウスなので movementX/Y の mousemove と mousedown/up を送る）で行い、
// 確かめたい数値だけページから読む
const { setup } = require('./bt');
(async () => {
  const o = await setup();
  const { page, ev, wait } = o;
  const key = async (k, ms) => { await page.keyboard.press(k); await wait(ms || 150); };
  const hold = async (k, ms) => { await page.keyboard.down(k); await wait(ms); await page.keyboard.up(k); };
  const frames = (n) => ev((n) => new Promise((r) => { let i = 0; const f = () => (++i >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n || 2);
  const tp = (x, z, yd, pd) => ev(([x, z, yd, pd]) => {
    const L = STG.L; playerPos.set(L.X(x), 0, L.Z(z)); yaw = yd * Math.PI / 180; pitch = (pd || 0) * Math.PI / 180;
  }, [x, z, yd, pd]);
  const pickLabel = async (want) => {
    await o.waitFor((w) => (STG.pick ? STG.pick.label : null) === w, want === undefined ? 300 : 6000, want === undefined ? null : want);
    return ev(() => STG.pick ? STG.pick.label : null);
  };
  const save = () => ev(() => BKUpg.dump());
  const toSafe = async () => { await key('KeyH', 100); await o.waitFor(() => !STG.fade && STG.area === 'safe', 10000); await wait(300); };
  const benchFront = () => tp(2.8, -4.4, -90, -6);
  const openBench = async () => { await benchFront(); await pickLabel('アップグレード機械を使う'); await key('KeyF', 300); await o.waitFor(() => !!BENCH.open, 3000); await frames(2); };
  const scr = () => ev(() => BENCH.open ? BENCH.open.screen : null);
  const camNow = () => ev(() => camera.position.toArray().map((v) => +v.toFixed(3)));
  const btn = (type, b) => ev(([t, b]) => document.dispatchEvent(new MouseEvent(t, { button: b })), [type, b]);
  const rclick = async () => { await btn('mousedown', 2); await btn('mouseup', 2); await wait(120); };
  const esc = async () => { await ev(() => { document.body.requestPointerLock(); }); await wait(200); await ev(() => { renderer.domElement.requestPointerLock(); }); await wait(150); };
  // 身体改造：仮想カーソルを (x,y) まで動かす（数回に分けて相対移動）
  const moveTo = async (x, y, steps) => {
    steps = steps || 6;
    for (let i = 0; i < steps; i++) {
      await ev(([x, y, k]) => { const m = BENCH.open.mod; document.dispatchEvent(new MouseEvent('mousemove', { movementX: (x - m.cx) / k, movementY: (y - m.cy) / k })); }, [x, y, steps - i]);
      await frames(1);
    }
  };
  const rowAt = (id) => ev((id) => { for (const li of benchUi.invList.children) if (li.dataset.id === id) { const r = li.getBoundingClientRect(); return [r.left + 60, r.top + r.height / 2]; } return null; }, id);
  // 棚のタブをクリックする（仮想カーソルで）
  const clickTab = async (tab) => {
    const t = await ev((tab) => { for (const q of benchUi.tabs) if (q.dataset.tab === tab) { const r = q.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; } }, tab);
    await moveTo(t[0], t[1]); await btn('mousedown', 0); await btn('mouseup', 0); await frames(1);
  };
  // 棚の行の位置（別のタブにあればタブを切り替える）
  const rowPos = async (id) => {
    let r = await rowAt(id);
    if (!r && await ev((id) => !!UPG_ITEM[id] && upgOwned(id), id)) { await clickTab(await ev((id) => UPG_ITEM[id].category, id)); r = await rowAt(id); }
    return r;
  };
  // 頭基準の点（rig の座標）→ 画面
  const headScreen = (p) => ev((p) => { const P = BENCH.prop; P.rig.updateMatrixWorld(true); return benchToScreen(new THREE.Vector3(...p).applyMatrix4(P.rig.matrixWorld)); }, p);
  const chipScreen = (id, k) => ev(([id, k]) => { const e = upgChipEntry(id); const P = BENCH.prop; P.rig.updateMatrixWorld(true); return benchToScreen(new THREE.Vector3().fromArray(e.p).multiplyScalar(k || 1.1).applyMatrix4(P.rig.matrixWorld)); }, [id, k]);
  const partScreen = (id) => ev((id) => { const it = UPG_ITEM[id], P = BENCH.prop; P.rig.updateMatrixWorld(true); const s = it.sockets[it.sockets.length - 1]; return benchToScreen(new THREE.Vector3().fromArray(it.anchor.pos).add(new THREE.Vector3().fromArray(s)).applyMatrix4(P.rig.matrixWorld)); }, id);
  const dragFromList = async (id, to, release) => {
    const r = await rowPos(id); await moveTo(r[0], r[1]); await btn('mousedown', 0);
    await moveTo(to[0], to[1], 8);
    if (release !== false) { await btn('mouseup', 0); await wait(80); }
  };
  const settle = () => o.waitFor(() => !BENCH.open || !BENCH.open.mod || BENCH.open.mod.anims.length === 0, 3000);
  const dragState = () => ev(() => { const d = BENCH.open.mod.drag; return d ? { id: d.id, from: d.from, place: !!d.place, reason: d.reason, swap: d.swap, snap: d.snap } : null; });
  const chipIds = () => ev(() => UPG.save.chips.map((c) => c.id));
  const ghosts = () => ev(() => scene.children.filter((c) => c.name && c.name.startsWith('item:')).length);
  const toModify = async () => { if (!(await ev(() => !!BENCH.open))) await openBench(); while ((await scr()) !== 'home') await rclick(); await key('KeyS', 80); await key('KeyF', 300); await frames(3); };
  // 一覧で品目 id を選ぶ（W/S）
  const selectItem = async (id) => {
    for (let k = 0; k < 6; k++) {
      const cur = await ev(() => { const o2 = BENCH.open; return benchListItems(o2.cat)[o2.listIdx[o2.cat]].id; });
      if (cur === id) return;
      await key('KeyS', 60);
    }
  };
  const toList = async (cat) => {
    if (!(await ev(() => !!BENCH.open))) await openBench();
    while ((await scr()) !== 'home') await rclick();
    if (await ev(() => BENCH.open.homeIdx) !== 0) await key('KeyW', 60);
    await key('KeyF', 150);
    if ((await ev(() => BENCH.open.shopIdx)) !== (cat === 'chip' ? 0 : 1)) await key('KeyS', 60);
    await key('KeyF', 200);
  };
  const buy = async (id) => {   // 一覧から確認 → はい
    await selectItem(id); await key('KeyF', 120); await key('KeyW', 60); await key('KeyF', 200);
  };
  // ハブの敵を1体、正面 d m に立たせる（攻撃してこない）
  const enemyAhead = (d) => ev((d) => {
    const en = enemies.find((e) => !e.boss && e.state !== E.DEAD && e.group.visible);
    en.cooldown = 99; en.state = E.IDLE || en.state;
    en.hp = en.maxHp; en.stun = 0;
    const p = state === S.HEAD ? headPos : playerPos;
    en.group.position.set(p.x, 0, p.z - d);
    yaw = 0; pitch = state === S.HEAD ? -0.12 : 0.04;
    window.__en = en;
    return true;
  }, d);
  const aimCam = async () => {
    if (await ev(() => state === S.HEAD)) return;
    for (let i = 0; i < 12; i++) {
      await ev(() => {
        const t = window.__en.group.position.clone(); t.y += 1.3;
        const c = camera.position, dx = t.x - c.x, dz = t.z - c.z;
        yaw = Math.atan2(-dx, -dz); pitch = Math.atan2(t.y - c.y, Math.hypot(dx, dz));
      });
      await frames(2);
    }
  };
  const toHead = async () => { await page.keyboard.down('KeyQ'); await o.waitFor(() => state === 'RISING', 4000); await key('Space', 200); await page.keyboard.up('KeyQ'); await o.waitFor(() => state === 'HEAD', 4000); await wait(400); };

  o.section('準備：セーブを初期化');
  await ev(() => BKUpg.reset());
  o.expect('初期のセーブ（版2）', await save(), { version: 2, xp: 0, totalXp: 0, owned: {}, parts: { headAction: null, jump: null, headAttack: null }, chips: [], chipLimitBonus: 0, collected: {}, flags: {} });
  o.expect('アイテムは7種（チップ4・改造パーツ3）・データで定義', await ev(() => [UPG_ITEMS.filter((i) => i.category === 'chip').length, UPG_ITEMS.filter((i) => i.category === 'part').length, UPG_ITEMS.every((i) => i.id && i.name && i.price > 0 && i.slot && i.attach && i.icon && i.model && 'unlock' in i)]), [4, 3, true]);
  o.expect('名称・価格（正式仕様）', await ev(() => UPG_ITEMS.map((i) => [i.id, i.name, i.price])), [
    ['dopamine', 'ドーパミンブースト', 300], ['adrenaline', 'アドレナリンブースト', 300], ['neural', '神経伝達チップ', 400], ['coagulant', '血液凝固チップ', 500],
    ['vulcan', 'バルカン砲', 800], ['megabeam', 'メガビーム', 1200], ['jetpack', 'ジェットパック', 1600]]);
  o.expect('リミッター解除チップ・鉄の足は使えない（定義から外れている・再採用用に残してある）', await ev(() => [!!UPG_ITEM.limiter, !!UPG_ITEM.ironlegs, UPG_RETIRED_ITEMS.map((i) => i.id), typeof UPG_MODELS.toggle, typeof UPG_MODELS.legs]), [false, false, ['limiter', 'ironlegs'], 'function', 'function']);
  o.expect('入荷条件：モックは全商品・条件を満たせば並ぶ', await ev(() => {
    const it = { unlock: { flag: 'test-stock' } };
    UPG_CFG.shopUnlockAll = false; const before = upgInShop(it); BKUpg.unlock('test-stock'); const after = upgInShop(it);
    delete UPG.save.flags['test-stock']; UPG_CFG.shopUnlockAll = true; upgSave();
    return [before, after, UPG_ITEMS.every(upgInShop)]; }), [false, true, true]);
  o.expect('旧仕様の物は残っていない（拾うチップ・セロトニン・旧パネル）', await ev(() => [typeof CHIP_DEFS, typeof upgCollectChip, typeof upgArmBreakSave, !!document.getElementById('upgPanel'), typeof UPG_SHOP]), ['undefined', 'undefined', 'undefined', false, 'undefined']);

  /* ================= A：機械の起動・画面遷移・カメラ ================= */
  o.section('A：セーフルーム・受付・ステージ一覧・帰還');
  await toSafe();
  o.expect('セーフルームにいる', await ev(() => STG.area), 'safe');
  await tp(-5.2, 0, 90); await pickLabel('会話する');
  await key('KeyF', 300);
  o.expect('受付のステージ一覧', await ev(() => STG.dialog && STG.dialog.spec.choices.map((c) => c.label)), ['DEMO STAGE 1-1', 'DEMO STAGE 1-2', 'DEMO STAGE 1-3', 'LevelLab の JSON を読み込む（試遊）', '戻る']);
  await key('KeyF', 200);
  await tp(0, -5.4, 0); await pickLabel('試験区画へ進む'); await key('KeyF', 100);
  await o.waitFor(() => !STG.fade && STG.area === '1-1', 10000);
  o.expect('1-1 に入れる', await ev(() => STG.area), '1-1');
  o.expect('旧チップはステージに無い', await ev(() => [STG.def.chips, STG.L.chipPickups]), [undefined, undefined]);
  await toSafe();
  o.expect('セーフルームへ戻れる', await ev(() => STG.area), 'safe');

  o.section('A：機械の起動・HOME・専用カメラ・操作の遮断');
  await benchFront();
  o.expect('機械の前でプロンプト', await pickLabel('アップグレード機械を使う'), 'アップグレード機械を使う');
  const eye0 = await camNow();
  await key('KeyF', 100);
  await frames(2);
  o.expect('HOME が開く・戦闘の表示は隠れる', await ev(() => [BENCH.open.screen, !benchUi.root.classList.contains('hidden'), document.body.classList.contains('upg-open')]), ['home', true, true]);
  o.expect('機械に頭が置かれる', await ev(() => BENCH.prop.headRoot.visible), true);
  o.expect('HOME のカメラに切り替わる（補間しない：開いた直後から目標の位置）', await ev(() => camera.position.distanceTo(benchCamFor('home').pos) < 0.001), true);
  o.expect('XP が右上・操作ガイドが右下（画面に固定）', await ev(() => { const a = document.getElementById('benchXp').getBoundingClientRect(), b = document.getElementById('benchGuide').getBoundingClientRect(); return [a.right > innerWidth - 60 && a.top < 60, b.right > innerWidth - 60 && b.bottom > innerHeight - 60]; }), [true, true]);
  o.expect('HOME のガイド', await ev(() => benchUi.guide.textContent), 'W / S選択F・左クリック決定右クリック機械から離れるEsc終了');
  o.expect('HOME の項目', await ev(() => BENCH_SCREENS.home.items), ['アイテム購入', 'アイテム付け替え']);
  await hold('KeyW', 250);
  o.expect('機械を使っているあいだは歩けない・視点も動かない', await ev(() => { const y = yaw; document.dispatchEvent(new MouseEvent('mousemove', { movementX: 200, movementY: 50 })); return [canMove(), yaw === y]; }), [false, true]);
  await page.keyboard.down('KeyE'); await wait(200); await page.keyboard.up('KeyE');
  o.expect('頭のアクション（E）も出ない', await ev(() => [UPG.beam.on, UPG.vulcan.on]), [false, false]);
  const camHome = await camNow();
  const hi0 = await ev(() => BENCH.open.homeIdx);
  await key('KeyS', 150);
  o.expect('W/S で選択を変えてもカメラは動かない', [await ev(() => BENCH.open.homeIdx), await camNow()], [1 - hi0, camHome]);
  if (await ev(() => BENCH.open.homeIdx) !== 0) await key('KeyW', 100);
  await key('KeyF', 60); await frames(1);
  const camShop = await camNow();
  o.expect('アイテム購入：カメラが切り替わる（1フレームで）', [await scr(), camShop.join() !== camHome.join(), await ev(() => camera.position.distanceTo(benchCamFor('shop').pos) < 0.001)], ['shop', true, true]);
  o.expect('購入の項目', await ev(() => BENCH_SCREENS.shop.items), ['チップ購入', '改造パーツ購入']);
  await key('KeyF', 60); await frames(1);
  const camChip = await camNow();
  o.expect('チップ購入：カメラが切り替わる', [await scr(), await ev(() => BENCH.open.cat), camChip.join() !== camShop.join()], ['list', 'chip', true]);
  o.expectTrue('一覧はモニターに寄る（モニターまで 0.4〜1.2m）', await ev(() => { const d = camera.position.distanceTo(BENCH.prop.mon.getWorldPosition(new THREE.Vector3())); return d > 0.4 && d < 1.2; }));
  await key('KeyS', 100); await key('KeyS', 100);
  o.expect('一覧の選択を動かしてもカメラは動かない', [await ev(() => BENCH.open.listIdx.chip), await camNow()], [2, camChip]);
  await rclick();
  o.expect('右クリックで戻る（購入画面のカメラに戻る）', [await scr(), await camNow()], ['shop', camShop]);
  await key('KeyS', 80); await key('KeyF', 60); await frames(1);
  const camPart = await camNow();
  o.expect('改造パーツ購入：チップ購入とは別のカメラ', [await scr(), await ev(() => BENCH.open.cat), camPart.join() !== camChip.join()], ['list', 'part', true]);
  await rclick(); await rclick();
  o.expect('HOME まで戻る（HOME のカメラ）', [await scr(), await camNow()], ['home', camHome]);
  await key('KeyS', 80); await key('KeyF', 60); await frames(1);
  o.expect('アイテム付け替え：身体改造の画面とカメラ', [await scr(), (await camNow()).join() !== camHome.join(), await ev(() => !benchUi.mod.classList.contains('hidden'))], ['modify', true, true]);
  o.expectTrue('身体改造：頭が大きく映る（頭まで 1m 未満）', await ev(() => camera.position.distanceTo(BENCH.prop.headWorld()) < 1.0));
  o.expect('身体改造：所持品の欄（何も買っていない）', await ev(() => benchUi.invList.textContent.indexOf('チップを持っていません') >= 0), true);
  await rclick();
  o.expect('右クリックで HOME', await scr(), 'home');
  await rclick(); await frames(2);
  o.expect('HOME で右クリック → 機械から離れる（表示・頭が消える）', await ev(() => [!!BENCH.open, benchUi.root.classList.contains('hidden'), BENCH.prop.headRoot.visible, document.body.classList.contains('upg-open')]), [false, true, false, false]);
  o.expect('カメラ・画角はプレイヤーに戻る', [await camNow(), await ev(() => Math.abs(camera.fov - CONFIG.fovNormal) < 1)], [eye0, true]);
  o.expect('また歩ける', await ev(() => canMove()), true);
  // Esc（マウスのロックが外れる）はどの画面からでも終了
  for (const where of ['home', 'list', 'confirm', 'modify']) {
    await openBench();
    if (where === 'modify') { await key('KeyS', 60); await key('KeyF', 150); }
    else if (where !== 'home') { await key('KeyF', 100); await key('KeyF', 100); }
    if (where === 'confirm') { await ev(() => BKUpg.grant(500)); await key('KeyF', 100); }
    o.expect('画面：' + where, await scr(), where);
    await esc();
    o.expect('Esc：' + where + ' から閉じて元の操作に戻る', await ev(() => [!!BENCH.open, document.body.classList.contains('upg-open'), canMove()]), [false, false, true]);
  }
  o.expect('購入確認の途中で Esc → 何も買われない', await ev(() => Object.keys(UPG.save.owned).length), 0);
  await ev(() => { UPG.save.xp = 0; UPG.save.totalXp = 0; upgSave(); });

  /* ================= B：XP・経験値の塊・購入 ================= */
  o.section('B：敵を倒すと首の断面から経験値の塊が吹き出す（XP は拾ったときに入る）');
  await key('KeyG', 400);
  await enemyAhead(1.2);
  const neckY = await ev(() => { const v = new THREE.Vector3(); window.__en.parts.HEAD.getWorldPosition(v); return v.y - 0.16; });
  await ev(() => { UPG.rng = () => 0.999; });     // 粒数の抽選を最大（5粒）に固定
  await ev(() => applyDamage(window.__en, 999));
  o.expect('倒した瞬間は XP は増えない（直接は足さない）', [(await save()).xp, await ev(() => UPG.drops.length + UPG.dropQueue.length)], [0, 5]);
  await o.waitFor(() => UPG.drops.length >= 1, 2000);
  const d0 = await ev(() => UPG.drops.map((d) => [d.from.y, d.v0.y]));
  o.expectTrue('首の断面の高さから上向きに勢いよく出る', d0.length >= 1 && d0.every(([y, vy]) => Math.abs(y - neckY) < 0.25 && vy > 2), [neckY, d0]);
  await o.waitFor(() => UPG.dropQueue.length === 0, 2000);
  o.expect('噴水のように順に出る（全部出そろう）', await ev(() => [UPG.drops.length, UPG.dropQueue.length]), [5, 0]);
  const spread = await ev(() => { const xs = UPG.drops.map((d) => d.g.position.x), zs = UPG.drops.map((d) => d.g.position.z), vs = UPG.drops.map((d) => d.vel.y);
    return [Math.max(...xs) - Math.min(...xs) > 0.05 || Math.max(...zs) - Math.min(...zs) > 0.05, Math.max(...vs) - Math.min(...vs) > 0.1]; });
  o.expect('向き・速さにばらつきがある', spread, [true, true]);
  await wait(250);
  o.expect('吹き出した直後は至近距離でも吸い寄せない（噴出が見える）', await ev(() => [UPG.drops.every((d) => d.state !== 'attract'), UPG.save.xp]), [true, 0]);
  // 遠くへ離れて、着地・弾み・浮遊を見る
  await ev(() => { playerPos.z += 9; });
  await o.waitFor(() => UPG.drops.length && UPG.drops.every((d) => d.state === 'rest'), 5000);
  o.expect('着地して弾み、浮いて回る（置いてある塊と同じ状態）', await ev(() => [UPG.drops.every((d) => d.bounces >= 1 && d.state === 'rest'), UPG.drops.every((d) => Math.abs(d.g.position.y - UPG_CFG.xpDrop.restY) < 0.1)]), [true, true]);
  o.expect('同じモデル（置いてある塊と同じ形）', await ev(() => UPG.drops.every((d) => d.core.geometry.type === 'OctahedronGeometry')), true);
  o.expect('壁や場外には入らない', await ev(() => UPG.drops.every((d) => !upgOrbBlocked(d.g.position.x, d.g.position.z))), true);
  o.expect('1粒 10XP（5粒で 50XP）', await ev(() => [UPG.drops.every((d) => d.xp === 10), UPG.drops.reduce((a, d) => a + d.xp, 0)]), [true, 50]);
  // 近づくと吸い寄せられる（ゆっくり動き出して加速、プレイヤーが動いても追う）
  const tgt = await ev(() => { const d = UPG.drops[0].g.position; return [d.x, d.z]; });
  await ev((t) => { playerPos.set(t[0], 0, t[1] + UPG_CFG.xpOrb.attractDist - 0.3); }, tgt);
  await frames(2);
  const sp1 = await ev(() => { const d = UPG.drops.find((q) => q.state === 'attract'); return d ? d.speed : null; });
  await frames(4);
  const sp2 = await ev(() => { const d = UPG.drops.find((q) => q.state === 'attract'); return d ? d.speed : 99; });
  o.expectTrue('吸い寄せ：ゆっくり始まり、加速する', sp1 !== null && sp1 < 3 && sp2 > sp1, [sp1, sp2]);
  await ev(() => { playerPos.x += 1.5; });
  await o.waitFor(() => UPG.save.xp >= 10, 3000);
  o.expectTrue('プレイヤーが動いても追って届く（届いた瞬間に XP）', (await save()).xp >= 10, (await save()).xp);
  // 残りを拾う
  for (let k = 0; k < 6 && await ev(() => UPG.drops.length); k++) {
    await ev(() => { const d = UPG.drops[0]; if (d) playerPos.set(d.g.position.x, 0, d.g.position.z + 1); });
    await wait(500);
  }
  o.expect('全部拾うとちょうど +50 XP', [(await save()).xp, await ev(() => UPG.drops.length)], [50, 0]);
  await ev(() => { upgOnEnemyKilled(window.__en); killEnemy(window.__en); });
  await frames(3);
  o.expect('同じ敵から二重に出ない', await ev(() => UPG.drops.length + UPG.dropQueue.length), 0);
  o.expect('通常の敵は 3〜5粒（抽選の最小・最大）・強敵とボスは暫定で多め', await ev(() => {
    const out = [];
    for (const t of [{}, { strong: true }, { boss: true }]) for (const r of [0, 0.999]) {
      upgClearDrops(); UPG.rng = () => r;
      const en = Object.assign({ group: { position: new THREE.Vector3(playerPos.x, 0, playerPos.z - 6) } }, t);
      upgOnEnemyKilled(en, new THREE.Vector3(playerPos.x, 1.6, playerPos.z - 6));
      out.push([UPG.dropQueue.length, UPG.dropQueue.reduce((a, q) => a + q.xp, 0)]);
    }
    upgClearDrops(); UPG.rng = Math.random;
    return out;
  }), [[3, 30], [5, 50], [6, 60], [8, 80], [25, 250], [30, 300]]);
  o.expect('乱数のままでも 3〜5粒の範囲', await ev(() => { const n = []; for (let k = 0; k < 40; k++) { upgClearDrops(); upgOnEnemyKilled({ group: { position: new THREE.Vector3() } }, new THREE.Vector3(0, -50, 0)); n.push(UPG.dropQueue.length); } upgClearDrops(); return [Math.min(...n) >= 3, Math.max(...n) <= 5]; }), [true, true]);
  // 頭モードでも吸い寄せて拾える
  await key('KeyG', 400);
  await toHead();
  await ev(() => { UPG.rng = () => 0.999; const en = enemies.find((e) => !e.boss && e.state !== E.DEAD && e.group.visible); en.cooldown = 99; en.group.position.set(headPos.x, 0, headPos.z - 1.6); window.__en = en; applyDamage(en, 999); UPG.rng = Math.random; });
  await o.waitFor(() => UPG.save.xp >= 500 || (UPG.drops.length === 0 && UPG.dropQueue.length === 0), 6000);
  for (let k = 0; k < 15 && await ev(() => UPG.drops.length + UPG.dropQueue.length); k++) {
    await ev(() => { const d = UPG.drops[0]; if (d) playerPos.set(d.g.position.x, 0, d.g.position.z + 0.8); });
    await wait(600);
  }
  await o.waitFor(() => UPG.drops.length === 0, 4000);
  o.expect('頭モードでも拾える（+50 XP）', (await save()).xp, 100);
  // 場所を移ると、拾われていない塊は片付く
  await key('KeyG', 400);
  await enemyAhead(6); await ev(() => applyDamage(window.__en, 999)); await frames(3);
  await toSafe();
  o.expect('ステージへ移ると残った塊は片付く（XP は増えない）', [await ev(() => UPG.drops.length + UPG.dropQueue.length), (await save()).xp], [0, 100]);
  await ev(() => { UPG.save.xp = 0; UPG.save.totalXp = 0; upgSave(); });

  o.section('B：経験値の塊（セーフルームに 100 個 × 100XP）');
  await toSafe();
  await ev(() => BKUpg.reset());          // ここまでの移動で拾った分を戻す（機械の前などに立つと拾うため）
  await frames(2);
  const orbInfo = await ev(() => { const L = STG.L; return { n: L.xpOrbs.length, sum: L.xpOrbs.reduce((a, q) => a + q.xp, 0), vis: L.xpOrbs.filter((q) => q.g.visible).length,
    walk: L.xpOrbs.every((q) => stageWalkable(q.g.position.x, q.g.position.z, true)) }; });
  o.expect('100個・合計 7,380XP・全部見えている・歩ける場所にある', orbInfo, { n: 100, sum: 7380, vis: 100, walk: true });
  o.expect('10・50・100XP の3種類（大きさと色が違う）', await ev(() => { const L = STG.L, by = {}; for (const q of L.xpOrbs) by[q.xp] = (by[q.xp] || 0) + 1;
    const sc = [10, 50, 100].map((v) => L.xpOrbs.find((q) => q.xp === v).g.children[0].scale.x); return [by, sc[0] < sc[1] && sc[1] < sc[2]]; }), [{ 10: 13, 50: 29, 100: 58 }, true]);
  o.expect('7品の合計価格は 5,100XP（拾った XP で全部買える）', await ev(() => UPG_ITEMS.reduce((a, i) => a + i.price, 0)), 5100);
  const bob0 = await ev(() => [STG.L.xpOrbs[0].core.rotation.y, STG.L.xpOrbs[0].g.position.y]);
  await wait(300);
  o.expect('浮いて回っている', await ev((b) => [STG.L.xpOrbs[0].core.rotation.y !== b[0], STG.L.xpOrbs[0].g.position.y !== b[1]], bob0), [true, true]);
  // 人間：南の列を歩いて連続で取る（インタラクト不要）
  await tp(-4.6, 5.0, -90, 0);
  await hold('KeyW', 1500);
  const got1 = await ev(() => (UPG.save.collected.safe || []).length);
  o.expectTrue('人間モード：歩くだけで連続して取れる（4個以上）', got1 >= 4, got1);
  o.expect('拾った塊の XP の合計だけ増える', (await save()).xp, await ev(() => STG.L.xpOrbs.filter((q) => q.got).reduce((a, q) => a + q.xp, 0)));
  o.expect('取った塊は消える・重複なし', await ev(() => { const c = UPG.save.collected.safe; return [new Set(c).size === c.length, STG.L.xpOrbs.filter((q) => q.got).every((q) => !q.g.visible)]; }), [true, true]);
  o.expect('取得すると右上に所持 XP（カウントアップ・取得分）', await ev(() => [!upgUi.xp.classList.contains('hidden'), upgUi.xpDelta.textContent.charAt(0)]), [true, '+']);
  await o.waitFor(() => upgUi.xp.classList.contains('hidden'), 4000);
  o.expect('取得の演出が終わると右上の表示は消える', await ev(() => upgUi.xp.classList.contains('hidden')), true);
  // 取った場所に立っても、もう取れない
  const xpNow = (await save()).xp;
  const gotPos = await ev(() => STG.L.xpOrbs.filter((q) => q.got).map((q) => [q.g.position.x, q.g.position.z]));
  for (const [x, z] of gotPos) { await ev(([x, z]) => { playerPos.set(x, 0, z); }, [x, z]); await frames(2); }
  o.expect('取った塊は二度と取れない（XP は拾った個数ぶんだけ・重複なし）', await ev(() => { const c = UPG.save.collected.safe; return [UPG.save.xp === STG.L.xpOrbs.filter((q) => q.got).reduce((a, q) => a + q.xp, 0), new Set(c).size === c.length]; }), [true, true]);
  void xpNow;
  // 頭モード：西の列を進んで取る
  await tp(-4.9, -5.6, 180, 0);
  await toHead();
  const c0 = await ev(() => UPG.save.collected.safe.length);
  await ev(() => { playerPos.set(STG.L.X(-4.9), 0, STG.L.Z(-5.6)); yaw = Math.PI; });
  await hold('KeyW', 1800);
  const c1 = await ev(() => UPG.save.collected.safe.length);
  o.expectTrue('頭モード：転がって連続で取れる（3個以上）', c1 - c0 >= 3, [c0, c1]);
  await toSafe();
  // 残りも実際に触れて取る（その場へ移動して数フレーム待つ。XP を直接足さない）
  const left = await ev(() => STG.L.xpOrbs.filter((q) => !q.got).map((q) => [q.g.position.x, q.g.position.z]));
  for (const [x, z] of left) { await ev(([x, z]) => { playerPos.set(x, 0, z); }, [x, z]); await frames(2); }
  await o.waitFor(() => STG.L.xpOrbs.every((q) => q.got), 4000);   // 吸い寄せの途中の塊が届くまで
  o.expect('100個すべて拾って 7,380XP', [await ev(() => UPG.save.collected.safe.length), (await save()).xp], [100, 7380]);
  o.expect('塊は全部消えた', await ev(() => STG.L.xpOrbs.filter((q) => q.g.visible).length), 0);
  await toSafe();
  o.expect('入り直しても塊は出ない（無限に取れない）', await ev(() => STG.L.xpOrbs.filter((q) => q.g.visible).length), 0);

  o.section('B：購入（確認・いいえ・XP不足・二重購入の防止・XP の減る表示）');
  await ev(() => { UPG.save.xp = 300; upgSave(); });
  await toList('part');
  await selectItem('megabeam');
  o.expect('一覧：XP不足の表示', await ev(() => benchStatus(UPG_ITEM.megabeam).tag), 'XP不足');
  await key('KeyF', 150);
  o.expect('XP不足では確認に進まない・理由が出る', [await scr(), await ev(() => BENCH.open.note && BENCH.open.note.text.indexOf('XPが足りません') >= 0), (await save()).xp], ['list', true, 300]);
  await ev(() => { UPG.save.xp = 10000; upgSave(); });
  await key('KeyF', 150);
  o.expect('購入確認：最初は「いいえ」', [await scr(), await ev(() => BENCH.open.confirmYes)], ['confirm', false]);
  await key('KeyF', 150);
  o.expect('いいえ → 一覧へ・買わない', [await scr(), await ev(() => upgOwned('megabeam')), (await save()).xp], ['list', false, 10000]);
  await key('KeyF', 120); await rclick();
  o.expect('確認で右クリック → いいえ', [await scr(), await ev(() => upgOwned('megabeam'))], ['list', false]);
  const idxBefore = await ev(() => BENCH.open.listIdx.part);
  await key('KeyF', 120); await key('KeyW', 80);
  o.expect('W で「はい」', await ev(() => BENCH.open.confirmYes), true);
  await key('KeyF', 40);
  const mid = await ev(() => [UPG.save.xp, BENCH.open.xpShown, !!BENCH.open.flash, BENCH.open.screen]);
  o.expect('はい → すぐに実際の XP は減る・「購入完了」・一覧に戻る', [mid[0], mid[2], mid[3]], [8800, true, 'list']);
  o.expectTrue('表示の XP はアニメーションで減っていく（途中の値）', mid[1] > 8800 && mid[1] <= 10000, mid[1]);
  o.expect('一覧と選択位置はそのまま', await ev(() => BENCH.open.listIdx.part), idxBefore);
  await o.waitFor(()=>BENCH.open&&!BENCH.open.xpAnim,6000);
  o.expect('アニメーションが終わると表示も 8,800', await ev(() => [BENCH.open.xpShown, benchUi.xp.textContent]), [8800, '8,800']);
  o.expect('購入しただけでは装着されない（所持品）', await ev(() => [upgOwned('megabeam'), upgEquipped('megabeam'), UPG.save.parts.headAction]), [true, false, null]);
  o.expect('購入済みは一覧に残り「購入済」', await ev(() => [benchListItems('part').length, benchStatus(UPG_ITEM.megabeam).tag]), [3, '購入済']);
  await key('KeyF', 150);
  o.expect('購入済みはもう買えない（確認にも進まない）', [await scr(), (await save()).xp, await ev(() => BENCH.open.note.text)], ['list', 8800, '購入済みです']);
  // 連打：確認で「はい」を決めたあと F を何度押しても1回分しか減らない
  await selectItem('vulcan');
  await key('KeyF', 60); await key('KeyW', 40);
  await page.keyboard.press('KeyF'); await page.keyboard.press('KeyF'); await page.keyboard.press('KeyF'); await page.keyboard.press('Enter'); await wait(200);
  o.expect('連打しても二重に買わない（800 だけ減る）', [(await save()).xp, await ev(() => upgOwned('vulcan'))], [8000, true]);
  // アニメーションの途中で終了しても結果は失われない
  await selectItem('jetpack'); await key('KeyF', 60); await key('KeyW', 40); await key('KeyF', 30);
  await esc();
  o.expect('XP が減る途中で終了しても購入は残る', [(await save()).xp, await ev(() => upgOwned('jetpack'))], [6400, true]);
  await openBench();
  o.expect('開き直すと表示は実際の XP', await ev(() => [BENCH.open.xpShown, benchUi.xp.textContent]), [6400, '6,400']);
  await toList('chip');
  for (const id of ['dopamine', 'adrenaline', 'neural', 'coagulant']) await buy(id);
  o.expect('7品すべて購入（拾った XP だけで）', [await ev(() => UPG_ITEMS.every((i) => upgOwned(i.id))), (await save()).xp], [true, 4900]);
  o.expect('何も装着されていない', await ev(() => [UPG.save.chips.length, Object.values(UPG.save.parts).filter(Boolean).length]), [0, 0]);
  await esc();

  /* ================= C：チップ ================= */
  o.section('C：チップのドラッグ＆ドロップ（頭の好きな場所・法線・刺さる演出）');
  await toModify();
  o.expect('棚は画面の左 約3分の1', await ev(() => { const r = benchUi.inv.getBoundingClientRect(); return r.width > innerWidth * 0.28 && r.width < innerWidth * 0.36; }), true);
  o.expect('棚：最初はチップのタブ（4品）・チップの数', await ev(() => [BENCH.open.mod.tab, [...benchUi.invList.children].map((li) => li.dataset.id), benchUi.chipCount.textContent]), ['chip', ['dopamine', 'adrenaline', 'neural', 'coagulant'], 'チップ 0 / 2']);
  await clickTab('part');
  o.expect('改造パーツのタブをクリック → パーツ3品だけ', await ev(() => [BENCH.open.mod.tab, [...benchUi.invList.children].map((li) => li.dataset.id), [...benchUi.tabs].map((t) => t.classList.contains('on'))]), ['part', ['vulcan', 'megabeam', 'jetpack'], [false, true]]);
  await key('KeyQ', 100);
  o.expect('Q でチップのタブ', await ev(() => BENCH.open.mod.tab), 'chip');
  await key('KeyE', 100);
  o.expect('E で改造パーツのタブ（頭のアクションは出ない）', await ev(() => [BENCH.open.mod.tab, UPG.beam.on, UPG.vulcan.on]), ['part', false, false]);
  await key('KeyQ', 100);
  o.expect('すべての行が棚の中に収まっている（はみ出さない）', await ev(() => { const b = benchUi.inv.getBoundingClientRect(); return [...benchUi.invList.children].every((li) => li.getBoundingClientRect().bottom <= b.bottom + 1); }), true);
  o.expect('チップの見た目は全部違う形', await ev(() => { const ms = UPG_ITEMS.filter((i) => i.category === 'chip').map((i) => i.model); return new Set(ms).size === ms.length && ms.every((m) => typeof UPG_MODELS[m] === 'function'); }), true);
  await dragFromList('dopamine', await headScreen([0.06, 0.2, -0.08]), false);
  o.expect('頭の上：置ける（プレビューあり）', await dragState(), { id: 'dopamine', from: 'list', place: true, reason: null, swap: null, snap: false });
  o.expect('プレビューは半透明', await ev(() => { let t = true; BENCH.open.mod.drag.ghost.traverse((q) => { if (q.isMesh && !q.material.transparent) t = false; }); return t; }), true);
  await btn('mouseup', 0); await frames(2);
  o.expect('離すと装着・刺さる演出が始まる', [await chipIds(), await ev(() => BENCH.open.mod.anims.some((a) => a.kind === 'insert'))], [['dopamine'], true]);
  await settle();
  const e1 = await ev(() => { const e = upgChipEntry('dopamine'); const p = new THREE.Vector3().fromArray(e.p); const up = new THREE.Vector3(0, 1, 0).applyQuaternion(new THREE.Quaternion().fromArray(e.q)); return [+p.length().toFixed(3), +up.dot(p.clone().normalize()).toFixed(3)]; });
  o.expect('頭の表面（根元は少し埋まる）・向きは面の法線', e1, [0.236, 1]);
  await dragFromList('adrenaline', await headScreen([-0.2, 0.0, -0.1]));
  await settle();
  o.expect('別の場所（こめかみ）にも刺せる', await chipIds(), ['dopamine', 'adrenaline']);
  o.expect('位置は頭基準で保存（2つは別の場所）', await ev(() => { const a = upgChipEntry('dopamine').p, b = upgChipEntry('adrenaline').p; return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > 0.1; }), true);
  o.expect('見た目も頭に付いている', await ev(() => Object.keys(benchItems().chips).sort()), ['adrenaline', 'dopamine']);
  o.expect('欄に「装着中」', await ev(() => [...benchUi.invList.children].filter((li) => li.classList.contains('eq')).map((li) => li.dataset.id).sort()), ['adrenaline', 'dopamine']);
  await dragFromList('neural', await headScreen([0.2, 0.0, -0.1]), false);
  o.expect('3個目：上限で置けない（理由）', await dragState(), { id: 'neural', from: 'list', place: false, reason: 'limit', swap: null, snap: false });
  await frames(2);
  o.expect('上限の案内', await ev(() => benchUi.msg.textContent.indexOf('2個まで') >= 0), true);
  await btn('mouseup', 0); await settle();
  o.expect('3個目は付かない（所持品に戻る）', await chipIds(), ['dopamine', 'adrenaline']);
  await dragFromList('neural', await chipScreen('dopamine', 1.08), false);
  o.expect('付いているチップに重ねる → 入れ替えの候補（ハイライト）', await dragState(), { id: 'neural', from: 'list', place: false, reason: null, swap: 'dopamine', snap: false });
  await btn('mouseup', 0); await frames(2);
  o.expect('入れ替え：古いチップは所持品へ飛んでいく', await ev(() => BENCH.open.mod.anims.some((a) => a.kind === 'popOut')), true);
  await settle();
  o.expect('入れ替わった（ドーパミンは所持品）', [await chipIds(), await ev(() => upgEquipped('dopamine'))], [['adrenaline', 'neural'], false]);
  o.expect('チップの数の表示', await ev(() => benchUi.chipCount.textContent), 'チップ 2 / 2');
  o.expect('同じチップは2つ付かない', await ev(() => { upgPlaceChip('neural', [0, 0.236, 0], [0, 0, 0, 1]); return UPG.save.chips.filter((c) => c.id === 'neural').length; }), 1);
  await ev(() => { const e = upgChipEntry('neural'); });
  // 上限はデータで増やせる（物語で解放）
  await ev(() => { UPG.save.chipLimitBonus = 1; upgSave(); });
  await dragFromList('coagulant', await headScreen([0.0, 0.12, 0.2]));
  await settle();
  o.expect('上限を増やすと3個目が付く（固定値ではない）', [await chipIds(), await ev(() => benchUi.chipCount.textContent)], [['adrenaline', 'neural', 'coagulant'], 'チップ 3 / 3']);
  await dragFromList('dopamine', await chipScreen('coagulant', 1.0), false);
  const near = await dragState();
  o.expectTrue('ほかのチップのすぐ横は不可（入れ替えか近すぎ）', near.swap === 'coagulant' || near.reason === 'near' || near.reason === 'limit', near);
  await rclick(); await settle();
  o.expect('右クリックでドラッグを取り消し（変化なし）', await chipIds(), ['adrenaline', 'neural', 'coagulant']);
  await ev(() => { UPG.save.chipLimitBonus = 0; upgRemoveChip('coagulant'); });
  // A/D で回す
  const w0 = await ev(() => { const v = new THREE.Vector3(); benchObjOf('adrenaline').getWorldPosition(v); return v.toArray(); });
  await hold('KeyD', 500); await frames(2);
  const w1 = await ev(() => { const v = new THREE.Vector3(); benchObjOf('adrenaline').getWorldPosition(v); return v.toArray(); });
  o.expectTrue('D で頭が回る（チップも一緒に動く）', Math.hypot(w0[0] - w1[0], w0[1] - w1[1], w0[2] - w1[2]) > 0.05, [w0, w1]);
  o.expect('回しても保存の位置（頭基準）は変わらない', await ev(() => { const e = upgChipEntry('adrenaline'); return benchObjOf('adrenaline').position.distanceTo(new THREE.Vector3().fromArray(e.p)) < 1e-6; }), true);
  await hold('KeyA', 500); await frames(2);

  /* ================= D：改造パーツ ================= */
  o.section('D：改造パーツ（対応する取り付け位置だけ光る・吸着・排他）');
  const far = await headScreen([0, -0.5, -0.1]);
  await dragFromList('vulcan', [far[0] - 250, far[1] - 40], false);
  o.expect('ドラッグ中：バルカン砲の取り付け位置だけ光る', await ev(() => Object.keys(BENCH.prop.markers).filter((k) => BENCH.prop.markers[k].visible)), ['vulcan']);
  o.expect('遠いと吸着しない', (await dragState()).snap, false);
  await btn('mouseup', 0); await settle();
  o.expect('取り付け位置以外で離すと付かない（欄へ戻る・印も消える）', [await ev(() => upgEquipped('vulcan')), await ev(() => Object.keys(BENCH.prop.markers).filter((k) => BENCH.prop.markers[k].visible))], [false, []]);
  const vs = await partScreen('vulcan');
  await dragFromList('vulcan', [vs[0] - 60, vs[1] + 40], false);
  o.expect('近づけると吸着（広めの範囲）', (await dragState()).snap, true);
  await btn('mouseup', 0); await frames(2);
  o.expect('機械的な装着の演出', await ev(() => BENCH.open.mod.anims.some((a) => a.kind === 'attach')), true);
  await settle();
  o.expect('バルカン砲：頭部特殊アクション(E)', await ev(() => UPG.save.parts), { headAction: 'vulcan', jump: null, headAttack: null });
  o.expect('パーツと干渉するチップ（こめかみのアドレナリン）は所持品に戻る', [await chipIds(), await ev(() => upgOwned('adrenaline'))], [['neural'], true]);
  o.expect('付く位置と向きはデータの anchor', await ev(() => { const m = benchObjOf('vulcan'); return [m.position.toArray().map((v) => +v.toFixed(3)), m.rotation.toArray().slice(0, 3)]; }), [[0, 0.06, -0.02], [0, 0, 0]]);
  await dragFromList('megabeam', await partScreen('megabeam'));
  await settle();
  o.expect('メガビームを付けるとバルカン砲は自動で外れて所持品へ', await ev(() => [UPG.save.parts.headAction, upgEquipped('vulcan'), upgOwned('vulcan'), !!benchObjOf('vulcan')]), ['megabeam', false, true, false]);
  await dragFromList('jetpack', await partScreen('jetpack'));
  await settle();
  o.expect('ジェットパックはメガビームと同時に付く', await ev(() => UPG.save.parts), { headAction: 'megabeam', jump: 'jetpack', headAttack: null });
  await dragFromList('adrenaline', await headScreen([-0.15, 0.17, 0.05])); await settle();
  o.expect('干渉しない場所ならパーツと一緒にチップも付く', await chipIds(), ['neural', 'adrenaline']);
  await ev(() => upgRemoveChip('neural'));
  await dragFromList('neural', await headScreen([0, -0.02, 0.235]), false);
  o.expect('ジェットパックの場所にはチップを刺せない（干渉）', (await dragState()).reason, 'part');
  await btn('mouseup', 0); await settle();
  o.expect('干渉する場所では付かない', await chipIds(), ['adrenaline']);

  /* ================= E：取り外し（直接掴んで引き抜く） ================= */
  o.section('E：付いている物を掴んで引き抜く（抵抗・しきい値・抜ける・所持品へ）');
  await dragFromList('neural', await headScreen([0.15, 0.17, -0.08]));
  await settle();
  const ns = await chipScreen('neural', 1.06);
  await moveTo(ns[0], ns[1]); await frames(2);
  o.expect('カーソルを合わせるとハイライト', await ev(() => [BENCH.open.mod.hover, (() => { let h = false; benchObjOf('neural').traverse((q) => { if (q.isMesh && q.material.emissive && q.material.emissive.getHex() !== (q.userData.baseEm || 0)) h = true; }); return h; })()]), [{ type: 'head', id: 'neural' }, true]);
  await btn('mousedown', 0);
  o.expect('掴む', await ev(() => BENCH.open.mod.pull && BENCH.open.mod.pull.id), 'neural');
  const th = await ev(() => BENCH.open.mod.pull.threshold);
  await moveTo(ns[0] + th * 0.35, ns[1] - th * 0.2, 4);
  const off1 = await ev(() => { const p = BENCH.open.mod.pull; return +p.obj.position.distanceTo(p.base).toFixed(4); });
  await moveTo(ns[0] + th * 0.75, ns[1] - th * 0.4, 4);
  const off2 = await ev(() => { const p = BENCH.open.mod.pull; return +p.obj.position.distanceTo(p.base).toFixed(4); });
  o.expectTrue('引くと少しずつ浮く（抵抗で頭打ち）', off1 > 0.005 && off2 > off1 && off2 < 0.06 && off2 < off1 * 2.4, [off1, off2]);
  o.expect('しきい値の手前ではまだ付いている', [await ev(() => !!BENCH.open.mod.pull), await chipIds()], [true, ['adrenaline', 'neural']]);
  await btn('mouseup', 0); await frames(2);
  o.expect('途中で離すと元に戻る（バネの演出）', [await ev(() => BENCH.open.mod.anims.some((a) => a.kind === 'spring')), await chipIds()], [true, ['adrenaline', 'neural']]);
  await settle();
  o.expect('元の位置に戻った', await ev(() => { const m = benchObjOf('neural'), e = upgChipEntry('neural'); return m.position.distanceTo(new THREE.Vector3().fromArray(e.p)) < 1e-6; }), true);
  await moveTo(ns[0], ns[1]); await btn('mousedown', 0);
  await moveTo(ns[0] + th * 1.3, ns[1] - th * 0.4, 8);
  o.expect('しきい値を超えると抜けてカーソルに付く（頭の見た目は消える・セーブはまだ）', await ev(() => { const m = BENCH.open.mod; return [!!m.pull, m.drag && m.drag.from, benchObjOf('neural').visible, UPG.save.chips.map((c) => c.id)]; }), [false, 'head', false, ['adrenaline', 'neural']]);
  o.expect('抜けた瞬間：血・揺れ', await ev(() => [_drops.some((d) => d.life > 0), BENCH.open.mod.jolt > 0]), [true, true]);
  const rp = await rowPos('neural');
  await moveTo(rp[0], rp[1]); await btn('mouseup', 0); await frames(2);
  o.expect('所持品の欄で離すと外れる', [await chipIds(), await ev(() => upgOwned('neural') && !upgEquipped('neural'))], [['adrenaline'], true]);
  await settle();
  // 抜いて、その場（何もない所）で離す → 落ちて画面の外へ消え、所持品に戻る
  const as = await chipScreen('adrenaline', 1.06);
  const pA = await ev(() => upgChipEntry('adrenaline').p.slice());
  await moveTo(as[0], as[1]); await btn('mousedown', 0);
  await moveTo(as[0] - th * 1.4, as[1] - th * 0.5, 8);
  o.expect('（抜いた状態のガイド）', await ev(() => benchUi.guide.textContent.indexOf('落ちて所持品へ') >= 0), true);
  await moveTo(await ev(() => Math.round(innerWidth * 0.5)), 30, 6);
  await btn('mouseup', 0); await frames(2);
  o.expect('その場で離すと外れて落ちる（棚へ運ばなくてよい）', [await chipIds(), await ev(() => upgEquipped('adrenaline')), await ev(() => BENCH.open.mod.anims.some((a) => a.kind === 'fall'))], [[], false, true]);
  const y0 = await ev(() => benchToScreen(BENCH.open.mod.anims.find((a) => a.kind === 'fall').ghost.position)[1]);
  // 最初は少し跳ね上がるので、下へ動くまで待つ（消えたら画面外まで落ちたということ）
  await o.waitFor((y0) => { const a = BENCH.open.mod.anims.find((q) => q.kind === 'fall'); return !a || benchToScreen(a.ghost.position)[1] > y0 + 20; }, 3000, y0);
  const y1 = await ev(() => { const a = BENCH.open.mod.anims.find((q) => q.kind === 'fall'); return a ? benchToScreen(a.ghost.position)[1] : 99999; });
  o.expectTrue('下へ落ちていく', y1 > y0, [y0, y1]);
  await settle();
  o.expect('画面の外へ消えたら所持品に戻る（行が光る・複製は残らない）', [await ev(() => { const li = [...benchUi.invList.children].find((q) => q.dataset.id === 'adrenaline'); return [li.classList.contains('back'), li.classList.contains('eq')]; }), await ghosts(), await ev(() => upgOwned('adrenaline'))], [[true, false], 0, true]);
  // パーツも同じ（その場で離すと落ちる）
  await dragFromList('vulcan', await partScreen('vulcan')); await settle();
  const vp = await partScreen('vulcan');
  await moveTo(vp[0], vp[1]); await btn('mousedown', 0);
  const thV = await ev(() => BENCH.open.mod.pull.threshold);
  await moveTo(vp[0] + thV * 1.3, vp[1] - thV * 0.3, 8);
  await moveTo(await ev(() => Math.round(innerWidth * 0.55)), 40, 6);
  await btn('mouseup', 0); await frames(2);
  o.expect('パーツもその場で離すと落ちて外れる（同じスロットのメガビームは先に外れていた）', [await ev(() => UPG.save.parts.headAction), await ev(() => BENCH.open.mod.anims.some((a) => a.kind === 'fall'))], [null, true]);
  await settle();
  o.expect('（バルカン砲は所持品）', await ev(() => upgOwned('vulcan') && !upgEquipped('vulcan')), true);
  // アドレナリンを元の場所に付け直しておく
  await dragFromList('adrenaline', await headScreen(pA)); await settle();
  o.expect('付け直せる', await chipIds(), ['adrenaline']);
  // 抜いて別の場所へ刺し直す
  const p0 = await ev(() => upgChipEntry('adrenaline').p.slice());
  const as1 = await chipScreen('adrenaline', 1.06);
  await moveTo(as1[0], as1[1]); await btn('mousedown', 0);
  await moveTo(as1[0] - th * 1.4, as1[1], 8);
  const to1 = await headScreen([0.1, 0.18, -0.1]);
  await moveTo(to1[0], to1[1], 6);
  await btn('mouseup', 0); await settle();
  o.expect('抜いて別の場所に刺し直せる（移動）', await ev((p0) => { const p = upgChipEntry('adrenaline').p; return [UPG.save.chips.length, Math.hypot(p[0] - p0[0], p[1] - p0[1], p[2] - p0[2]) > 0.05]; }, p0), [1, true]);
  // 右クリックで引き抜きを取り消す
  const as2 = await chipScreen('adrenaline', 1.06);
  await moveTo(as2[0], as2[1]); await btn('mousedown', 0); await moveTo(as2[0] + th * 0.5, as2[1], 3);
  await btn('mousedown', 2); await btn('mouseup', 2); await btn('mouseup', 0); await settle();
  o.expect('右クリックで引き抜きを取り消し', [await chipIds(), await ev(() => !BENCH.open.mod.pull && benchObjOf('adrenaline').visible)], [['adrenaline'], true]);
  // パーツも引き抜ける（しきい値は重め）。ジェットパックは後頭部なので D で頭を回して見る
  await page.keyboard.down('KeyD'); await o.waitFor(() => BENCH.open.mod.spin > 2.6, 4000); await page.keyboard.up('KeyD'); await frames(2);
  const js = await partScreen('jetpack');
  await moveTo(js[0], js[1]); await frames(2);
  const hovJ = await ev(() => BENCH.open.mod.hover);
  o.expect('パーツにもカーソルが合う', hovJ && hovJ.id, 'jetpack');
  await btn('mousedown', 0);
  const thJ = await ev(() => BENCH.open.mod.pull.threshold);
  o.expectTrue('パーツの引き抜きはチップより重い', thJ > th, [th, thJ]);
  await moveTo(js[0] + thJ * 1.3, js[1], 8);
  const rj = await rowPos('jetpack');
  await moveTo(rj[0], rj[1]); await btn('mouseup', 0); await settle();
  o.expect('ジェットパックを外した', await ev(() => UPG.save.parts.jump), null);
  await page.keyboard.down('KeyA'); await o.waitFor(() => BENCH.open.mod.spin < 0.2, 4000); await page.keyboard.up('KeyA'); await frames(2);
  // Esc（ロック解除）をドラッグの途中で → 何も変わらずに終わる
  const before = await save();
  await dragFromList('jetpack', await partScreen('jetpack'), false);
  await esc();
  o.expect('ドラッグ中に Esc：機械が閉じる・セーブは変わらない・複製は残らない', [await ev(() => !!BENCH.open), await save(), await ghosts()], [false, before, 0]);
  await toModify();
  const as3 = await chipScreen('adrenaline', 1.06);
  await moveTo(as3[0], as3[1]); await btn('mousedown', 0); await moveTo(as3[0] - th * 1.4, as3[1], 8);
  o.expect('（引き抜いた状態）', await ev(() => BENCH.open.mod.drag && BENCH.open.mod.drag.from), 'head');
  await esc();
  o.expect('引き抜いた途中で Esc：チップは頭に残る', [await save(), await ghosts()], [before, 0]);
  // 素早く何度も付け替えても、無くなったり増えたりしない
  await toModify();
  for (let k = 0; k < 3; k++) {
    await dragFromList('vulcan', await partScreen('vulcan'));
    await dragFromList('megabeam', await partScreen('megabeam'));
    await dragFromList('dopamine', await chipScreen('adrenaline', 1.06));
    await dragFromList('adrenaline', await chipScreen('dopamine', 1.06));
  }
  await settle();
  o.expect('素早い付け替え：所持品は7品のまま・装着の重複なし', await ev(() => [UPG_ITEMS.every((i) => upgOwned(i.id)), new Set(UPG.save.chips.map((c) => c.id)).size === UPG.save.chips.length, UPG.save.parts.headAction, UPG.save.chips.map((c) => c.id), benchUi.invList.children.length]), [true, true, 'megabeam', ['adrenaline'], 4]);
  o.expect('複製（半透明・飛んでいく物）が残っていない', await ghosts(), 0);
  await esc();

  /* ================= F：効果 ================= */
  o.section('F：効果（倍率の掛け合わせ・外すと消える・積み上がらない）');
  const setEq = (ids) => ev((ids) => {
    UPG.save.chips = []; UPG.save.parts = { headAction: null, jump: null, headAttack: null }; UPG.save.chipLimitBonus = 5;
    for (const id of ids) BKUpg.equip(id);
    UPG.save.chipLimitBonus = 0; upgSave();
    UPG.dopa.hits = 0; UPG.dopa.stage = 0; UPG.neural.t = 0;
    return [UPG.save.chips.map((c) => c.id), UPG.save.parts];
  }, ids);
  const muls = () => ev(() => [upgAttackMul(), upgAttackSpeedMul(), upgMoveMul(), upgDamageTakenMul(), upgBleedMul()].map((v) => +v.toFixed(4)));
  await key('KeyG', 400);
  await setEq([]);
  o.expect('何も付けていない：全部 1', await muls(), [1, 1, 1, 1, 1]);
  await setEq(['dopamine']);
  await enemyAhead(4);
  const hits = (n) => ev(async (n) => { for (let i = 0; i < n; i++) { const en = window.__en; en.hp = en.maxHp; applyDamage(en, 1); await new Promise((r) => requestAnimationFrame(r)); } return [UPG.dopa.hits, UPG.dopa.stage]; }, n);
  o.expect('ドーパミン：9ヒットでは段階0', await hits(9), [9, 0]);
  o.expect('10ヒットで段階1（攻撃・移動 +10%）', [await hits(1), (await muls()).slice(0, 3)], [[10, 1], [1.1, 1, 1.1]]);
  await frames(2);
  o.expect('HUD にヒット数と段階', await ev(() => document.querySelector('#upgBuffs .dopa').textContent), 'ドーパミン10HIT ・ 段階1 ・ 0/10');
  o.expect('40ヒットでも最大3段階（+30%）', [await hits(30), (await muls()).slice(0, 3)], [[40, 3], [1.3, 1, 1.3]]);
  o.expect('攻撃力が実際に上がる（10 → 13）', await ev(() => { const en = window.__en; en.hp = 100; applyDamage(en, 10); return +(100 - en.hp).toFixed(2); }), 13);
  o.expect('同じ敵への同じフレームの2回目は数えない', await ev(() => { const h = UPG.dopa.hits; const en = window.__en; en.hp = en.maxHp; UPG.frame++; applyDamage(en, 1); applyDamage(en, 1); return UPG.dopa.hits - h; }), 1);
  await ev(() => { player.hp = 100; player.guard = false; damagePlayer(5); player.hp = 100; });
  o.expect('敵から攻撃を受けるとリセット', [await ev(() => [UPG.dopa.hits, UPG.dopa.stage]), (await muls()).slice(0, 3)], [[0, 0], [1, 1, 1]]);
  await setEq(['dopamine', 'vulcan']);
  await enemyAhead(4); await aimCam();
  await page.keyboard.down('KeyE'); await wait(500); await page.keyboard.up('KeyE'); await wait(100);
  const vh = await ev(() => [UPG.vulcan.shots, UPG.dopa.hits]);
  o.expectTrue('バルカン砲の連射も1発ずつヒットに数える', vh[1] >= 4, vh);
  await ev(() => { UPG.dopa.hits = 12; UPG.dopa.stage = 1; });
  await toHead();
  await wait(1200);
  o.expect('出血ではリセットしない', await ev(() => [UPG.dopa.hits, UPG.dopa.stage, player.hp < 100]), [12, 1, true]);
  await key('KeyG', 400);
  await setEq(['adrenaline']);
  const adre = (hp) => ev((hp) => { player.hp = hp; const r = [+upgAttackMul().toFixed(3), +upgAttackSpeedMul().toFixed(3)]; return r; }, hp);
  o.expect('アドレナリン：肉体の残りHP 100%・51% では無効', [await adre(100), await adre(51)], [[1, 1], [1, 1]]);
  o.expect('50%以下 +10%・30%以下 +20%・10%以下 +30%（攻撃速度は上がらない）', [await adre(50), await adre(31), await adre(30), await adre(11), await adre(10), await adre(3)],
    [[1.1, 1], [1.1, 1], [1.2, 1], [1.2, 1], [1.3, 1], [1.3, 1]]);
  await ev(() => { player.hp = 25; });
  await frames(2);
  o.expect('HUD に段階', await ev(() => [document.querySelector('#upgBuffs .adre').classList.contains('on'), document.querySelector('#upgBuffs .adre').textContent]), [true, 'アドレナリン攻撃力 +20%']);
  o.expect('攻撃力が実際に上がる（HP25%：10 → 12）', await ev(() => { const en = enemies.find((e) => !e.boss && e.state !== E.DEAD && e.group.visible); en.hp = 100; applyDamage(en, 10); return +(100 - en.hp).toFixed(2); }), 12);
  o.expect('頭モードでは無効（肉体がない）', await ev(() => { const s = state; state = S.HEAD; player.hp = 5; const m = upgAttackMul(); state = s; player.hp = 100; return m; }), 1);
  await setEq(['neural']);
  o.expect('神経伝達チップ：乗り換え前は無効', await muls(), [1, 1, 1, 1, 1]);
  await ev(() => upgOnBodyConnected());
  o.expect('体を乗り換えた後 5秒 移動速度+30%（攻撃速度は上がらない）', [await ev(() => +UPG.neural.t.toFixed(1)), await muls()], [5, [1, 1, 1.3, 1, 1]]);
  await wait(1000);
  await ev(() => upgOnBodyConnected());
  o.expect('再度乗り換えると時間が戻る・重ねがけしない', [await ev(() => +UPG.neural.t.toFixed(1)), await muls()], [5, [1, 1, 1.3, 1, 1]]);
  await ev(() => { UPG.neural.t = 0.05; });
  await wait(200);
  o.expect('時間が切れると元に戻る', await muls(), [1, 1, 1, 1, 1]);
  await key('KeyG', 400);
  await ev(() => { const en = enemies.find((e) => !e.boss && e.state !== E.DEAD && e.group.visible); applyDamage(en, 999); });
  await wait(300);
  await toHead();
  await ev(() => { window.__corpse = corpses[corpses.length - 1]; startPossess(window.__corpse); });
  await o.waitFor(() => !!possess, 3000);
  o.expect('乗り移る前は発動していない', await ev(() => UPG.neural.t), 0);
  await o.waitFor(() => state === 'HUMAN' && !possess, 6000);
  o.expect('実際に死体へ乗り移ると発動', await ev(() => UPG.neural.t > 3), true);
  const walk = async () => { await key('KeyG', 400); await ev(() => { UPG.neural.t = UPG_CFG.chips.neural.time; }); const z0 = await ev(() => playerPos.z); await hold('KeyW', 600); return ev((z0) => Math.abs(playerPos.z - z0), z0); };
  const fast = await walk();
  await setEq([]);
  const slow = await walk();
  o.expectTrue('発動中は W で歩くと実際に速い（外すと戻る）', fast > slow * 1.15, [fast, slow]);
  await setEq(['coagulant']);
  o.expect('血液凝固チップ：出血 0.7', (await muls())[4], 0.7);
  const bleed = async (ids) => {
    await setEq(ids); await key('KeyG', 400); await toHead();
    const h0 = await ev(() => player.hp); const t0=await ev(()=>bleedTicks);
    await o.waitFor(t=>bleedTicks>=t+4,5000,t0); const [h1,t1] = await ev(()=>[player.hp,bleedTicks]);
    await key('KeyG', 400);
    return +((h0-h1)*4/Math.max(1,t1-t0)).toFixed(2);
  };
  const bl0 = await bleed([]), bl1 = await bleed(['coagulant']);
  o.expectTrue('頭モードの実際の出血も約3割減る', bl1 > bl0 * 0.55 && bl1 < bl0 * 0.85, [bl0, bl1]);
  await setEq(['dopamine', 'neural', 'coagulant']);
  await ev(() => { UPG.dopa.hits = 20; UPG.dopa.stage = 2; upgOnBodyConnected(); });
  o.expect('掛け合わせ（移動 1.2 × 1.3 = 1.56）', (await muls())[2], 1.56);
  const m1 = await muls(); await frames(10); const m2 = await muls();
  o.expect('毎フレーム計算しても積み上がらない', m2, m1);
  await ev(() => { upgRemoveChip('neural'); upgOnItemRemoved('neural'); });
  o.expect('外すとその分だけ消える（ドーパミン・凝固は残る）', (await muls()), [1.2, 1, 1.2, 1, 0.7]);

  o.section('F：改造パーツの動作（メガビーム・バルカン砲・ジェットパック）');
  await setEq(['megabeam']); await key('KeyG', 400);
  await ev(() => { UPG.beam.cd = 0; UPG.beam.spent = false; });
  await enemyAhead(4); await aimCam();
  const bhp = await ev(() => window.__en.hp);
  await page.keyboard.down('KeyE'); await wait(500);
  o.expect('メガビーム：E で照射して HP が減る', await ev((h) => [UPG.beam.on, window.__en.hp < h], bhp), [true, true]);
  await page.keyboard.up('KeyE'); await wait(100);
  o.expect('使用後のクールタイム 60秒', await ev(() => [UPG.beam.on, UPG.beam.cd > 59, UPG.beam.cd <= 60]), [false, true, true]);
  await setEq(['vulcan']); await enemyAhead(4); await aimCam();
  await ev(() => { UPG.vulcan.heat = 0; UPG.vulcan.over = 0; });
  const vs0 = await ev(() => [window.__en.hp, window.__en.stun]);
  await page.keyboard.down('KeyE'); await wait(350); await page.keyboard.up('KeyE'); await wait(100);
  o.expect('バルカン砲：スタン値が増え、HP は減らない', await ev((v) => [window.__en.stun > v[1], window.__en.hp === v[0]], vs0), [true, true]);
  await ev(() => { window.__en.stun = 0; window.__en.cooldown = 99; UPG.vulcan.heat = UPG_CFG.vulcan.heatMax - 0.3; });
  await page.keyboard.down('KeyE'); await wait(700);
  const ov = await ev(() => [UPG.vulcan.over > 0, UPG.vulcan.on, UPG.vulcan.shots]);
  await wait(300);
  o.expect('撃ち続けるとクールタイム（オーバーヒートで止まる）', [ov[0], ov[1], await ev((n) => UPG.vulcan.shots === n, ov[2])], [true, false, true]);
  o.expect('HUD に冷却中', await ev(() => document.querySelector('#upgSkill span').textContent.indexOf('冷却中') > 0), true);
  await page.keyboard.up('KeyE');
  await ev(() => { UPG.vulcan.over = 0.05; });
  await wait(200);
  await page.keyboard.down('KeyE'); await wait(250);
  o.expect('冷えるとまた撃てる', await ev(() => UPG.vulcan.on), true);
  await page.keyboard.up('KeyE');
  await setEq([]); await enemyAhead(4); await aimCam();
  await ev(() => { UPG.beam.cd = 0; UPG.beam.spent = false; window.__shots = UPG.vulcan.shots; });
  await page.keyboard.down('KeyE'); await wait(300);
  o.expect('何も付けていなければ E は何も出ない', await ev(() => [UPG.beam.on, UPG.vulcan.on, UPG.vulcan.shots === window.__shots]), [false, false, true]);
  await page.keyboard.up('KeyE');
  const airTime = async () => {
    await key('KeyG', 400); await toHead();
    await page.keyboard.down('Space');
    const t0 = Date.now(); await wait(100);
    while (Date.now() - t0 < 4000) { const g = await ev(() => headGrounded); if (g && Date.now() - t0 > 200) break; await wait(40); }
    const t = Date.now() - t0;
    await page.keyboard.up('Space'); await wait(300);
    return t;
  };
  await setEq([]);
  const a0 = await airTime();
  await setEq(['jetpack', 'vulcan']); await ev(() => { UPG.jet.fuel = UPG_CFG.jet.fuel; });
  const a1 = await airTime();
  o.expectTrue('ジェットパック：頭モードでジャンプ長押しで飛ぶ（バルカン砲と同時装備）', a0 < 1000 && a1 > 1500, [a0, a1]);
  await setEq([]); await key('KeyG', 400); await toHead(); await enemyAhead(1.0);
  await btn('mousedown', 0); await btn('mouseup', 0); await wait(100);
  o.expect('鉄の足は削除：頭モードの左クリックは何もしない', await ev(() => [window.__en.hp === window.__en.maxHp, upgHasAction('ironLegs')]), [true, false]);
  await key('KeyG', 400);

  o.section('経験値：Tab で所持 XP・死亡で 20% 失う');
  await ev(() => { UPG.save.xp = 1000; upgSave(); UPG.xpHud.on = false; });
  await frames(2);
  o.expect('普段は右上の XP は出ていない', await ev(() => upgUi.xp.classList.contains('hidden')), true);
  await key('Tab', 150);
  o.expect('Tab（目標の表示）で右上に所持 XP', await ev(() => [objectiveOpen, !upgUi.xp.classList.contains('hidden'), upgUi.xpVal.textContent]), [true, true, '1,000']);
  await wait(2500);
  o.expect('Tab で開いているあいだは消えない', await ev(() => !upgUi.xp.classList.contains('hidden')), true);
  await key('Tab', 150);
  o.expect('閉じると消える', await ev(() => upgUi.xp.classList.contains('hidden')), true);
  await ev(() => { player.hp = 0; });
  await frames(3);
  o.expect('死亡すると所持 XP の 20% を失う（1,000 → 800）・右上に減った分', [(await save()).xp, await ev(() => [!upgUi.xp.classList.contains('hidden'), upgUi.xpDelta.textContent, upgUi.xpDelta.className])], [800, [true, '−200', 'down']]);
  await frames(5);
  o.expect('1回の死亡で1回だけ', (await save()).xp, 800);
  await key('KeyG', 600);
  await toHead(); await ev(() => { player.hp = 0; }); await frames(4);
  o.expect('頭モードで死んでも（800 → 640）・購入品は失わない', [(await save()).xp, await ev(() => UPG_ITEMS.every((i) => upgOwned(i.id)))], [640, true]);
  o.expect('割合は調整できる', await ev(() => UPG_CFG.deathXpLoss), 0.2);
  await key('KeyG', 600);

  o.section('耐性剤：拾うとチップの装着上限が永続的に増える');
  await ev(() => { UPG.save.chipLimitBonus = 0; for (const k in UPG.save.collected) UPG.save.collected[k] = UPG.save.collected[k].filter((x) => x.indexOf('tol:') !== 0); upgSave(); });
  await toSafe();
  o.expect('セーフルームに耐性剤（仮モデル）がある・上限は 2', await ev(() => [STG.L.tolerance.length, STG.L.tolerance[0].g.visible, upgChipLimit()]), [1, true, 2]);
  await ev(() => { const t = STG.L.tolerance[0].g.position; playerPos.set(t.x + 1.5, 0, t.z); });
  await frames(3);
  o.expect('離れていると取れない', await ev(() => upgChipLimit()), 2);
  await ev(() => { const t = STG.L.tolerance[0].g.position; playerPos.set(t.x + 0.3, 0, t.z); });
  await frames(3);
  o.expect('触れると取れて上限 +1（3）・消える・通知', await ev(() => [upgChipLimit(), STG.L.tolerance[0].g.visible, upgUi.toast.querySelector('b').textContent]), [3, false, '耐性剤を入手']);
  await toSafe();
  o.expect('取った耐性剤は二度と出ない', await ev(() => [STG.L.tolerance[0].g.visible, upgChipLimit()]), [false, 3]);
  await toModify();
  o.expect('付け替え画面に反映（チップ 0 / 3・タブにも）', await ev(() => [benchUi.chipCount.textContent, benchUi.tabs[0].textContent.indexOf('/3') > 0]), ['チップ 0 / 3', true]);
  await esc();
  await ev(() => { stageEnterArea('1-1'); });
  await o.waitFor(() => !STG.fade && STG.area === '1-1', 10000);
  o.expect('ステージにも置ける（1-1 の隠し部屋）', await ev(() => STG.L.tolerance.map((q) => q.id)), ['tol-hr1']);
  await ev(() => { for (const id in STG.enc) STG.enc[id].state = 'cleared'; const t = STG.L.tolerance[0].g.position; playerPos.set(t.x, 0, t.z + 0.3); });
  await frames(3);
  o.expect('2個目で上限 4', await ev(() => upgChipLimit()), 4);
  await toSafe();
  await ev(() => { UPG.save.chipLimitBonus = 0; upgSave(); });

  /* ================= G：保存・持ち越し ================= */
  o.section('G：保存（機械の出入り・人間/頭・体の入れ替え・ステージ移動・死亡・再読み込み）');
  await setEq(['megabeam', 'jetpack']);
  await toSafe();
  await toModify();
  await dragFromList('dopamine', await headScreen([0.1, 0.18, -0.1])); await settle();
  await dragFromList('coagulant', await headScreen([-0.12, 0.16, -0.1])); await settle();
  await esc();
  const snap = await save();
  o.expect('装着内容', [snap.chips.map((c) => c.id), snap.parts], [['dopamine', 'coagulant'], { headAction: 'megabeam', jump: 'jetpack', headAttack: null }]);
  await openBench(); await key('KeyS', 60); await key('KeyF', 200);
  o.expect('機械に入り直すと同じ位置・向き', await ev(() => UPG.save.chips.every((c) => { const m = benchObjOf(c.id); return m.position.distanceTo(new THREE.Vector3().fromArray(c.p)) < 1e-6 && m.quaternion.angleTo(new THREE.Quaternion().fromArray(c.q)) < 1e-6; })), true);
  await esc();
  const rigOk = () => ev(() => { const it = upgPlayerRig.userData.items; return UPG.save.chips.every((c) => it.chips[c.id] && it.chips[c.id].position.distanceTo(new THREE.Vector3().fromArray(c.p)) < 1e-6) && Object.values(UPG.save.parts).filter(Boolean).every((id) => !!it.parts[id]); });
  o.expect('プレイヤーの頭にも同じ物が同じ位置に付く', await rigOk(), true);
  await toHead();
  o.expect('頭モードでも付いて、頭に追従する', [await rigOk(), await ev(() => upgPlayerRig.parent === headMesh && headMesh.visible)], [true, true]);
  await key('KeyG', 400);
  await ev(() => { const en = enemies.find((e) => !e.boss && e.state !== E.DEAD && e.group.visible); applyDamage(en, 999); });
  await wait(300);
  await toHead();
  await ev(() => { window.__corpse = corpses[corpses.length - 1]; startPossess(window.__corpse); });
  await o.waitFor(() => !!possess, 3000);
  await o.waitFor(() => state === 'HUMAN' && !possess, 6000);
  const sv = await save();
  o.expect('体を入れ替えても同じ', [sv.owned, sv.parts, sv.chips, await rigOk()], [snap.owned, snap.parts, snap.chips, true]);
  Object.assign(snap, sv);
  await ev(() => { stageEnterArea('1-1'); });
  await o.waitFor(() => !STG.fade && STG.area === '1-1', 10000);
  await ev(() => { player.hp = 0; });
  await o.waitFor(()=>BKResult.snapshot()?.ready,10000);await key('KeyF',100);
  await o.waitFor(() => !STG.fade && !(STG.dead > 0) && player.hp > 0, 12000);
  const sd = await save();
  o.expect('ステージ移動・死亡しても所持・装着は同じ（XP だけ 20% 減る）', [sd.owned, sd.parts, sd.chips, sd.xp], [snap.owned, snap.parts, snap.chips, snap.xp - Math.floor(snap.xp * 0.2)]);
  Object.assign(snap, sd);
  await page.reload(); await wait(1500); await page.click('#bkResume'); await wait(600);
  o.expect('再読み込み後も同じ（所持・装着・位置・XP）', await save(), snap);
  o.expect('再読み込み後も頭に付いている', await rigOk(), true);
  await ev(() => localStorage.setItem('bk.player', JSON.stringify({ version: 1, xp: 1234, totalXp: 5000, owned: { jetpack: true, beam: true, vulcan: true }, headSkill: 'beam', chipsOwned: ['adrenaline'], chipsEquipped: ['adrenaline', null], collected: { '1-1': ['chip-hr1'] } })));
  await page.reload(); await wait(1500); await page.click('#bkResume'); await wait(500);
  o.expect('版1 → 版2：XP と購入品を引き継ぎ、旧チップは捨てる', await save(), { version: 2, xp: 1234, totalXp: 5000, owned: { jetpack: true, vulcan: true, megabeam: true }, parts: { headAction: 'megabeam', jump: 'jetpack', headAttack: null }, chips: [], chipLimitBonus: 0, collected: {}, flags: {} });
  await ev(() => localStorage.setItem('bk.player', JSON.stringify({ version: 2, xp: 777, totalXp: 900, owned: { limiter: true, ironlegs: true, dopamine: true, vulcan: true },
    parts: { headAction: 'vulcan', jump: null, headAttack: 'ironlegs' }, chips: [{ id: 'limiter', p: [0, 0.236, 0], q: [0, 0, 0, 1] }, { id: 'dopamine', p: [0.1, 0.2, 0.1], q: [0, 0, 0, 1] }], chipLimitBonus: 1, collected: { safe: ['xp001'] } })));
  await page.reload(); await wait(1500); await page.click('#bkResume'); await wait(500);
  o.expect('削除したアイテム（リミッター解除・鉄の足）を装着していた古いセーブ：安全に外れ、ほかは維持', await ev(() => [UPG.save.xp, UPG.save.owned, UPG.save.parts, UPG.save.chips.map((c) => c.id), UPG.save.chipLimitBonus, UPG.save.collected, upgDamageTakenMul(), upgBleedMul(), upgMoveMul()]),
    [777, { dopamine: true, vulcan: true }, { headAction: 'vulcan', jump: null, headAttack: null }, ['dopamine'], 1, { safe: ['xp001'] }, 1, 1, 1]);
  o.expect('（エラーなく頭に付く）', await ev(() => Object.keys(upgPlayerRig.userData.items.chips).concat(Object.keys(upgPlayerRig.userData.items.parts))), ['dopamine', 'vulcan']);
  await ev(() => localStorage.setItem('bk.player', '{ broken json'));
  await page.reload(); await wait(1500); await page.click('#bkResume'); await wait(500);
  o.expect('壊れたセーブ → 初期値で起動', await ev(() => [UPG.save.xp, UPG.save.version]), [0, 2]);
  await ev(() => localStorage.setItem('bk.player', JSON.stringify({ version: 2, xp: -5, owned: { dopamine: true, hack: true, vulcan: true }, parts: { headAction: 'megabeam', jump: 'vulcan' },
    chips: [{ id: 'dopamine', p: [0, 0.2, 0], q: [0, 0, 0, 1] }, { id: 'dopamine', p: [0, 0.2, 0], q: [0, 0, 0, 1] }, { id: 'limiter', p: [0, 0, 0], q: [0, 0, 0, 1] }, { id: 'x' }] })));
  await page.reload(); await wait(1500); await page.click('#bkResume'); await wait(500);
  o.expect('不正な値は捨てる（未所持・別スロット・重複・不明）', await ev(() => [UPG.save.xp, UPG.save.owned, UPG.save.parts, UPG.save.chips.map((c) => c.id)]), [0, { dopamine: true, vulcan: true }, { headAction: null, jump: null, headAttack: null }, ['dopamine']]);

  /* ================= ステージの登録（ID 重複・上書き防止） ================= */
  o.section('ステージ登録：ID 重複を拒否・更新は明示したときだけ・未対応要素は警告');
  o.expect('同梱のステージは問題なし', await ev(() => ['safe', '1-1', '1-2'].map((id) => validateStageDef(BK_STAGES[id]).errors.length + validateStageDef(BK_STAGES[id]).warnings.length)), [0, 0, 0]);
  o.expect('既存の ID（1-1）では登録できない', await ev(() => { const r = BK_registerStage({ id: '1-1', kind: 'stage', origin: [0, 0, 0], spawn: { x: 0, z: 0 }, spaces: [{ id: 'a', type: 'room', r: [-2, 2, -2, 2] }] }); return [r.ok, BK_STAGES['1-1'].title]; }), [false, '第三検体処理区画']);
  const mini = (id, extra) => Object.assign({ id, label: 'TEST ' + id, title: 'テスト ' + id, kind: 'stage', selectable: true, origin: [900, 0, 0], fog: { color: 0, near: 3, far: 30 }, ambient: { hemi: 0.5, dir: 0.2 },
    spawn: { x: 0, z: 2, yaw: 0 }, spaces: [{ id: 'r', type: 'room', r: [-4, 4, -4, 4], h: 4 }], goal: { door: 'g', x: 0, z: -3, r: 2 }, missions: [] }, extra || {});
  o.expect('新しい ID は2つとも登録できる', await ev((d) => [BK_registerStage(d[0]).ok, BK_registerStage(d[1]).ok], [mini('test-a'), mini('test-b', { origin: [960, 0, 0] })]), [true, true]);
  o.expect('経験値の塊はどのステージのデータにも置ける（汎用・警告なし）', await ev((d) => { const r = BK_registerStage(d); return [r.ok, r.warnings.length]; }, mini('test-xp', { origin: [1020, 0, 0], xpOrbs: [{ id: 'a', x: 0, z: 0, xp: 50 }] })), [true, 0]);
  o.expect('受付の一覧に並ぶ', await ev(() => Object.keys(BK_STAGES).filter((k) => BK_STAGES[k].selectable)), ['1-1', '1-2', 'll-1-3', 'test-a', 'test-b', 'test-xp']);
  await ev(() => { stageEnterArea('test-xp'); });
  await o.waitFor(() => !STG.fade && STG.area === 'test-xp', 10000);
  o.expect('別のステージでも塊が出て、触れると取れる（50XP）', await ev(async () => { const x0 = UPG.save.xp; const q = STG.L.xpOrbs[0]; playerPos.set(q.g.position.x, 0, q.g.position.z); for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(r)); return [STG.L.xpOrbs.length, UPG.save.xp - x0]; }), [1, 50]);
  await toSafe();
  o.expect('未対応の要素は警告に残る', await ev((d) => BK_registerStage(d).warnings.some((w) => w.indexOf('hologram') >= 0), mini('test-c', { hologram: [1] })), true);
  o.expect('更新の指定なしでは上書きしない', await ev((d) => [BK_registerStage(d).ok, BK_STAGES['test-a'].title], mini('test-a', { title: '別物' })), [false, 'テスト test-a']);
  o.expect('update と新しい version なら更新できる', await ev((d) => [BK_registerStage(d, { update: true }).ok, BK_STAGES['test-a'].title], mini('test-a', { title: '更新版', version: 2 })), [true, '更新版']);
  o.expect('壊れた定義は登録しない', await ev(() => BK_registerStage({ id: 'bad id', kind: 'stage' }).ok), false);
  await ev(() => { for (const k of ['test-a', 'test-b', 'test-c', 'test-xp']) delete BK_STAGES[k]; window.BK_STAGE_LOG.length = 0; });
  o.errors.splice(0, o.errors.length, ...o.errors.filter((e) => e.indexOf('[BK stage') < 0));

  await o.finish();
})();
