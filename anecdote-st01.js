'use strict';
// ST-01 optional safe-room conversation. Loaded after the existing stage scripts.
// All coordinates are local to the safe room. No story progress / saves are changed.
(() => {
  const LINES = [
    ['A','それにしても、こう毎日こんなことをやってますとね、倫理観っちゅうもんが段々なくなってきますなあ。'],
    ['B','まあ、そうかもしれんがね。そもそも君、その倫理観なるものは誰が規定したものだと思ってるんだ。'],
    ['A','誰が、ですか。……国家でしょうかね。'],
    ['B','そう。個人の行為に一定の規範を設けることによって、国家はその秩序を維持してるわけだ。ところが、それがいつの間にか個人の良心の問題にすり替わってるんだよ。'],
    ['B','君、普段本は読むのかね。'],
    ['A','いやあ、ここんとこさっぱりですわ。'],
    ['B','一度アイン・ランドを読んでごらん。何も我々は国家に奉仕するために研究をやってるわけじゃないんだから。第一、我々はもう、国家の枠外にいる人間なんだよ。'],
    ['A','はあ……。そしたら先生、何で給料から税金引かれるんですかね。'],
    ['B','屁理屈はいいんだよ！　手を動かせ、手を！']
  ];
  const safe = BK_STAGES.safe;
  safe.spaces.push({id:'st01-booth',type:'view',r:[-2.7,2.7,7.6,11.5],h:3.2,tone:'cold'});
  for (const at of [7,7.6]) safe.windows.push({axis:'z',at,from:-2.25,to:2.25,y0:0.95,y1:2.65,style:'glass'});
  safe.lights.push({x:0,y:2.95,z:9.5,tone:'cold'});
  safe.props.push({type:'sign',x:0,y:3.05,z:6.95,face:'n',w:2.8,h:0.43,lines:['第二観察室'],style:'plate'});
  const css = document.createElement('style');
  css.textContent = '#st01-dialog{position:fixed;inset:0;z-index:140;pointer-events:none;color:#e9e5dc;font-family:Arial,sans-serif;display:none}#st01-dialog.on{display:block}#st01-dialog:before,#st01-dialog:after{content:"";position:absolute;left:0;right:0;height:7vh;background:#0b0b0b}#st01-dialog:before{top:0}#st01-dialog:after{bottom:0}#st01-caption{position:absolute;bottom:11vh;left:12%;right:12%;text-align:center;text-shadow:0 2px 5px black,0 0 8px black;font-size:clamp(16px,2.1vw,27px);line-height:1.5}#st01-who{display:block;font-size:.74em;color:#b2c6c1;margin-bottom:.45em;letter-spacing:.12em}#st01-hint{position:absolute;bottom:2.2vh;right:3vw;z-index:1;font-size:13px;color:#b4b1aa}body.st01-active #crosshair,body.st01-active #playerHud,body.st01-active #topLeft,body.st01-active #compass,body.st01-active #subtitle{visibility:hidden!important}';
  document.head.appendChild(css);
  const ui = document.createElement('div');
  ui.id='st01-dialog';
  ui.innerHTML='<div id="st01-caption"><span id="st01-who"></span><span id="st01-line"></span></div><div id="st01-hint">左クリック：次へ　　Esc：中断</div>';
  document.body.appendChild(ui);
  const who=ui.querySelector('#st01-who'), caption=ui.querySelector('#st01-line'), hint=ui.querySelector('#st01-hint');
  const cut = new THREE.PerspectiveCamera(46,1,0.05,60);
  const data = {mode:'idle',line:0,elapsed:0,time:0,level:null,rig:null,done:false,shot:'A'};
  let voice = false, pendingRelock=false, swallowUp=false;
  let ac=null;
  const v=(x,y,z)=>new THREE.Vector3(x,y,z);
  const mat=c=>new THREE.MeshLambertMaterial({color:c});
  function box(parent,m,w,h,d,x,y,z){
    const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);parent.add(o);return o;
  }
  function sphere(parent,m,r,x,y,z){
    const o=new THREE.Mesh(new THREE.SphereGeometry(r,10,7),m);o.position.set(x,y,z);parent.add(o);return o;
  }
  function researcher(parent,x,tag,m){
    const g=new THREE.Group();g.position.set(x,0,9.85);g.rotation.y=Math.PI;parent.add(g);
    box(g,m.dark,.42,.86,.26,0,.43,0);
    box(g,m.coat,.53,.74,.31,0,1.23,0);
    box(g,m.coat,.59,.4,.34,0,.72,0);
    box(g,m.shirt,.16,.32,.017,0,1.43,.17);
    box(g,m.dark,.075,.26,.02,0,1.39,.185);
    box(g,m.dark,.11,.035,.02,.15,1.43,.17);
    const head=new THREE.Group();head.position.y=1.77;g.add(head);
    const skull=sphere(head,m.skin,.155,0,0,0);skull.scale.set(.92,1.09,.91);
    const hair=new THREE.Mesh(new THREE.SphereGeometry(.158,10,6,0,Math.PI*2,0,Math.PI*.48),tag==='A'?m.hair:m.grey);
    head.add(hair);hair.position.y=.028;
    for(const sign of [-1,1]){
      sphere(head,m.dark,.016,sign*.055,.025,.134);
      if(tag==='B')box(head,m.dark,.091,.052,.015,sign*.061,.025,.14);
    }
    const mouth=box(head,m.lip,.064,.014,.012,0,-.065,.137);
    const arms=[];
    for(const sign of [-1,1]){
      const shoulder=new THREE.Group();shoulder.position.set(sign*.32,1.48,0);g.add(shoulder);
      box(shoulder,m.coat,.145,.31,.15,0,-.155,0);
      const elbow=new THREE.Group();elbow.position.y=-.31;shoulder.add(elbow);
      box(elbow,m.coat,.126,.28,.13,0,-.14,0);
      sphere(elbow,m.skin,.068,0,-.31,0);
      const tool=box(elbow,m.metal,.035,.19,.025,0,-.35,.034);
      tool.rotation.x=Math.PI/2;
      const alternate=box(elbow,m.dark,.067,.16,.035,0,-.35,.034);
      alternate.rotation.x=Math.PI/2;alternate.visible=false;
      arms.push({shoulder,elbow,tool,alternate,sign});
    }
    return {g,head,mouth,arms,tag};
  }
  function build(L){
    if(L.st01)return L.st01;
    const root=new THREE.Group();root.name='ST-01 second observation room';root.position.set(L.ox,0,L.oz);L.group.add(root);
    const m={coat:mat(0xc9c7bd),skin:mat(0xc3a88b),dark:mat(0x262a2b),metal:mat(0x8b9493),hair:mat(0x272624),grey:mat(0x55534b),shirt:mat(0x8b9690),lip:mat(0x694943),table:mat(0x565a54),shutter:mat(0x3d4444),rib:mat(0x626a67)};
    box(root,m.table,3.7,.11,.9,0,1.04,9.25);
    for(const x of [-1.65,1.65])for(const z of [8.95,9.55])box(root,m.dark,.12,1,.12,x,.5,z);
    for(const x of [-1,1]){
      box(root,m.metal,.75,.04,.39,x,1.12,9.21);
      for(let i=0;i<3;i++)box(root,m.dark,.045,.025,.22,x-.18+i*.16,1.15,9.19);
      box(root,m.shirt,.2,.15,.16,x+.3,1.16,9.48);
    }
    box(root,m.dark,1.6,1.8,.35,0,.9,11.22);
    for(let j=0;j<3;j++)box(root,m.metal,1.54,.045,.39,0,.4+j*.55,11.2);
    box(root,m.dark,4.64,.32,.24,0,2.82,7.23);
    const shutter=new THREE.Group();shutter.position.set(0,3.68,7.23);root.add(shutter);
    box(shutter,m.shutter,4.48,1.72,.13,0,0,0);
    for(let i=0;i<17;i++)box(shutter,m.rib,4.47,.024,.17,0,-.82+i*.101,0);
    for(const x of [-2.29,2.29])box(root,m.dark,.13,1.8,.23,x,1.8,7.23);
    const actors=[researcher(root,-1.02,'A',m),researcher(root,1.02,'B',m)];
    return L.st01={root,actors,shutter,open:3.68,closed:1.8};
  }
  const oldBuild=buildLevel;
  buildLevel=function(def){const L=oldBuild(def);if(def.id==='safe')build(L);return L;};
  const oldCandidates=stageCandidates;
  stageCandidates=function(){
    const list=oldCandidates();
    if(STG.area==='safe' && STG.L && !data.done && data.mode==='idle' && state===S.HUMAN && !upgBenchOpen())
      list.push({pos:v(STG.L.X(0),1.65,STG.L.Z(6.85)),range:2.8,label:'聞く',act:begin});
    return list;
  };
  const oldMove=stageLocksMove, oldMouse=stageBlocksMouse, oldLook=stageBlocksLook;
  stageLocksMove=()=>data.mode!=='idle'||oldMove();
  stageBlocksMouse=()=>data.mode!=='idle'||oldMouse();
  stageBlocksLook=()=>data.mode!=='idle'||oldLook();
  function clearInputs(){for(const k of Object.keys(keys))keys[k]=false;for(const s of ['LEFT','RIGHT']){mouseHold[s]=null;gunHold[s]=false;}}
  function cancelVoice(){if(voice && window.speechSynthesis)window.speechSynthesis.cancel();}
  function sayLine(){
    const [speaker,line]=LINES[data.line];data.shot=speaker;data.elapsed=0;who.textContent='研究員'+speaker;caption.textContent=line;hint.textContent='左クリック：次へ　　Esc：中断';
    cancelVoice();
    if(voice&&window.speechSynthesis){const u=new SpeechSynthesisUtterance(line);u.lang='ja-JP';u.rate=.94;u.pitch=speaker==='A'?1.03:.84;const voices=window.speechSynthesis.getVoices().filter(v=>v.lang.startsWith('ja'));if(voices.length)u.voice=voices[speaker==='A'?0:Math.min(1,voices.length-1)];window.speechSynthesis.speak(u);}
  }
  function startAudio(){try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();ac.resume().catch(()=>{});}catch(_){}}
  function noise(duration,volume,low){
    if(!ac||ac.state!=='running')return;
    const b=ac.createBuffer(1,Math.floor(ac.sampleRate*duration),ac.sampleRate), a=b.getChannelData(0);
    for(let i=0;i<a.length;i++)a[i]=(Math.random()*2-1)*Math.exp(-i/a.length*5);
    const source=ac.createBufferSource(),filter=ac.createBiquadFilter(),gain=ac.createGain();source.buffer=b;filter.type='bandpass';filter.frequency.value=low;filter.Q.value=.8;gain.gain.value=volume;source.connect(filter).connect(gain).connect(ac.destination);source.start();
  }
  function begin(){
    if(data.mode!=='idle'||data.done||STG.area!=='safe'||!STG.L||upgBenchOpen())return;
    data.level=STG.L;data.rig=build(STG.L);data.mode='talk';data.line=0;data.rig.shutter.position.y=data.rig.open;clearInputs();startAudio();
    document.body.classList.add('st01-active');ui.classList.add('on');stageUi.prompt.classList.add('hidden');sayLine();
  }
  function end(completed){
    cancelVoice();clearInputs();data.mode='idle';data.line=0;data.elapsed=0;data.done=completed;
    if(data.rig)data.rig.shutter.position.y=completed?data.rig.closed:data.rig.open;
    ui.classList.remove('on');document.body.classList.remove('st01-active');
    if(!completed && data.rig)for(const a of data.rig.actors){a.head.rotation.set(0,0,0);a.g.rotation.y=Math.PI;}
  }
  function next(){
    if(data.mode!=='talk')return;
    if(data.line<LINES.length-1){data.line++;sayLine();}
    else{cancelVoice();data.mode='look';data.elapsed=0;who.textContent='';caption.textContent='';hint.textContent='Esc：中断';}
  }
  document.addEventListener('keydown',e=>{
    if(data.mode!=='idle'){e.preventDefault();e.stopImmediatePropagation();if(e.code==='Escape')end(false);return;}
    if(e.code==='KeyF'&&!e.repeat&&!locked()&&STG.area==='safe'&&!data.done&&STG.L&&Math.hypot(playerPos.x-STG.L.X(0),playerPos.z-STG.L.Z(6.85))<=2.8){
      // Escape may release the browser's pointer lock. F attempts to re-lock from the user's gesture.
      if(!STG.pick||STG.pick.label!=='聞く')return;
      e.preventDefault();e.stopImmediatePropagation();pendingRelock=true;
      try{const p=renderer.domElement.requestPointerLock();if(p&&p.catch)p.catch(()=>{pendingRelock=false;});}catch(_){pendingRelock=false;}
    }
  },true);
  document.addEventListener('mousedown',e=>{if(data.mode==='idle')return;e.preventDefault();e.stopImmediatePropagation();if(e.button===0){swallowUp=true;next();}},true);
  document.addEventListener('mouseup',e=>{if(data.mode!=='idle'||swallowUp){e.preventDefault();e.stopImmediatePropagation();swallowUp=false;}},true);
  document.addEventListener('pointerlockchange',()=>{if(!locked()){pendingRelock=false;if(data.mode!=='idle')end(false);}else if(pendingRelock){pendingRelock=false;begin();}});
  document.addEventListener('pointerlockerror',()=>{pendingRelock=false;});
  window.addEventListener('blur',()=>{if(data.mode!=='idle')end(false);});
  const oldStop=stageStop;
  stageStop=function(){if(data.mode!=='idle')end(false);if(data.rig)data.rig.shutter.position.y=data.rig.open;data.done=false;data.rig=null;data.level=null;return oldStop();};
  function animateActors(rig,dt){
    data.time+=dt;const t=data.time, ending=data.mode==='look'||data.mode==='shutter';
    for(const a of rig.actors){
      const talking=data.mode==='talk'&&data.shot===a.tag, b=a.tag==='B';
      const angry=talking&&data.line===8, thinking=talking&&data.line===7;
      const turn=ending?0:(talking?(b?-.13:.13):0);
      const targetX=ending?0:(angry?-.06:thinking?.36:.24);
      a.head.rotation.x+=(targetX-a.head.rotation.x)*Math.min(1,dt*9);
      a.head.rotation.y+=(turn-a.head.rotation.y)*Math.min(1,dt*9);
      a.g.rotation.y=Math.PI+(ending?0:(b?.1:-.1));
      a.mouth.scale.y=talking?1+2.2*Math.abs(Math.sin(t*13)):1;
      for(const arm of a.arms){
        const phase=t*2.2+arm.sign+(b?1.2:0);
        const swapping=b&&data.mode==='talk'&&data.line===4&&data.elapsed<.65&&arm.sign===1;
        const sh=ending?-.22:angry&&arm.sign===1?-1.35:swapping?-.35:-.78+Math.sin(phase)*.13;
        const el=ending?-.35:angry&&arm.sign===1?-1.05:swapping?-.5:-.9+Math.sin(phase*1.2)*.16;
        arm.shoulder.rotation.x+=(sh-arm.shoulder.rotation.x)*Math.min(1,dt*10);
        arm.shoulder.rotation.z=arm.sign*(.12+Math.sin(phase)*.035);
        arm.elbow.rotation.x+=(el-arm.elbow.rotation.x)*Math.min(1,dt*10);
        const alt=b&&data.mode==='talk'&&data.line>=4&&arm.sign===1&&!(data.line===4&&data.elapsed<.35);
        arm.tool.visible=!alt&&!ending;arm.alternate.visible=alt&&!ending;
      }
    }
  }
  const oldUpdate=updateStage;
  updateStage=function(dt,rdt,wdt){
    oldUpdate(dt,rdt,wdt);
    if(STG.area!=='safe'||!STG.L||!STG.L.st01)return;
    const rig=STG.L.st01;animateActors(rig,rdt);
    if(data.mode==='idle')return;
    data.elapsed+=rdt;
    if(data.mode==='talk' && Math.floor(data.elapsed*1.6)!==Math.floor((data.elapsed-rdt)*1.6))noise(.07,.04,2200);
    if(data.mode==='look'&&data.elapsed>=.75){data.mode='shutter';data.elapsed=0;noise(.33,.25,550);}
    if(data.mode==='shutter'){
      const p=Math.min(1,data.elapsed/.24);rig.shutter.position.y=rig.open+(rig.closed-rig.open)*p*p;
      if(p===1&&data.elapsed>=.53){noise(.18,.25,170);end(true);}
    }
    STG.pick=null;stageUi.prompt.classList.add('hidden');
  };
  const render=renderer.render.bind(renderer);
  renderer.render=function(sc,cam){
    if(data.mode==='idle'||!data.level||sc!==scene||cam!==camera)return render(sc,cam);
    const L=data.level,ending=data.mode==='look'||data.mode==='shutter', x=data.shot==='A'?-1.02:1.02;
    // Wide on the pair at the end. During dialogue, cut to each speaker through the window.
    cut.aspect=camera.aspect;cut.fov=ending?55:42;cut.updateProjectionMatrix();
    cut.position.set(L.X(ending?0:x*.68),1.73,L.Z(ending?5.9:6.18));
    cut.lookAt(v(L.X(ending?0:x),1.55,L.Z(9.65)));
    const hidden=[fpHands.LEFT,fpHands.RIGHT,fpFoot,playerGroup];const vis=hidden.map(o=>o.visible);
    hidden.forEach(o=>o.visible=false);
    try{return render(sc,cut);}finally{hidden.forEach((o,i)=>o.visible=vis[i]);}
  };
  // Optional speech synthesis; subtitles always work, including browsers without Japanese voices.
  window.BKST01={snapshot:()=>({mode:data.mode,line:data.line,done:data.done,shot:data.shot,shutter:data.rig?data.rig.shutter.position.y:null}),setVoice:on=>{voice=!!on;},lines:LINES.map(x=>x.slice())};
  if(new URLSearchParams(location.search).get('st01voice')==='1')voice=true;
})();
