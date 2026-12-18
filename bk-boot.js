/* BKMoc boot status. Keep visible failures actionable even if WebGL or a script fails. */
(() => {
  const ui = document.getElementById('bkBootStatus');
  const menu = document.getElementById('bkStartMenu');
  const retry = document.getElementById('bkBootRetry');
  let ready = false, failed = false;
  function fail(message) {
    failed = true; ready = false;
    ui.textContent = message; ui.classList.add('error');
    menu.hidden = true; retry.hidden = false;
    document.getElementById('startOverlay').classList.remove('hidden');
  }
  function warning(message) { ui.textContent = message; ui.classList.add('error'); }
  window.BKBoot = { fail, warning, get ready(){return ready&&!failed;}, init() {
    if(failed)return false;ready=true;ui.textContent='';ui.classList.remove('error');menu.hidden=false;return true;
  }};
  retry.addEventListener('click', e => { e.stopPropagation(); location.reload(); });
  window.addEventListener('error', e => {
    if (ready || failed) return;
    if (e.target && e.target.tagName === 'SCRIPT') fail('ゲームファイルの読み込みに失敗しました。再試行してください。');
    else if (/webgl|context/i.test(String(e.message))) fail('WebGL を初期化できません。PC版Chrome/Edgeでハードウェアアクセラレーションを確認してください。');
    else if (e.message) fail('ゲームの初期化に失敗しました。再試行してください。');
  }, true);
  document.getElementById('startOverlay').addEventListener('click', e => {
    if (!window.BKBoot.ready && e.target!==retry) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
})();
