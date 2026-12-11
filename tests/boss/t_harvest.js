// 腕回収実験：実ブラウザでQ→左右の腕切断→Q解除→FPS装着を検証。
// node t_harvest.js / 録画する場合 BK_HARVEST_VIDEO=1
const { setup } = require('./bt');
(async () => {
  const o = await setup({ query: '?harvest=tentacle', recordVideo: process.env.BK_HARVEST_VIDEO === '1' });
  const { page, ev, wait } = o;
  try {
    o.expect('実験モードが有効', await ev(() => !harvestLegacy), true);
    await o.startBoss();
    await ev(() => {
      bossSetArm(bossMan, 'LEFT', makeArmState(ARM.GUN, { hp:70 }));
      bossSetArm(bossMan, 'RIGHT', makeArmState(ARM.TENTACLE, { hp:55 }));
      bossMan.cooldown=99; bossMan.riseCd=99; bossMan.gunCd=99;
      applyStun(bossMan, 999);
    });
    await o.faceBoss(3);
    await o.rise();
    await o.tagTarget('LEFT','harvestL');
    o.expect('左腕を照準', await o.aimAtEl('#harvestL'), true);
    await o.click('left');
    await wait(450);
    o.expect('Q保持中は左腕が未装着', await ev(() => ({
      state, kind:player.arms.LEFT.kind, queued:graftArms.filter(g=>g.phase==='queued').length
    })), {state:'RISING',kind:'fist',queued:1});
    o.expectTrue('腕が浮上した',await ev(() => graftArms.some(g=>g.obj.position.y-g.from.y>0.3)));
    await o.tagTarget('RIGHT','harvestR');
    o.expect('右腕を照準',await o.aimAtEl('#harvestR'),true);
    await o.click('left');
    o.expect('予約済み側の再切断を拒否',await ev(() => ({
      queued:graftArms.length, rightStillAttached:bossMan.parts.RIGHT.parent===bossMan.pivotRoot
    })),{queued:1,rightStillAttached:true});
    await o.click('right');
    await wait(350);
    o.expect('左右別々に予約、元の腕は維持',await ev(() => ({
      keys:graftArms.map(g=>g.key).sort(), left:player.arms.LEFT.kind,right:player.arms.RIGHT.kind
    })),{keys:['LEFT','RIGHT'],left:'fist',right:'fist'});
    await page.screenshot({path:__dirname+'/shots/harvest_float.png'});
    // 連続フレームで観測：FPS復帰より先に装着しないこと、脚の表示が存在すること。
    await ev(() => {
      window.__harvestFrames=[];
      const capture=()=>{
        window.__harvestFrames.push({state,left:player.arms.LEFT.kind,right:player.arms.RIGHT.kind,
          recover:graftArms.some(g=>g.phase==='recover'&&g.recoveryLeg&&g.recoveryLeg.group.visible)});
        if(window.__harvestFrames.length<180)requestAnimationFrame(capture);
      };requestAnimationFrame(capture);
    });
    await page.keyboard.up('KeyQ');
    o.expect('両腕がFPS復帰後に装着',await o.waitFor(()=>state===S.HUMAN&&graftArms.length===0&&player.arms.LEFT.kind===ARM.GUN&&player.arms.RIGHT.kind===ARM.TENTACLE,5000),true);
    o.expect('耐久を保持',await ev(()=>[player.arms.LEFT.hp,player.arms.RIGHT.hp]),[70,55]);
    o.expectTrue('復帰中に回収脚が表示された',await ev(()=>window.__harvestFrames.some(f=>f.state==='RISE_OUT'&&f.recover)));
    o.expectTrue('FPS復帰前には未装着',await ev(()=>window.__harvestFrames.filter(f=>f.state==='RISE_OUT').every(f=>f.left!=='gun'&&f.right!=='tentacle')));
    o.expect('脚が完全に格納された',await o.waitFor(()=>harvestRetracts.length===0,3000),true);
    await page.screenshot({path:__dirname+'/shots/harvest_attached.png'});
    // 腕を取得しない場合の復帰。
    await o.rise();
    await page.keyboard.up('KeyQ');
    o.expect('予約なしで通常復帰',await o.waitFor(()=>state===S.HUMAN&&!harvestReturning&&!graftArms.length,3000),true);
    // リセットで実験用メッシュ・予約を残さない。
    await page.keyboard.press('KeyG');await wait(300);
    o.expect('リセット後に回収状態が残らない',await ev(()=>[graftArms.length,harvestRetracts.length,harvestReturning]),[0,0,false]);
  } catch(e) {
    o.failures++; console.error(e);
  } finally {
    await o.ctx.close(); // WebMの確定
    await o.finish();
  }
})().catch(e=>{console.error(e);process.exit(1)});
