// 実ブラウザのゲーム入力で高速移動を検証する。固定ステップは計測専用。
const {open}=require('./h');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const nearly=(a,b,e=0.015)=>Math.abs(a-b)<e;
(async()=>{
  const o=await open({w:960,h:540,query:'?harvest=tentacle'});
  const {page}=o,ev=(fn,arg)=>page.evaluate(fn,arg);
  let tests=0;
  const check=(label,ok,details)=>{assert.ok(ok,label+' '+JSON.stringify(details));console.log('PASS '+label+(details?' '+JSON.stringify(details):''));tests++;};
  const step=async n=>ev(n=>{for(let i=0;i<n;i++)animate();},n);
  const down=k=>page.keyboard.down(k),up=k=>page.keyboard.up(k),tap=k=>page.keyboard.press(k);
  const snapshot=()=>ev(()=>({p:playerPos.toArray(),e:LAB.enemies[1]?.group.position.toArray(),world:worldTime,
    hp:LAB.enemies[1]?.hp,used:player.skill.used,kind:player.skill.kind,remaining:bodySpeedRemaining,
    active:bodySpeedActive(),overlay:!ui.slowOverlay.classList.contains('hidden'),state,slowTimer,
    arms:asuraArms.length,armHp:[player.arms.LEFT.hp,player.arms.RIGHT.hp],playerHp:player.hp,dt:clock.getDelta()}));
  async function setup(){
    await tap('KeyT'); await tap('Digit1'); await tap('Digit6');
    // 既存の3体区画で開始位置と向きだけ揃える。敵のAI・体力・タイマーは変更しない。
    await ev(()=>{const en=LAB.enemies[1];playerPos.set(en.home.x,0,en.home.z+3.8);yaw=0;pitch=0;});
    await step(1);
  }
  try {
    await ev(()=>{window.requestAnimationFrame=()=>0;}); await page.waitForTimeout(200);
    await ev(()=>{clock.getDelta=()=>1/60;});
    await setup(); let a=await snapshot(); await down('KeyW');await step(12);await up('KeyW');let b=await snapshot();
    const normal={player:a.p[2]-b.p[2],enemy:b.e[2]-a.e[2],world:b.world-a.world};
    await setup();await tap('KeyZ');a=await snapshot();await down('KeyW');await step(12);await up('KeyW');b=await snapshot();
    const slowed={player:a.p[2]-b.p[2],enemy:b.e[2]-a.e[2],world:b.world-a.world};
    check('プレイヤーの移動は等倍、敵とワールドは0.1倍',nearly(slowed.player,normal.player)&&nearly(slowed.enemy,normal.enemy*.1)&&nearly(slowed.world,normal.world*.1),{normal,slowed});
    check('使用済み、共有スロー表示、専用アイコン',b.active&&b.used&&b.overlay&&b.kind==='speed',b);
    await tap('KeyZ');check('Z再入力で延長しない',nearly((await snapshot()).remaining,b.remaining));
    // 接続中のフレーム数で5秒を計る。ポーズは進行させない。
    await ev(()=>document.exitPointerLock());await step(60);
    check('ポーズ中タイマー停止',nearly((await snapshot()).remaining,b.remaining));
    await page.click('#bkResume');await step(287);let c=await snapshot();
    check('299フレーム目は有効',c.active&&c.remaining>0&&c.remaining<.02,c);
    await step(1);c=await snapshot();check('300フレーム＝5秒で通常速度と表示へ',!c.active&&!c.overlay&&c.used,c);
    await tap('KeyZ');await step(1);check('使用済みの体では再発動不可',!(await snapshot()).active);
    // 連続攻撃。実際のWと左右クリックで敵のHPを下げる。
    await setup();await ev(()=>{player.arms.LEFT.hp=60;player.arms.RIGHT.hp=40;});await tap('KeyZ');await down('KeyW');await step(25);await up('KeyW');
    let hp=(await snapshot()).hp;
    await page.mouse.click(480,270,{button:'left'});await step(15);
    await page.mouse.click(480,270,{button:'right'});await step(20);
    c=await snapshot();check('スロー中の左右の攻撃が実際に命中',c.hp<hp&&c.active,{before:hp,after:c.hp,remaining:c.remaining});
    check('左右の拳は命中しても耐久値を消費せず、既存の減った耐久を回復もしない',c.armHp[0]===60&&c.armHp[1]===40,c.armHp);
    // 銃腕の実入力も耐久消費を抑止。通常速度になったら再度同じ操作で消費する。
    await setup();await tap('Digit2');await tap('KeyZ');
    await page.mouse.click(480,270,{button:'left'});await page.mouse.click(480,270,{button:'right'});await step(1);
    c=await snapshot();check('高速移動中は左右の銃腕も消費なし',c.armHp.every(v=>v===100),c.armHp);
    await step(299);
    c=await snapshot();check('効果終了しても腕の耐久は維持',!c.active&&c.armHp.every(v=>v===100),c);
    await page.mouse.click(480,270,{button:'left'});await step(1);
    c=await snapshot();check('効果終了後は従来の射撃コストが戻る',c.armHp[0]<100&&c.armHp[1]===100,c.armHp);
    // 補助テスト：実ガード入力＋共通被ダメージ経路を呼び、腕だけ保護されることを確認。
    await setup();await tap('KeyZ');await down('ControlLeft');await step(1);
    let guard=await ev(()=>({guard:player.guard,result:damagePlayer(20),arms:[player.arms.LEFT.hp,player.arms.RIGHT.hp],body:player.hp}));
    check('ガードの腕ダメージも保護',guard.guard&&guard.result==='guard'&&guard.arms.every(v=>v===100)&&guard.body===100,guard);
    await up('ControlLeft');await step(1);
    let body=await ev(()=>({result:damagePlayer(20),hp:player.hp}));
    check('体自体は無敵にならない',body.result==='body'&&body.hp<100,body);

    // Qでのハーベストは同一のスローを合成し、解除後は高速移動を継続。
    await setup();await tap('KeyZ');await down('KeyQ');await step(25);c=await snapshot();
    check('ハーベストと高速移動が共存',c.state==='RISING'&&c.overlay&&c.active,c);
    await up('KeyQ');await step(30);c=await snapshot();check('ハーベスト解除後も高速移動',c.state==='HUMAN'&&c.active&&c.overlay,c);
    await down('KeyQ');await step(25);await tap('Space');await up('KeyQ');await step(1);c=await snapshot();
    check('体を捨てると高速移動終了',c.state==='HEAD'&&!c.active&&!c.overlay,c);
    await tap('KeyZ');await step(1);check('頭だけでは発動不可',!(await snapshot()).active);
    // Gリセット、別スキルに差し替え、通常スキルの回帰。
    await setup();await tap('KeyZ');await step(10);await tap('KeyG');await step(1);c=await snapshot();
    check('Gリセット後に効果残留なし',!c.active&&!c.overlay,c);
    await tap('Digit4');await tap('KeyZ');await step(20);c=await snapshot();
    check('阿修羅は従来通り4本追加',c.kind==='asura'&&c.arms===4&&c.used&&!c.active,c);
    await tap('Digit5');await ev(()=>{player.hp=40;player.arms.LEFT.hp=30;});
    await tap('KeyZ');await step(1);c=await snapshot();
    check('回復は従来通り発動',c.kind==='heal'&&c.playerHp===100&&c.arms===0&&c.used&&!c.active,c);
    await tap('Digit6');await tap('KeyZ');await step(5);await tap('Digit5');await step(1);
    check('検証用差し替えで効果残留なし',!(await snapshot()).active);
    check('コンソールエラーなし',o.errors.length===0,o.errors);
    console.log('TOTAL '+tests);
  } finally {await o.browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
