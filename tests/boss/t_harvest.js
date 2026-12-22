// 実ブラウザ：複数切断、最新予約、再斬撃、左右色、落下・回収・リセット。
const { setup } = require('./bt');
(async()=>{
 const o=await setup({query:process.env.BK_HARVEST_QUERY||'',recordVideo:process.env.BK_HARVEST_VIDEO==='1'});
 const {page,ev,wait}=o;
 try{
  o.expect('新方式が有効（通常URL、明示指定も互換）',await ev(()=>!harvestLegacy),true);
  o.expect('起動URL',await ev(()=>location.search),process.env.BK_HARVEST_QUERY||'');
  await o.startBoss();
  await ev(()=>{
    bossSetArm(bossMan,'LEFT',makeArmState(ARM.GUN,{hp:70}));
    bossSetArm(bossMan,'RIGHT',makeArmState(ARM.TENTACLE,{hp:55}));
    bossMan.cooldown=99;bossMan.riseCd=99;bossMan.gunCd=99;applyStun(bossMan,999);
  });
  await o.faceBoss(3.7);await o.rise();
  await o.tagTarget('LEFT','harvestL');o.expect('左の腕を照準',await o.aimAtEl('#harvestL'),true);
  o.expect('注視した腕だけ種類と耐久を表示',await ev(()=>{const el=document.getElementById('bkArmInfo');return !el.hidden&&el.textContent.includes('銃腕')&&el.textContent.includes('状態：良');}),true);
  await o.click('left');
  o.expect('頭上まで浮上',await o.waitFor(()=>graftArms.length===1&&graftArms[0].obj.position.y-graftArms[0].from.y>1.1,3000),true);
  await ev(()=>{graftArms[0].el.id='floatGun';});
  await wait(800);
  o.expect('Q保持中は浮遊を維持し装着しない',await ev(()=>state===S.RISING&&graftArms[0].phase==='queued'&&Math.abs(graftArms[0].obj.position.y-graftArms[0].floatY)<0.15&&player.arms.LEFT.kind===ARM.FIST),true);
  await page.screenshot({path:__dirname+'/shots/harvest_default_float.png'});
  o.expect('最初は左青・未装着',await ev(()=>[graftArms[0].key,getComputedStyle(graftArms[0].el).getPropertyValue('--harvest-color').trim(),player.arms.LEFT.kind]),['LEFT','#42a5ff','fist']);
  await o.tagTarget('RIGHT','harvestR');o.expect('もう片方を照準',await o.aimAtEl('#harvestR'),true);await o.click('left');
  o.expect('同じ側で複数切断',await o.waitFor(()=>graftArms.length===2&&graftArms[1].obj.position.y-graftArms[1].from.y>1.1,3000),true);
  await ev(()=>{graftArms[1].el.id='floatTentacle';});
  o.expect('最後に切った腕だけ左青、古い腕は白',await ev(()=>graftArms.map(g=>[g.key,g.el.dataset.side,getComputedStyle(g.el).getPropertyValue('--harvest-color').trim()])),[[null,'NONE','#f1f3f5'],['LEFT','LEFT','#42a5ff']]);
  o.expect('敵の両腕が実際に切断された',await ev(()=>['LEFT','RIGHT'].every(k=>bossMan.parts[k].parent!==bossMan.pivotRoot)),true);
  o.expect('浮いた腕を再照準',await o.aimAtEl('#floatGun'),true);
  await ev(()=>{window.__swingBefore=risingSlashSide;window.__cutCount=graftArms.length;});
  await o.click('right');
  o.expect('右赤、左青を同時予約',await ev(()=>graftArms.map(g=>[g.key,getComputedStyle(g.el).getPropertyValue('--harvest-color').trim()])),[['RIGHT','#ff454c'],['LEFT','#42a5ff']]);
  o.expect('再斬撃を再生し、複製はしない',await ev(()=>risingSlashSide!==window.__swingBefore&&graftArms.length===window.__cutCount),true);
  o.expect('再選択時に腕が浮き直す',await o.waitFor(()=>graftArms[0].reselectT<0.48&&graftArms[0].obj.position.y>graftArms[0].floatY+0.07,2000),true);
  await page.screenshot({path:__dirname+'/shots/harvest_red_blue.png'});
  // 同じ腕を反対側で再選択：他方の予約解除。腕自体は保持。
  await wait(500);o.expect('同じ腕に再照準',await o.aimAtEl('#floatGun'),true);await o.click('left');
  o.expect('左に移し、右予約なし・旧左白',await ev(()=>graftArms.map(g=>g.key)),['LEFT',null]);
  // もう一度右で触手腕を選択し、左右の装着を確認。
  await wait(500);o.expect('白い腕も再選択可能',await o.aimAtEl('#floatTentacle'),true);await o.click('right');
  o.expect('左右最終予約',await ev(()=>graftArms.map(g=>g.key)),['LEFT','RIGHT']);
  await page.keyboard.up('KeyQ');
  o.expect('FPS復帰後に両腕装着',await o.waitFor(()=>state===S.HUMAN&&!graftArms.length&&player.arms.LEFT.kind===ARM.GUN&&player.arms.RIGHT.kind===ARM.TENTACLE,5000),true);
  o.expect('耐久保持',await ev(()=>[player.arms.LEFT.hp,player.arms.RIGHT.hp]),[70,55]);
  o.expect('格納完了・予約マーカーなし',await o.waitFor(()=>!harvestRetracts.length&&!document.querySelector('.harvest-arm'),3000),true);
  await page.screenshot({path:__dirname+'/shots/harvest_attached.png'});
  // 非予約腕の落下・再取得・グループモデルの寿命終了。
  await o.rise();
  await ev(()=>{
    for(const kind of [ARM.GUN,ARM.FIST]){
      const obj=buildRackArm(kind);obj.position.copy(playerPos).add(new THREE.Vector3(0,1,-2));scene.add(obj);
      startArmGraft(obj,'LEFT',obj.position.clone(),makeArmState(kind,{hp:40,tag:kind==='gun'?'TEST_DROP':null}));
    }
  });
  o.expect('3本目以降と同側の追加取得も可能',await ev(()=>{
    for(let i=0;i<2;i++){const obj=buildRackArm(ARM.FIST);obj.position.copy(playerPos).add(new THREE.Vector3(i,1,-2));scene.add(obj);startArmGraft(obj,'LEFT',obj.position.clone(),null);}
    return graftArms.length;
  }),4);
  await wait(450);await page.keyboard.up('KeyQ');
  o.expect('未予約3本は落下し、最後の腕のみ装着',await o.waitFor(()=>!graftArms.length&&state===S.HUMAN&&player.arms.LEFT.kind===ARM.FIST&&severedParts.filter(p=>p.harvestDropped).length===3,5000),true);
  o.expect('未予約腕の耐久・タグを維持',await ev(()=>severedParts.some(p=>p.harvestDropped&&p.armState.tag==='TEST_DROP'&&p.armState.hp===40)),true);
  o.expect('落下した腕の寿命が終了する',await o.waitFor(()=>!severedParts.some(p=>p.harvestDropped),9000),true);
  await o.rise();await page.keyboard.up('KeyQ');
  o.expect('腕なしで通常復帰',await o.waitFor(()=>state===S.HUMAN&&!harvestReturning,3000),true);
  await page.keyboard.press('KeyG');await wait(300);
  o.expect('リセット後残留なし',await ev(()=>[graftArms.length,harvestRetracts.length,document.querySelectorAll('.harvest-arm').length]),[0,0,0]);
 }catch(e){o.failures++;console.error(e);}
 finally{await o.ctx.close();await o.finish();}
})().catch(e=>{console.error(e);process.exit(1)});
