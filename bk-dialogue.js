'use strict';
// Shared dialogue state/voice/input controller. Episode-specific actors, cameras and
// ending animations remain in the episode module. Completion never mutates story progress.
window.BKDialogue=Object.freeze({
  create(spec){
    const {data,lines,ui,who,caption,hint}=spec;
    let pendingRelock=false,swallowUp=false,voice=false;
    function cancelVoice(){if(voice&&window.speechSynthesis)window.speechSynthesis.cancel();}
    function sayLine(){
      const [speaker,line]=lines[data.line];data.shot=speaker;data.elapsed=0;
      who.textContent=spec.speaker(speaker);caption.textContent=line;hint.textContent='左クリック：次へ　　Esc：中断';
      cancelVoice();
      if(voice&&window.speechSynthesis){const u=new SpeechSynthesisUtterance(line);u.lang='ja-JP';u.rate=.94;u.pitch=spec.pitch(speaker);const voices=window.speechSynthesis.getVoices().filter(v=>v.lang.startsWith('ja'));if(voices.length)u.voice=voices[spec.voiceIndex(speaker,voices.length)];window.speechSynthesis.speak(u);}
    }
    function begin(){
      if(data.mode!=='idle'||data.done||!spec.canBegin())return;
      spec.prepare();data.mode='talk';data.line=0;data.elapsed=0;spec.clearInputs();
      document.body.classList.add(spec.activeClass);ui.classList.add('on');spec.hidePrompt();sayLine();
    }
    function end(completed){
      cancelVoice();spec.clearInputs();data.mode='idle';data.line=0;data.elapsed=0;data.done=completed;
      spec.finish(completed);ui.classList.remove('on');document.body.classList.remove(spec.activeClass);
    }
    function next(){
      if(data.mode!=='talk')return;
      if(data.line<lines.length-1){data.line++;sayLine();}
      else{cancelVoice();data.mode='look';data.elapsed=0;who.textContent='';caption.textContent='';hint.textContent='Esc：中断';}
    }
    document.addEventListener('keydown',e=>{
      if(data.mode!=='idle'){e.preventDefault();e.stopImmediatePropagation();if(e.code==='Escape')end(false);return;}
      if(e.code==='KeyF'&&!e.repeat&&!spec.locked()&&spec.canRelock()){
        e.preventDefault();e.stopImmediatePropagation();pendingRelock=true;
        try{const p=spec.relock();if(p&&p.catch)p.catch(()=>{pendingRelock=false;});}catch(_){pendingRelock=false;}
      }
    },true);
    document.addEventListener('mousedown',e=>{if(data.mode==='idle')return;e.preventDefault();e.stopImmediatePropagation();if(e.button===0){swallowUp=true;next();}},true);
    document.addEventListener('mouseup',e=>{if(data.mode!=='idle'||swallowUp){e.preventDefault();e.stopImmediatePropagation();swallowUp=false;}},true);
    document.addEventListener('pointerlockchange',()=>{if(!spec.locked()){pendingRelock=false;if(data.mode!=='idle')end(false);}else if(pendingRelock){pendingRelock=false;begin();}});
    document.addEventListener('pointerlockerror',()=>{pendingRelock=false;});
    window.addEventListener('blur',()=>{if(data.mode!=='idle')end(false);});
    return {begin,end,next,setVoice:on=>{voice=!!on;if(!voice&&window.speechSynthesis)window.speechSynthesis.cancel();}};
  }
});
