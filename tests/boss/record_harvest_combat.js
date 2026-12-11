const {open}=require('./h');const fs=require('fs');const assert=require('node:assert/strict');
(async()=>{
 const {page,browser,errors}=await open({query:'?harvest=tentacle',w:960,h:540});
 const ev=(f,a)=>page.evaluate(f,a); const rec=process.env.REC==='1'; let n=0;
 fs.mkdirSync('frames',{recursive:true});
 try{
   await ev(()=>{window.requestAnimationFrame=()=>0}); await page.waitForTimeout(130);
   await ev(()=>{
     clock.getDelta=()=>1/60; startLab();
     for(const e of LAB.enemies.slice())demoRemoveEnemy(e); LAB.enemies=[];
     window.cast=[labSpawnEnemy('group',5.65,2.7,ARM.GUN,ARM.FIST),labSpawnEnemy('group',8.6,1.5,ARM.TENTACLE,ARM.FIST),labSpawnEnemy('group',2.05,0.05,ARM.TENTACLE,ARM.FIST)];
     playerPos.set(LAB.cx+5.8,0,LAB.cz+5.65);yaw=0;pitch=-.05;
     cast[0].stun=stunMax(cast[0])-8;
     cast[1].stun=72;
   });
   async function frames(count,target=null){
     let data;
     for(let i=0;i<count;i++){
       data=await ev(target=>{
         if(target){
           let p;
           const en=cast[target[0]];
           if(target[1]==='arm')p=en.parts.LEFT.getWorldPosition(new THREE.Vector3());
           else p=en.group.position.clone().add(new THREE.Vector3(0,target[1]==='low'?1.05:1.48,0));
           const s=projectToScreen(p);
           yaw-=Math.max(-.085,Math.min(.085,(s.x-innerWidth/2)*.00135));
           pitch=Math.max(-1.3,Math.min(1.3,pitch-Math.max(-.065,Math.min(.065,(s.y-innerHeight/2)*.00135))));
         }
         animate(); const t=selectedTarget;
         return {state,arms:[player.arms.LEFT.kind,player.arms.RIGHT.kind],q:graftArms.length,p:[playerPos.x,playerPos.z],cast:cast.map(e=>[e.state,e.hp,e.stun,Math.round(e.group.position.distanceTo(playerPos)*100)/100]),sel:t?[t.kind,t.entry?.key,cast.indexOf(t.entry?.enemy)]:null,bullets:projectiles.length,php:player.hp,screen:cast.map(e=>{const s=projectToScreen(e.group.position.clone().add(new THREE.Vector3(0,1.5,0)));return s.front?Math.round(s.x):null})};
       },target);
       n++; if(rec) await page.screenshot({type:'jpeg',quality:92,path:'frames/'+String(n).padStart(5,'0')+'.jpg'});
     }
     return data;
   }
   const show=(s,d)=>{console.log(s,n,JSON.stringify(d));return d};
   async function tap(btn){await page.mouse.down({button:btn});await page.mouse.up({button:btn})}
   await page.keyboard.down('KeyW');
   show('approach',await frames(12,[0,'body']));await page.keyboard.up('KeyW');
   await frames(4,[0,'body']);
   await tap('left');let d=show('punch',await frames(24,[0,'body']));
   assert.equal(d.cast[0][0],'STUNNED');
   assert(d.cast[0][3]>=1.65, 'too close at punch: '+d.cast[0][3]);
   await page.keyboard.down('KeyQ');d=show('rise',await frames(25,[0,'arm']));
   assert.deepEqual(d.sel,['part','LEFT',0]);
   await tap('right');d=show('cut',await frames(52));assert.equal(d.q,1);
   assert(d.cast[0][3]>=1.65, 'too close at cut: '+d.cast[0][3]);
   await page.keyboard.up('KeyQ');
   await page.keyboard.down('KeyS');show('make space',await frames(16));await page.keyboard.up('KeyS');
   d=show('attach',await frames(31));assert.equal(d.arms[1],'gun');
   await page.keyboard.down('KeyD');await page.keyboard.press('ShiftLeft');
   show('dodge',await frames(25)); await page.keyboard.up('KeyD');
   d=show('turn',await frames(32,[1,'body']));
   const before=d.cast[1][1];await page.mouse.down({button:'right'});d=show('fire',await frames(40,[1,'body']));await page.mouse.up({button:'right'});
   assert(d.cast[1][1]<before);
   await frames(16,[1,'body']);
   // Cut to a different encounter, using the same live game and the acquired gun loadout.
   await ev(()=>{
     startLab();
     for(const e of LAB.enemies.slice())demoRemoveEnemy(e); LAB.enemies=[];
     window.cast=[labSpawnEnemy('group',6.00,2.7,ARM.TENTACLE,ARM.FIST),
       labSpawnEnemy('group',9.8,0.25,ARM.FIST,ARM.FIST),labSpawnEnemy('group',1.9,0.1,ARM.FIST,ARM.FIST)];
     playerPos.set(LAB.cx+6.15,0,LAB.cz+5.65);yaw=0;pitch=-.05;
     cast[0].stun=stunMax(cast[0])-8;
     player.arms.RIGHT=makeArmState(ARM.GUN);
   });
   await page.keyboard.down('KeyW'); await frames(12,[0,'body']); await page.keyboard.up('KeyW');
   await frames(4,[0,'body']);
   await tap('left');d=show('second punch',await frames(24,[0,'body']));
   assert.equal(d.cast[0][0],'STUNNED');
   assert(d.cast[0][3]>=1.65);
   await page.keyboard.down('KeyQ');d=show('second rise',await frames(25,[0,'arm']));
   assert.deepEqual(d.sel,['part','LEFT',0]);
   await tap('left');d=show('second cut',await frames(56));assert.equal(d.q,1);
   assert(d.cast[0][3]>=1.65);
   await page.keyboard.up('KeyQ');d=show('second attach',await frames(57));
   assert.deepEqual(d.arms,['tentacle','gun']);
   await frames(20,[1,'body']);
   const relevant=errors.filter(e=>!/ERR_FILE_NOT_FOUND/.test(e));
   assert.deepEqual(relevant,[]);
   console.log('capture done',n,'frames',errors);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
