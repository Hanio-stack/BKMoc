// 死体の時間経過による消失をなくす。旧版の比較は BK_CORPSE_BASELINE=1。
// 60fps の映像確認は BK_CORPSE_RECORD=1。実ゲームを固定ステップで進めて収録。
const { open } = require('./h');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
(async () => {
  const baseline = process.env.BK_CORPSE_BASELINE === '1';
  const record = process.env.BK_CORPSE_RECORD === '1';
  const o = await open({ w: 960, h: 540 });
  const { page } = o, ev = (f, a) => page.evaluate(f, a);
  const dir = path.join(__dirname, 'shots', baseline ? 'corpse-before' : 'corpse-after');
  fs.mkdirSync(dir, { recursive: true });
  let passes = 0, frames = 0, capture = record;
  const check = (label, actual, expected) => {
    assert.deepStrictEqual(actual, expected, label);
    console.log('PASS ' + label + ' ' + JSON.stringify(actual)); passes++;
  };
  const cdp = await o.ctx.newCDPSession(page);
  const shot = async name => {
    const s = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 88, fromSurface: true });
    fs.writeFileSync(path.join(dir, name + '.jpg'), Buffer.from(s.data, 'base64'));
  };
  const step = async n => {
    if (capture) {
      for (let i = 0; i < n; i++) {
        await ev(() => animate());
        await shot(String(++frames).padStart(5, '0'));
      }
    } else await ev(n => { for (let i = 0; i < n; i++) animate(); }, n);
  };
  const tap = k => page.keyboard.press(k);
  // 参照はゲーム側に保持して、死体の個体が生き残っているか（配列、描画、DOM）を確認。
  const status = () => ev(() => {
    const c = window.__corpse, body = window.__own;
    const exists = c => !!c && corpses.includes(c);
    return { state, world: worldTime, playerHp: player.hp,
      targetHp: window.__enemy?.hp, targetDead: window.__enemy?.state === E.DEAD,
      present: exists(c), fuse: c?.fuse, rendered: !!c && c.group.parent === scene && c.group.visible,
      targetConnected: !!c && c.el.isConnected, color: c?.stump.material.color.getHex(),
      ownPresent: exists(body), ownHp: body?.hp, ownFuse: body?.fuse, ownArms: body ? [body.arms.LEFT.hp, body.arms.RIGHT.hp] : [],
      arms: [player.arms.LEFT.hp, player.arms.RIGHT.hp], used: player.skill.used, skill: player.skill.kind, resource: player.resource };
  });
  try {
    await ev(() => { window.requestAnimationFrame = () => 0; });
    await page.waitForTimeout(200);
    await ev(() => { clock.getDelta = () => 1 / 60; });
    await tap('KeyG'); await tap('Digit2');
    await ev(() => {
      // 単独の敵を撃破しやすい既存ハブ部屋で、HP10の瀕死状態から開始する比較用配置。
      const e = enemies[0]; window.__enemy = e;
      e.group.position.set(-11, 0, -6); e.group.rotation.y = 0;
      e.hp = 10; e.cooldown = 99; e.stun = 0; setEnemyState(e, E.IDLE);
      playerPos.set(-11, 0, -3.8); yaw = 0; pitch = 0;
      window.__corpse = null; window.__own = null;
    });
    await step(18);
    check('入力前は敵が生存', (await status()).targetHp, 10);
    await page.mouse.click(480, 270, { button: 'left' });
    await step(30);
    await ev(() => {
      window.__corpse = corpses.findLast(c => c.hp === null && Math.abs(c.group.position.x + 11) < 0.5);
      // 死体が画面中央に来るように、同じ角度で床へ視線を下げる。
      pitch = -0.42;
    });
    await step(12);
    let a = await status();
    check('実射撃で撃破', [a.targetHp, a.targetDead, a.present, a.rendered, a.targetConnected], [0, true, true, true, true]);
    await shot('at-death');
    // 旧3秒を十分超えるまで実ワールド時間を進める。
    await step(100);
    let b = await status(); await shot('at-2s');
    await step(200);
    let c = await status(); await shot('at-5s');
    console.log('COMPARISON ' + JSON.stringify({ afterDeath: a, during: b, afterWait: c, recordedFrames: frames }));
    check('ワールド時間が旧爆発時間を超えた', c.world - a.world > 3.5, true);
    if (baseline) {
      check('旧版：時間経過で死体が消え爆発ダメージが入る', [c.present, c.rendered, c.playerHp], [false, false, 88]);
      check('コンソールエラーなし', o.errors, []);
      console.log('TOTAL ' + passes); return;
    }
    check('無期限で残り首元の点滅も発生しない', [a.fuse, b.fuse, c.fuse, c.present, c.rendered, c.color === a.color], [null, null, null, true, true, true]);
    check('爆発ダメージなし', c.playerHp, a.playerHp);
    capture = false;
    // 損傷と使用済みスキルのある身体を、Q→Space の通常入力で捨てる。
    await tap('Digit6'); await tap('KeyZ');
    await ev(() => { player.hp = 64; player.arms.LEFT.hp = 65; player.arms.RIGHT.hp = 40; player.resource = 1; });
    await page.keyboard.down('KeyQ'); await step(25); await tap('Space'); await page.keyboard.up('KeyQ'); await step(1);
    await ev(() => { window.__own = corpses.findLast(c => c.hp === 64); });
    check('自分の身体を捨てて頭モードへ', [(await status()).state, (await status()).ownPresent], ['HEAD', true]);
    const d = await status();
    await step(270);
    const f = await status();
    check('旧爆発時間より長く経過した自分の身体が残る', [f.world - d.world > 3.5, f.ownPresent, f.ownFuse, f.ownHp, f.ownArms], [true, true, null, 64, [65, 40]]);
    await tap('KeyF'); await step(150);
    const own = await status();
    check('時間経過後にFで捨てた身体へ戻れる', [own.state, own.ownPresent, own.playerHp, own.arms, own.used, own.skill, own.resource],
      ['HUMAN', false, 64, [65, 40], true, 'speed', 1]);
    // 同じ敵死体がさらに時間経過しても使える（頭モードへの離脱、近接配置、F）。
    check('敵死体が10秒以上残る', [own.world - a.world > 10, own.present, own.rendered], [true, true, true]);
    await page.keyboard.down('KeyQ'); await step(25); await tap('Space'); await page.keyboard.up('KeyQ'); await step(1);
    await ev(() => { window.__own = corpses.findLast(c => c.hp === 64); playerPos.copy(window.__corpse.group.position); });
    await step(15); await tap('KeyF'); await step(150);
    const possessed = await status();
    check('時間経過後にFで敵の身体を乗っ取る', [possessed.state, possessed.present, possessed.playerHp], ['HUMAN', false, 100]);
    check('乗り換えで捨てた身体も残る', possessed.ownPresent, true);
    await tap('KeyG'); await step(1);
    check('リセット時は残った死体・UIも片付ける', await ev(() => [corpses.length, corpses.includes(window.__own), window.__own.el.isConnected, window.__own.group.parent === scene]), [3, false, false, false]);
    check('コンソールエラーなし', o.errors, []);
    console.log('TOTAL ' + passes);
  } finally { await o.browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
