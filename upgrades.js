'use strict';
/* =========================================================
   BK 成長システム（main.js / stage.js の後に読む。アップグレード機械の画面は bench.js）

   ループ：XP を集める → 機械で買う（所持品になる） → 機械の「付け替え」で頭に付ける → 見た目と性能が変わる

   ・XP          「経験値の塊」を拾う。敵を倒すと首の断面から吹き出す（1体につき1回）。ステージデータ xpOrbs でどのステージにも置ける
                 近づくと吸い寄せられ、届いた瞬間に XP が入る
   ・アイテム    UPG_ITEMS にデータで定義する。種類は chip（チップ）と part（改造パーツ）
                 購入しただけでは付かない。付け替え画面で装着する
   ・チップ      頭の好きな場所に刺す（attach:'free'）。上限は UPG_CFG.chipLimit ＋ セーブの chipLimitBonus（物語で増やせる）
                 付けた位置は頭基準の座標と向きで保存する。位置による性能差はない
   ・改造パーツ  決まった場所（anchor）に付く（attach:'fixed'）。機能スロット（UPG_SLOTS）ごとに1つ
   ・性能        アイテムの effects（倍率）を掛け合わせる。土台の値は書き換えない（外せばその分だけ消える）
   ・保存        localStorage 'bk.player'（版2。版1は読み替える）

   main.js / stage.js から呼ぶ入口：
     upgOnEnemyKilled(en) / upgOnDamageDealt(en, dmg) / upgOnPlayerDamaged(amount) / upgOnBodyConnected()
     upgAttackMul() / upgAttackSpeedMul() / upgMoveMul() / upgDamageTakenMul() / upgBleedMul()
     upgSkillKey(down) / upgOnHeadJump() / upgHeadThrust(dt) / upgHeadAttack()
     upgBuildXpOrbs(L)（stage.js の buildGimmicks から） / upgUpdate(dt, rdt)
   デバッグ用（コンソール）：BKUpg.grant(n) / BKUpg.dump() / BKUpg.reset() / BKUpg.equip(id) / BKUpg.cfg
   ========================================================= */

const UPG_CFG = {
  // 敵を倒したときの XP（種類ごと）
  xp: { normal: 250, strong: 600, boss: 3000 },
  xpAnimTime: 0.65,        // 購入で XP の表示が減っていく時間(s)
  chipLimit: 2,            // チップの装着上限（最初）。物語で増やすときはセーブの chipLimitBonus を足す
  xpOrb: {
    value: 100,            // 置いてある塊1個の XP（データで xp を書けばそちら）
    radius: 0.55,          // 触れたと見なす距離(m)（吸い寄せが届く前に触れた場合も取れる）
    headReach: 0.95,       // 頭モードの上下の届く範囲(m)
    streakTime: 1.1,       // 続けて取ったときに音が上がっていく間隔(s)
    // 吸い寄せ（置いてある塊・敵から出た塊の両方）
    attractDist: 2.6,      // この距離まで近づくと吸い寄せ始める(m)
    attractSpeed0: 0.8,    // 吸い寄せの初速(m/s)（ゆっくり動き出す）
    attractAccel: 22,      // 吸い寄せの加速度(m/s^2)（近づくほど速くなる）
    attractMax: 16,        // 吸い寄せの最高速度(m/s)
    collectDist: 0.28,     // プレイヤーに届いたと見なす距離(m)
  },
  // 敵を倒したときに首の断面から吹き出す塊（XP の合計は UPG_CFG.xp のまま。1個あたり = 合計 / 個数）
  xpDrop: {
    count: { normal: 5, strong: 10, boss: 30 },   // ドロップ数（強い敵ほど多い）
    spurt: 0.32,           // 全部を吹き出し終えるまでの時間(s)（噴水のように順に出る）
    upSpeed: 4.6,          // 上向きの初速(m/s)
    upJitter: 1.4,         // 上向きの初速のばらつき(±m/s)
    outSpeed: 1.4,         // 横向きの初速(m/s)
    outJitter: 0.8,        // 横向きの初速のばらつき(±m/s)
    spread: 0.45,          // 吹き出す向きのばらつき（真上からの傾き rad の最大）
    gravity: 13,           // 重力(m/s^2)
    bounce: 0.42,          // 着地のバウンドの強さ（上下の速度の残る割合）
    friction: 0.6,         // 着地のたびに横の速度が残る割合
    restY: 0.55,           // 着地後に浮いている高さ(m)
    grace: 0.65,           // 吹き出してから吸い寄せが始まるまでの猶予(s)（至近距離でも噴出が見える）
    life: 90,              // 拾われないまま消えるまで(s)
  },
  jet: {
    fuel: 1.5,            // 連続で飛べる時間(s)
    recharge: 2.2,        // 空から満タンまで(s)。地面にいるあいだだけ回復する
    thrust: 74,           // 上向きの加速(m/s^2)。頭の重力（52〜78）に勝つ
    maxRise: 4.2,         // 上昇の最高速度(m/s)
    armDelay: 0.16,       // ジャンプしてから長押しが飛行に変わるまで(s)
    ceiling: 4.2,         // ステージ外での最高高度(m)。ステージでは部屋の天井の 0.45m 下まで
  },
  beam: {
    maxTime: 2.6,         // 1回に照射できる時間(s)
    dps: 90,              // 敵 HP へのダメージ(/s)
    range: 22,            // 射程(m)
    cooldown: 30,         // 照射が終わってから次まで(s)
  },
  vulcan: {
    interval: 0.075,      // 発射間隔(s)。左右交互
    range: 20,            // 射程(m)
    stun: 5,              // 1発で敵のスタン値に入る量（HP は減らない）
    spread: 0.014,        // ばらつき(rad)
  },
  ironLegs: {
    damage: 9,            // 1回の蹴りのダメージ（人間のパンチより弱い）
    stun: 6,              // スタン値
    range: 1.35,          // 届く距離(m)
    angle: 80,            // 正面からの角度(度)
    cooldown: 0.55,       // 次の蹴りまで(s)。攻撃速度の倍率で縮む
    swing: 0.24,          // 足を振る演出(s)
  },
  chips: {
    dopamine: { hitsPerStage: 10, attackPerStage: 0.10, movePerStage: 0.10, maxStages: 3, beamHitInterval: 0.25 },
    adrenaline: { hpRatio: 0.30, attack: 1.30, attackSpeed: 1.20 },
    neural: { time: 10, attackSpeed: 1.30, move: 1.30 },
    coagulant: { bleed: 0.70 },
    limiter: { move: 1.50, damageTaken: 2.0 },
  },
  ironLegsBleed: 0.50,
};

/* ---------- 機能スロット（同じスロットは1つだけ。違うスロットは同時に付く） ---------- */
const UPG_SLOTS = {
  chip: { name: 'チップ', key: '常時発動' },
  headAction: { name: '頭部特殊アクション', key: 'E 長押し' },
  jump: { name: 'ジャンプ拡張', key: 'Space（頭モード）' },
  headAttack: { name: '頭モード通常攻撃', key: '左クリック（頭モード）' },
};

/* ---------- アイテム定義（データ駆動） ----------
   id / name / category('chip'|'part') / price / desc / effectText / demerit / slot / attach('free'|'fixed')
   icon { shape, color }         画面の仮画像（bench.js が描く）
   model                         頭に付く見た目（UPG_MODELS のキー）
   anchor { pos, rot }           改造パーツの付く位置と向き（頭基準。頭の正面は -z、半径 0.24）
   sockets                       パーツのハイライトを出す位置（anchor 基準）
   approach                      付けるときに寄ってくる方向（anchor 基準）
   keepout [[x,y,z,r]]           付いているあいだチップを刺せない範囲（頭基準）
   action                        動き（'vulcan' / 'beam' / 'jetpack' / 'ironLegs'）
   effects [{ stat, mul, when, perStage }]   性能の倍率。stat: attack / attackSpeed / move / damageTaken / bleed
   attachAnim { time } / removeAnim { threshold }   付け外しの演出（threshold は引き抜く距離の倍率）
   pierce                        刺さる形（付け外しで血が出る量が多い）
*/
const UPG_ITEMS = [
  { id: 'dopamine', name: 'ドーパミンブースト', category: 'chip', price: 500, slot: 'chip', attach: 'free',
    icon: { shape: 'tube', color: '#ffb040' }, model: 'tube',
    desc: '敵に攻撃を当て続けるほど体が昂ぶる。',
    effectText: '10ヒットごとに攻撃力+10%・移動速度+10%（最大3段階 +30%）',
    demerit: '敵から攻撃を受けるとヒット数と段階がリセット',
    effects: [{ stat: 'attack', perStage: 'dopamine:attack', when: 'dopamine' }, { stat: 'move', perStage: 'dopamine:move', when: 'dopamine' }],
    attachAnim: { time: 0.28 }, removeAnim: { threshold: 1 } },
  { id: 'adrenaline', name: 'アドレナリンブースト', category: 'chip', price: 500, slot: 'chip', attach: 'free',
    icon: { shape: 'dial', color: '#e04a3a' }, model: 'dial',
    desc: '体が死にかけるほど力が湧く。',
    effectText: '人間モードで体力30%以下のとき 攻撃力+30%・攻撃速度+20%',
    demerit: 'なし（体力が低いときだけ発動）',
    effects: [{ stat: 'attack', mul: 1.30, when: 'lowHp' }, { stat: 'attackSpeed', mul: 1.20, when: 'lowHp' }],
    attachAnim: { time: 0.28 }, removeAnim: { threshold: 1 } },
  { id: 'neural', name: '神経伝達促進チップ', category: 'chip', price: 500, slot: 'chip', attach: 'free', pierce: true,
    icon: { shape: 'terminal', color: '#5ab0ff' }, model: 'terminal',
    desc: '新しい体へ神経をつなぐ瞬間に反応を加速させる端子。',
    effectText: '体の接続に成功すると10秒間 攻撃速度+30%・移動速度+30%（再接続で時間が戻る）',
    demerit: 'なし（重ねがけはしない）',
    effects: [{ stat: 'attackSpeed', mul: 1.30, when: 'neural' }, { stat: 'move', mul: 1.30, when: 'neural' }],
    attachAnim: { time: 0.32 }, removeAnim: { threshold: 1.15 } },
  { id: 'coagulant', name: '凝固促進チップ', category: 'chip', price: 500, slot: 'chip', attach: 'free',
    icon: { shape: 'lamp', color: '#5ad87a' }, model: 'lamp',
    desc: '頭部の切断面の血を固まりやすくする。',
    effectText: '出血ダメージ -30%（常時）',
    demerit: 'なし',
    effects: [{ stat: 'bleed', mul: 0.70, when: 'always' }],
    attachAnim: { time: 0.28 }, removeAnim: { threshold: 1 } },
  { id: 'limiter', name: 'リミッター解除チップ', category: 'chip', price: 500, slot: 'chip', attach: 'free',
    icon: { shape: 'toggle', color: '#ff5ad0' }, model: 'toggle',
    desc: '運動の安全装置を外すスイッチ。',
    effectText: '移動速度 +50%（人間・頭モード）',
    demerit: '敵から受けるダメージ 2倍（出血には掛からない）',
    effects: [{ stat: 'move', mul: 1.50, when: 'always' }, { stat: 'damageTaken', mul: 2.0, when: 'always' }],
    attachAnim: { time: 0.28 }, removeAnim: { threshold: 1 } },

  { id: 'vulcan', name: 'バルカン砲', category: 'part', price: 500, slot: 'headAction', attach: 'fixed', action: 'vulcan',
    icon: { shape: 'vulcan', color: '#c8ccd0' }, model: 'vulcan',
    anchor: { pos: [0, 0.06, -0.02], rot: [0, 0, 0] }, approach: [0, 0.22, 0],
    sockets: [[-0.245, 0, 0], [0.245, 0, 0]],
    keepout: [[-0.255, 0.06, -0.04, 0.14], [0.255, 0.06, -0.04, 0.14]],
    desc: 'こめかみの左右に付く小型の連射砲。',
    effectText: 'E長押しで左右から連射。当たると敵のスタン値がたまる（HPは減らない）',
    demerit: 'メガビームと同じスロット（どちらか1つ）',
    effects: [], attachAnim: { time: 0.32 }, removeAnim: { threshold: 1.3 } },
  { id: 'megabeam', name: 'メガビーム', category: 'part', price: 800, slot: 'headAction', attach: 'fixed', action: 'beam',
    icon: { shape: 'beam', color: '#ff4a2a' }, model: 'beam',
    anchor: { pos: [0, 0.04, -0.2], rot: [0, 0, 0] }, approach: [0, 0, -0.2],
    sockets: [[-0.08, 0, -0.03], [0.08, 0, -0.03]],
    keepout: [[-0.08, 0.04, -0.22, 0.075], [0.08, 0.04, -0.22, 0.075]],
    desc: '両目に付ける照射レンズ。',
    effectText: 'E長押しで両目からビーム（敵HPにダメージ）。照射後クールタイム30秒',
    demerit: 'バルカン砲と同じスロット（どちらか1つ）',
    effects: [], attachAnim: { time: 0.32 }, removeAnim: { threshold: 1.3 } },
  { id: 'jetpack', name: 'ジェットパック', category: 'part', price: 600, slot: 'jump', attach: 'fixed', action: 'jetpack',
    icon: { shape: 'jetpack', color: '#9aa0a8' }, model: 'jetpack',
    anchor: { pos: [0, -0.04, 0.22], rot: [0, 0, 0] }, approach: [0, 0, 0.24],
    sockets: [[-0.1, 0, 0.02], [0.1, 0, 0.02]],
    keepout: [[0, -0.05, 0.25, 0.17]],
    desc: '後頭部に背負う小型の推進器。',
    effectText: '頭モードでジャンプ後、Space長押しで飛行。燃料は地上で回復',
    demerit: 'なし',
    effects: [], attachAnim: { time: 0.34 }, removeAnim: { threshold: 1.3 } },
  { id: 'ironlegs', name: '鉄の足', category: 'part', price: 600, slot: 'headAttack', attach: 'fixed', action: 'ironLegs',
    icon: { shape: 'legs', color: '#8a8f96' }, model: 'legs',
    anchor: { pos: [0, -0.2, 0], rot: [0, 0, 0] }, approach: [0, -0.22, 0],
    sockets: [[0, 0, 0]],
    keepout: [[0, -0.24, 0, 0.15]],
    desc: '頭の下に付ける機械の脚。切断面を塞ぐ。',
    effectText: '頭モードで左クリック：前を蹴る弱い近接攻撃。出血ダメージ -50%',
    demerit: '蹴りは人間の攻撃より弱い',
    effects: [{ stat: 'bleed', mul: 0.50, when: 'always' }], attachAnim: { time: 0.34 }, removeAnim: { threshold: 1.3 } },
];
const UPG_ITEM = {};
for (const it of UPG_ITEMS) UPG_ITEM[it.id] = it;

/* ---------- 保存 ---------- */
const UPG_SAVE_KEY = 'bk.player';
const UPG_SAVE_VERSION = 2;
function upgDefaultSave() {
  return { version: UPG_SAVE_VERSION, xp: 0, totalXp: 0, owned: {}, parts: { headAction: null, jump: null, headAttack: null },
    chips: [], chipLimitBonus: 0, collected: {} };
}
const _num = (v) => (typeof v === 'number' && isFinite(v) && v >= 0) ? Math.floor(v) : 0;
const _vec = (a, n) => Array.isArray(a) && a.length === n && a.every((v) => typeof v === 'number' && isFinite(v));
// 不正な値は捨てて既定値に置き換える（壊れたセーブでも起動できるように）。版1は読み替える
function upgSanitize(d) {
  const s = upgDefaultSave();
  if (!d || typeof d !== 'object') return s;
  s.xp = _num(d.xp); s.totalXp = Math.max(_num(d.totalXp), s.xp);
  if (d.version === 1) {
    // 版1：購入＝装着だった。持っていたものは所持品に移し、付いていたものはそのまま付ける
    const o = d.owned || {};
    if (o.jetpack === true) { s.owned.jetpack = true; s.parts.jump = 'jetpack'; }
    if (o.vulcan === true) s.owned.vulcan = true;
    if (o.beam === true) s.owned.megabeam = true;
    if (d.headSkill === 'vulcan' && s.owned.vulcan) s.parts.headAction = 'vulcan';
    if (d.headSkill === 'beam' && s.owned.megabeam) s.parts.headAction = 'megabeam';
    // 旧チップ（ステージで拾うもの）は廃止。回収の記録も使わない
    return s;
  }
  if (d.owned && typeof d.owned === 'object') for (const it of UPG_ITEMS) if (d.owned[it.id] === true) s.owned[it.id] = true;
  if (d.parts && typeof d.parts === 'object') {
    for (const slot of Object.keys(s.parts)) {
      const id = d.parts[slot], it = UPG_ITEM[id];
      if (it && it.category === 'part' && it.slot === slot && s.owned[id]) s.parts[slot] = id;
    }
  }
  s.chipLimitBonus = Math.min(8, _num(d.chipLimitBonus));
  if (Array.isArray(d.chips)) {
    const lim = UPG_CFG.chipLimit + s.chipLimitBonus;
    for (const c of d.chips) {
      if (!c || !UPG_ITEM[c.id] || UPG_ITEM[c.id].category !== 'chip' || !s.owned[c.id]) continue;
      if (s.chips.some((q) => q.id === c.id) || s.chips.length >= lim) continue;
      if (!_vec(c.p, 3) || !_vec(c.q, 4)) continue;
      s.chips.push({ id: c.id, p: c.p.slice(), q: c.q.slice() });
    }
  }
  if (d.collected && typeof d.collected === 'object') {
    for (const k of Object.keys(d.collected)) {
      if (Array.isArray(d.collected[k])) s.collected[k] = [...new Set(d.collected[k].filter((x) => typeof x === 'string'))];
    }
  }
  return s;
}
function upgLoad() {
  let raw = null;
  try { raw = localStorage.getItem(UPG_SAVE_KEY); } catch (e) { console.warn('[BK] セーブを読めません（localStorage 不可）', e); return upgDefaultSave(); }
  if (!raw) return upgDefaultSave();
  try {
    const d = JSON.parse(raw);
    if (!d || d.version !== UPG_SAVE_VERSION) console.warn('[BK] セーブの版が違うため読み替えます', d && d.version);
    return upgSanitize(d);
  } catch (e) {
    console.warn('[BK] セーブが壊れているため初期化します', e);
    return upgDefaultSave();
  }
}
function upgSave() {
  UPG.rev++;
  try { localStorage.setItem(UPG_SAVE_KEY, JSON.stringify(UPG.save)); }
  catch (e) { console.warn('[BK] セーブを書けません', e); }
}

/* ---------- 実行時の状態 ---------- */
const UPG = {
  save: upgLoad(),
  rev: 0,                    // セーブが変わるたびに増える（頭の見た目の作り直しに使う）
  eHeld: false,
  beam: { on: false, t: 0, cd: 0, target: null, fx: null, hitT: 0 },
  vulcan: { on: false, t: 0, side: 0, shots: 0, fx: null },
  jet: { fuel: UPG_CFG.jet.fuel, armedAt: -1, flying: false },
  legs: { cd: 0, swing: 0, hits: 0 },
  dopa: { hits: 0, stage: 0 },
  neural: { t: 0, count: 0 },
  benchProp: null,           // セーフルームの機械（bench.js が作る）
  toastT: 0,
  orbStreak: { n: 0, t: 0, sum: 0 },
  frame: 0,
  t: 0,
};

/* ---------- 所持・装着 ---------- */
function upgOwned(id) { return !!UPG.save.owned[id]; }
function upgChipLimit() { return UPG_CFG.chipLimit + (UPG.save.chipLimitBonus || 0); }
function upgPartIn(slot) { return UPG.save.parts[slot] || null; }
function upgChipEntry(id) { return UPG.save.chips.find((c) => c.id === id) || null; }
function upgEquipped(id) {
  const it = UPG_ITEM[id];
  if (!it) return false;
  return it.category === 'chip' ? !!upgChipEntry(id) : UPG.save.parts[it.slot] === id;
}
function upgHasAction(action) {
  for (const slot in UPG.save.parts) { const id = UPG.save.parts[slot]; if (id && UPG_ITEM[id].action === action) return true; }
  return false;
}
// 購入。XP が足りない・買ってある・定義が無いときは何もしない（連打しても二重に払わない）。装着はしない
function upgBuy(id) {
  const it = UPG_ITEM[id];
  if (!it) return 'none';
  if (upgOwned(id)) return 'owned';
  if (UPG.save.xp < it.price) return 'short';
  UPG.save.xp -= it.price;
  UPG.save.owned[id] = true;
  upgSave();
  return 'ok';
}
// 改造パーツを付ける。同じスロットのパーツは外れて所持品に戻る（戻した id を返す）。干渉するチップも戻す
function upgEquipPart(id) {
  const it = UPG_ITEM[id];
  if (!it || it.category !== 'part' || !upgOwned(id)) return { ok: false };
  const prev = UPG.save.parts[it.slot];
  if (prev === id) return { ok: true, prev: null, bumped: [] };
  UPG.save.parts[it.slot] = id;
  const bumped = [];
  for (const c of UPG.save.chips.slice()) if (upgChipHitsKeepout(c.p, 0, [id])) { upgRemoveChip(c.id, true); bumped.push(c.id); }
  upgSave();
  return { ok: true, prev: prev && prev !== id ? prev : null, bumped };
}
function upgUnequipPart(id) {
  const it = UPG_ITEM[id];
  if (!it || UPG.save.parts[it.slot] !== id) return false;
  UPG.save.parts[it.slot] = null;
  upgSave();
  return true;
}
// チップを刺す（p：頭基準の位置、q：頭基準の向き）。上限・重複・干渉は upgChipPlaceOk で先に確かめる
function upgPlaceChip(id, p, q, replaceId) {
  const it = UPG_ITEM[id];
  if (!it || it.category !== 'chip' || !upgOwned(id)) return false;
  const s = UPG.save;
  if (replaceId && replaceId !== id) s.chips = s.chips.filter((c) => c.id !== replaceId);
  const cur = s.chips.find((c) => c.id === id);
  if (cur) { cur.p = p.slice(); cur.q = q.slice(); }
  else {
    if (s.chips.length >= upgChipLimit()) return false;
    s.chips.push({ id, p: p.slice(), q: q.slice() });
  }
  upgSave();
  return true;
}
function upgRemoveChip(id, noSave) {
  const n = UPG.save.chips.length;
  UPG.save.chips = UPG.save.chips.filter((c) => c.id !== id);
  if (UPG.save.chips.length === n) return false;
  if (!noSave) upgSave();
  return true;
}
const UPG_CHIP_GAP = 0.085;          // チップどうしの中心の最小距離(m)
// p の位置（頭基準）が付いているパーツの keepout に入るか。parts を渡せばそのパーツだけ見る
function upgChipHitsKeepout(p, pad, parts) {
  const list = parts || Object.values(UPG.save.parts).filter(Boolean);
  for (const pid of list) {
    for (const k of UPG_ITEM[pid].keepout || []) {
      if (Math.hypot(p[0] - k[0], p[1] - k[1], p[2] - k[2]) < k[3] + (pad || 0)) return true;
    }
  }
  return false;
}
// チップを p に刺せるか。ignoreId：動かしているチップ自身（数と距離から除く）
function upgChipPlaceOk(id, p, ignoreId) {
  const s = UPG.save;
  const others = s.chips.filter((c) => c.id !== ignoreId && c.id !== id);
  if (others.length >= upgChipLimit()) return 'limit';
  for (const c of others) if (Math.hypot(p[0] - c.p[0], p[1] - c.p[1], p[2] - c.p[2]) < UPG_CHIP_GAP) return 'near';
  if (upgChipHitsKeepout(p, 0.02)) return 'part';
  return 'ok';
}

/* =========================================================
   性能の倍率（土台の値は書き換えず、装着中のアイテムの倍率を毎回掛け合わせる）
   ========================================================= */
function upgHumanBody() { return state === S.HUMAN || state === S.RISE_IN || state === S.RISING || state === S.RISE_OUT; }
const UPG_WHEN = {
  always: () => true,
  lowHp: () => upgHumanBody() && player.hp > 0 && player.hp <= (CONFIG.playerMaxHp || 100) * UPG_CFG.chips.adrenaline.hpRatio,
  neural: () => UPG.neural.t > 0,
  dopamine: () => UPG.dopa.stage > 0,
};
const UPG_PER_STAGE = {
  'dopamine:attack': () => UPG_CFG.chips.dopamine.attackPerStage * UPG.dopa.stage,
  'dopamine:move': () => UPG_CFG.chips.dopamine.movePerStage * UPG.dopa.stage,
};
// いま付いているアイテム（チップ＋パーツ）
function upgActiveItems() {
  const out = UPG.save.chips.map((c) => UPG_ITEM[c.id]);
  for (const slot in UPG.save.parts) if (UPG.save.parts[slot]) out.push(UPG_ITEM[UPG.save.parts[slot]]);
  return out;
}
// 倍率の数値（テスト・設定から上書きできるよう、チップの数値は UPG_CFG を優先して読む）
function upgEffectMul(it, ef) {
  if (ef.perStage) return 1 + UPG_PER_STAGE[ef.perStage]();
  const c = UPG_CFG.chips[it.id];
  if (it.id === 'adrenaline') return ef.stat === 'attack' ? c.attack : c.attackSpeed;
  if (it.id === 'neural') return ef.stat === 'move' ? c.move : c.attackSpeed;
  if (it.id === 'coagulant') return c.bleed;
  if (it.id === 'limiter') return ef.stat === 'move' ? c.move : c.damageTaken;
  if (it.id === 'ironlegs') return UPG_CFG.ironLegsBleed;
  return ef.mul;
}
function upgStat(stat) {
  let m = 1;
  for (const it of upgActiveItems()) {
    for (const ef of it.effects || []) {
      if (ef.stat !== stat) continue;
      if (!UPG_WHEN[ef.when || 'always']()) continue;
      m *= upgEffectMul(it, ef);
    }
  }
  return isFinite(m) && m > 0 ? m : 1;
}
function upgAttackMul() { return upgStat('attack'); }
function upgAttackSpeedMul() { return upgStat('attackSpeed'); }
function upgMoveMul() { return upgStat('move'); }
function upgDamageTakenMul() { return upgStat('damageTaken'); }
function upgBleedMul() { return upgStat('bleed'); }

/* ---------- 効果のきっかけ ---------- */
// ドーパミン：敵に実際にダメージ（またはバルカンのスタン）が入った回数。1回のダメージにつき1回、同じ敵の同じフレームは1回
function upgCountHit(en) {
  if (!upgEquipped('dopamine') || !en) return;
  if (en._upgHitFrame === UPG.frame) return;
  en._upgHitFrame = UPG.frame;
  const c = UPG_CFG.chips.dopamine, d = UPG.dopa;
  d.hits++;
  const st = Math.min(c.maxStages, Math.floor(d.hits / c.hitsPerStage));
  if (d.hits % c.hitsPerStage === 0) {
    upgSfx(st > d.stage ? 'dopaUp' : 'dopaTick');
    if (st > d.stage) upgToast('ドーパミン 段階' + st, '攻撃力・移動速度 +' + Math.round(st * c.attackPerStage * 100) + '%');
  }
  d.stage = st;
}
// main.js の applyDamage から（攻撃の倍率を掛けたあと、HP を減らす前）
function upgOnDamageDealt(en, dmg) {
  if (!(dmg > 0) || UPG.beam.on) return;   // ビームは毎フレーム当たるので、別に間隔で数える
  upgCountHit(en);
}
// main.js の damagePlayer から（敵の攻撃。出血は通らない）
function upgOnPlayerDamaged(amount) {
  if (!(amount > 0)) return;
  if (UPG.dopa.hits > 0 || UPG.dopa.stage > 0) {
    if (UPG.dopa.stage > 0) upgSfx('dopaReset');
    UPG.dopa.hits = 0; UPG.dopa.stage = 0;
  }
}
// main.js の finishPossess から（体の接続に成功）
function upgOnBodyConnected() {
  if (!upgEquipped('neural')) return;
  UPG.neural.t = UPG_CFG.chips.neural.time;   // 重ねがけせず、時間だけ戻す
  UPG.neural.count++;
  upgSfx('neural');
  upgToast('神経伝達促進', '攻撃速度・移動速度 +30%（' + UPG_CFG.chips.neural.time + '秒）');
}
// チップを外したら、そのチップの途中経過も消す（付け直して前の段階が残らないように）
function upgOnItemRemoved(id) {
  if (id === 'dopamine') { UPG.dopa.hits = 0; UPG.dopa.stage = 0; }
  if (id === 'neural') UPG.neural.t = 0;
}

/* ---------- XP ---------- */
function upgEnemyType(en) { return en.boss ? 'boss' : en.strong ? 'strong' : 'normal'; }
function upgAddXp(n) {
  n = Math.max(0, Math.floor(n));
  if (!n) return 0;
  UPG.save.xp += n;
  UPG.save.totalXp += n;
  upgSave();
  return n;
}
// 敵が倒れた（1体につき1回だけ。生き返らせるときは en.xpPaid を false に戻す）
// 敵が倒れた（頭がなくなった瞬間）。XP は直接足さず、首の断面から経験値の塊を吹き出す。
// 1体につき1回だけ（生き返らせるときは en.xpPaid を false に戻す）。neck：首の断面の位置（無ければ頭の位置から求める）
function upgOnEnemyKilled(en, neck) {
  if (!en || en.xpPaid) return;
  en.xpPaid = true;
  const type = upgEnemyType(en);
  const total = UPG_CFG.xp[type] || 0;
  if (total <= 0) return;
  const at = neck ? neck.clone() : upgEnemyNeck(en);
  upgSpawnDrops(at, total, UPG_CFG.xpDrop.count[type] || 1);
}
// 首の断面の位置（頭の中心から少し下）
function upgEnemyNeck(en) {
  const at = new THREE.Vector3();
  const head = (en.parts && en.parts.HEAD) || en.head;
  if (head) { head.getWorldPosition(at); at.y -= 0.16; }
  else { at.copy(en.group.position); at.y += 1.7; }
  return at;
}

/* =========================================================
   経験値の塊
   ・置いてある塊（汎用。ステージデータ xpOrbs: [{ id, x, z, y?, xp? }] に置けば、どのステージにも出る）
     取ったものはセーブに残り、二度は取れない
   ・敵から出る塊（倒したときに首の断面から吹き出す。放物線で飛び、床で弾んで浮く。ステージを出ると消える）
   どちらも近づくと吸い寄せられ、プレイヤーに届いた瞬間に XP が入る（人間・頭のどちらでも）
   ========================================================= */
let _orbGeo = null, _orbMat = null, _orbHaloMat = null, _orbHaloGeo = null;
function upgOrbCollected(stageId, id) { const c = UPG.save.collected[stageId]; return !!(c && c.includes(id)); }
function upgMakeOrbMesh() {
  if (!_orbGeo) {
    _orbGeo = new THREE.OctahedronGeometry(0.11, 0);
    _orbMat = new THREE.MeshLambertMaterial({ color: 0x7ae0ff, emissive: 0x1a6a88 });
    _orbHaloGeo = new THREE.SphereGeometry(0.2, 10, 8);
    _orbHaloMat = new THREE.MeshBasicMaterial({ color: 0x8ae8ff, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending });
  }
  const g = new THREE.Group();
  const core = new THREE.Mesh(_orbGeo, _orbMat);
  const halo = new THREE.Mesh(_orbHaloGeo, _orbHaloMat);
  g.add(core); g.add(halo);
  return { g, core, halo };
}
function upgBuildXpOrbs(L) {
  L.xpOrbs = [];
  const list = L.def.xpOrbs || [];
  const seen = new Set();
  for (const d of list) {
    if (!d || !d.id || seen.has(d.id)) { console.warn('[BK] 経験値の塊の id が無い／重複', L.def.id, d); continue; }
    seen.add(d.id);
    const { g, core, halo } = upgMakeOrbMesh();
    const y = typeof d.y === 'number' ? d.y : 0.85;
    g.position.set(L.X(d.x), y, L.Z(d.z));
    L.group.add(g);
    const got = upgOrbCollected(L.def.id, d.id);
    L.xpOrbs.push({ kind: 'placed', home: g.position.clone(), id: d.id, stage: L.def.id, xp: _num(d.xp) || UPG_CFG.xpOrb.value, g, core, halo, y, phase: (seen.size * 0.37) % (Math.PI * 2),
      state: got ? 'got' : 'rest', got });
  }
}

/* --- 敵から吹き出す塊 --- */
UPG.drops = [];          // いまある吹き出した塊
UPG.dropZone = null;     // 塊が出た場所（ステージ・デモ・検証室・ハブ）。変わったら片付ける
UPG.dropQueue = [];      // 吹き出す順番待ち（噴水のように少しずつ出す）
function upgZoneKey() {
  if (typeof STG !== 'undefined' && STG.area) return 'stg:' + STG.area;
  if (typeof DEMO !== 'undefined' && DEMO.active) return 'demo';
  if (typeof LAB !== 'undefined' && LAB.active) return 'lab';
  return 'hub';
}
// 塊が入ってはいけない場所か（壁の中・家具の中・閉じた扉・場外）
function upgOrbBlocked(x, z) {
  if (typeof STG !== 'undefined' && STG.area) return typeof stageWalkable === 'function' && !stageWalkable(x, z, false) && !stageWalkable(x, z, true);
  if (typeof DEMO !== 'undefined' && DEMO.active) return Math.abs(x - DEMO.cx) > DEMO.half - 0.3;
  if (typeof LAB !== 'undefined' && LAB.active) return Math.abs(x - LAB.cx) > LAB.hw - 0.3 || Math.abs(z - LAB.cz) > LAB.hd - 0.3;
  return typeof walkableAt === 'function' && !walkableAt(x, z, false);
}
// その場所の床の高さ（ステージの段差のある空間）
function upgFloorAt(x, z) {
  if (typeof STG !== 'undefined' && STG.L) {
    const sp = STG.L.spaces.find((q) => q.type !== 'view' && inR(q, x, z));
    if (sp && sp.fy) return sp.fy;
  }
  return 0;
}
// 首の断面から total XP を count 個に分けて吹き出す（端数は先頭の塊に足すので合計は必ず total）
function upgSpawnDrops(at, total, count) {
  const c = UPG_CFG.xpDrop;
  count = Math.max(1, Math.min(total, Math.floor(count)));
  const base = Math.floor(total / count), extra = total - base * count;
  if (UPG.dropZone !== upgZoneKey()) upgClearDrops();
  UPG.dropZone = upgZoneKey();
  for (let i = 0; i < count; i++) UPG.dropQueue.push({ at: at.clone(), xp: base + (i < extra ? 1 : 0), delay: count > 1 ? c.spurt * i / (count - 1) : 0 });
  upgSfx('spurt', count);
  upgSparkle(at, 14);
}
function upgEmitDrop(q) {
  const c = UPG_CFG.xpDrop;
  const { g, core, halo } = upgMakeOrbMesh();
  g.position.copy(q.at);
  g.scale.setScalar(0.4);
  scene.add(g);
  // 真上から少し傾けた向きへ、速さにばらつきを持たせて吹き出す
  const ang = Math.random() * Math.PI * 2, tilt = Math.random() * c.spread;
  const out = c.outSpeed + (Math.random() * 2 - 1) * c.outJitter;
  const up = c.upSpeed + (Math.random() * 2 - 1) * c.upJitter;
  const vel = new THREE.Vector3(Math.cos(ang) * (out + Math.sin(tilt) * 2), up * Math.cos(tilt), Math.sin(ang) * (out + Math.sin(tilt) * 2));
  UPG.drops.push({ kind: 'drop', from: q.at.clone(), v0: vel.clone(), xp: q.xp, g, core, halo, vel, spin: (Math.random() - 0.5) * 18, state: 'fly', t: 0, grace: c.grace, phase: Math.random() * 6.28, y: c.restY, bounces: 0 });
}
function upgClearDrops() {
  for (const o of UPG.drops) scene.remove(o.g);
  UPG.drops = []; UPG.dropQueue = [];
}
// 飛んでいる塊：放物線・壁で跳ね返る・床で弾む → 止まったら浮いて回る
function upgFlyDrop(o, dt) {
  const c = UPG_CFG.xpDrop, p = o.g.position;
  o.vel.y -= c.gravity * dt;
  const nx = p.x + o.vel.x * dt, nz = p.z + o.vel.z * dt;
  if (upgOrbBlocked(nx, p.z)) o.vel.x *= -0.35; else p.x = nx;
  if (upgOrbBlocked(p.x, nz)) o.vel.z *= -0.35; else p.z = nz;
  p.y += o.vel.y * dt;
  o.core.rotation.y += o.spin * dt; o.core.rotation.x += o.spin * 0.6 * dt;
  o.g.scale.setScalar(Math.min(1, o.g.scale.x + dt * 5));
  const floor = upgFloorAt(p.x, p.z) + 0.12;
  if (p.y <= floor && o.vel.y < 0) {
    p.y = floor;
    o.bounces++;
    if (o.vel.y < -1.2 && o.bounces < 4) {
      o.vel.y = -o.vel.y * c.bounce;            // 軽く弾む
      o.vel.x *= c.friction; o.vel.z *= c.friction;
      if (o.bounces === 1) upgSfx('land');
    } else {                                     // 止まった → ふわっと浮き上がって、置いてある塊と同じく漂う
      o.state = 'rise'; o.t = 0; o.vel.set(0, 0, 0);
      o.y = upgFloorAt(p.x, p.z) + c.restY;
    }
  }
}
// プレイヤーの吸い込み口（人間：胸の高さ、頭：頭の中心）
function upgPlayerSink(out) {
  if (state === S.HEAD) return out.copy(headPos);
  return out.set(playerPos.x, (playerPos.y || 0) + 1.05, playerPos.z);
}
const _sink = new THREE.Vector3(), _dv = new THREE.Vector3();
// 塊1個の毎フレーム。take：いま拾える状態か。done(o) は届いたとき
function upgStepOrb(o, dt, rdt, take, done) {
  const X = UPG_CFG.xpOrb;
  o.core.rotation.y += rdt * 2.4;
  if (o.grace > 0) o.grace -= rdt;
  if (o.state === 'fly') upgFlyDrop(o, rdt);
  else if (o.state === 'rise') {
    o.t += rdt;
    const p = o.g.position;
    p.y += (o.y - p.y) * Math.min(1, rdt * 6);
    if (o.t > 0.5) o.state = 'rest';
  } else if (o.state === 'rest') o.g.position.y = o.y + Math.sin(UPG.t * 2.6 + o.phase) * 0.06;
  if (!take) { if (o.state === 'attract') { o.state = o.kind === 'drop' ? 'rise' : 'rest'; o.t = 0; } return; }
  upgPlayerSink(_sink);
  const p = o.g.position;
  const d = p.distanceTo(_sink);
  const head = state === S.HEAD;
  if (o.state !== 'attract') {
    if (o.grace > 0) return;                               // 吹き出した直後は吸わない（噴出を見せる）
    const hd = Math.hypot(p.x - _sink.x, p.z - _sink.z);
    const touch = hd < X.radius && (!head || Math.abs(p.y - headPos.y) < X.headReach) && (head || p.y < _sink.y + 1.2);
    if (d > X.attractDist && !touch) return;
    o.state = 'attract'; o.speed = X.attractSpeed0;
  }
  // 吸い寄せ：ゆっくり動き出して、近づくほど加速。プレイヤーが動いても追う
  o.speed = Math.min(X.attractMax, o.speed + X.attractAccel * rdt);
  _dv.copy(_sink).sub(p);
  const step = o.speed * rdt;
  if (d <= X.collectDist || step >= d) { done(o); return; }
  p.addScaledVector(_dv.multiplyScalar(1 / d), step);
  o.g.scale.setScalar(0.55 + 0.45 * Math.min(1, d / 1.2));   // 吸い込まれる直前に小さく
  o.core.rotation.y += rdt * o.speed * 1.5;
}
function upgCollectOrb(L, o) {
  if (o.got) return false;
  if (o.kind === 'placed') {
    if (upgOrbCollected(L.def.id, o.id)) { o.got = true; o.state = 'got'; o.g.visible = false; return false; }
    (UPG.save.collected[L.def.id] = UPG.save.collected[L.def.id] || []).push(o.id);
  }
  o.got = true; o.state = 'got';
  o.g.visible = false;
  upgGainXp(o.xp, o.g.position);
  return true;
}
// 塊が届いた：XP を足し、音（続けて取るほど音階が上がる）・光・通知
const UPG_ORB_SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24];
function upgGainXp(xp, at) {
  upgAddXp(xp);
  const st = UPG.orbStreak;
  st.n = st.t > 0 ? st.n + 1 : 0;
  st.sum = st.t > 0 ? st.sum + xp : xp;
  st.t = UPG_CFG.xpOrb.streakTime;
  upgSfx('orb', UPG_ORB_SCALE[Math.min(st.n, UPG_ORB_SCALE.length - 1)]);
  upgSparkle(at, 6);
  upgToast('+' + st.sum.toLocaleString() + ' XP', UPG.save.xp.toLocaleString() + ' XP');
  upgUi.toast.classList.remove('pop'); void upgUi.toast.offsetWidth; upgUi.toast.classList.add('pop');
}
function upgCanTakeOrbs() {
  const head = state === S.HEAD && !headDead;
  const human = upgHumanBody() && player.hp > 0;
  if (!(head || human)) return false;
  if (typeof STG !== 'undefined' && (STG.fade || STG.dead > 0)) return false;
  if (typeof BENCH !== 'undefined' && BENCH.open) return false;
  return true;
}
function upgUpdateXpOrbs(dt, rdt) {
  if (UPG.orbStreak.t > 0) UPG.orbStreak.t -= rdt;
  const take = upgCanTakeOrbs();
  // 置いてある塊
  if (typeof STG !== 'undefined' && STG.L && STG.L.xpOrbs) {
    const L = STG.L;
    for (const o of L.xpOrbs) {
      if (o.got) { if (o.g.visible) o.g.visible = false; continue; }
      upgStepOrb(o, dt, rdt, take, (q) => upgCollectOrb(L, q));
    }
  }
  // 吹き出した塊（場所が変わったら片付ける）
  if (UPG.dropZone && UPG.dropZone !== upgZoneKey()) { upgClearDrops(); UPG.dropZone = null; }
  for (let i = 0; i < UPG.dropQueue.length; i++) {
    const q = UPG.dropQueue[i];
    q.delay -= rdt;
    if (q.delay <= 0) { upgEmitDrop(q); UPG.dropQueue.splice(i--, 1); }
  }
  for (let i = 0; i < UPG.drops.length; i++) {
    const o = UPG.drops[i];
    o.life = (o.life || 0) + rdt;
    upgStepOrb(o, dt, rdt, take, (q) => { q.got = true; q.state = 'got'; scene.remove(q.g); upgGainXp(q.xp, q.g.position); });
    if (o.got || o.life > UPG_CFG.xpDrop.life) { if (!o.got) scene.remove(o.g); UPG.drops.splice(i--, 1); }
  }
}
// 取ったときのきらめき（小さな粒が散って消える）
const _sparks = [];
function upgSparkle(pos, n) {
  for (let i = 0; i < (n || 10); i++) {
    let s = _sparks.find((q) => q.life <= 0);
    if (!s) {
      if (_sparks.length > 80) break;
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.035),
        new THREE.MeshBasicMaterial({ color: 0xbaf4ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      scene.add(m);
      s = { m, v: new THREE.Vector3(), life: 0 };
      _sparks.push(s);
    }
    s.m.position.copy(pos);
    s.v.set((Math.random() - 0.5) * 2.4, 1 + Math.random() * 2, (Math.random() - 0.5) * 2.4);
    s.life = 0.45 + Math.random() * 0.2;
    s.m.visible = true;
  }
}
function upgUpdateSparks(rdt) {
  for (const s of _sparks) {
    if (s.life <= 0) continue;
    s.life -= rdt;
    s.v.y -= 6 * rdt;
    s.m.position.addScaledVector(s.v, rdt);
    s.m.material.opacity = Math.max(0, s.life / 0.5);
    if (s.life <= 0) s.m.visible = false;
  }
}

/* ---------- HUD（XP の通知・頭スキル・燃料・チップの状態） ---------- */
const upgUi = (() => {
  const root = document.createElement('div');
  root.id = 'upgHud';
  root.innerHTML = '<div id="upgToast" class="hidden"><b></b><span></span></div>' +
    '<div id="upgSkill" class="hidden"><i></i><b>E</b><span></span></div>' +
    '<div id="upgJet" class="hidden"><i></i></div>' +
    '<div id="upgBuffs"></div>';
  document.body.appendChild(root);
  return { toast: root.querySelector('#upgToast'), skill: root.querySelector('#upgSkill'), jet: root.querySelector('#upgJet'), buffs: root.querySelector('#upgBuffs') };
})();
function upgToast(a, b) {
  upgUi.toast.querySelector('b').textContent = a;
  upgUi.toast.querySelector('span').textContent = b || '';
  upgUi.toast.classList.remove('hidden');
  UPG.toastT = 2.4;
}
let _buffHtml = '';
function upgUpdateHud(rdt) {
  if (UPG.toastT > 0) { UPG.toastT -= rdt; if (UPG.toastT <= 0) upgUi.toast.classList.add('hidden'); }
  const inGame = typeof STG !== 'undefined' && !(typeof BENCH !== 'undefined' && BENCH.open);
  const act = upgPartIn('headAction');
  const showSkill = !!act && inGame;
  upgUi.skill.classList.toggle('hidden', !showSkill);
  if (showSkill) {
    const it = UPG_ITEM[act];
    let txt = it.name, fill = 1;
    if (it.action === 'beam') {
      if (UPG.beam.on) { fill = 1 - UPG.beam.t / UPG_CFG.beam.maxTime; txt += ' 照射中'; }
      else if (UPG.beam.cd > 0) { fill = 1 - UPG.beam.cd / UPG_CFG.beam.cooldown; txt += ' ' + Math.ceil(UPG.beam.cd) + 's'; }
    } else if (UPG.vulcan.on) txt += ' 連射中';
    upgUi.skill.querySelector('span').textContent = txt;
    upgUi.skill.querySelector('i').style.width = (Math.max(0, Math.min(1, fill)) * 100) + '%';
    upgUi.skill.classList.toggle('cool', it.action === 'beam' && UPG.beam.cd > 0);
  }
  const showJet = upgHasAction('jetpack') && state === S.HEAD && inGame;
  upgUi.jet.classList.toggle('hidden', !showJet);
  if (showJet) upgUi.jet.querySelector('i').style.height = (UPG.jet.fuel / UPG_CFG.jet.fuel * 100) + '%';
  // チップの状態（付いているものだけ）
  const lines = [];
  if (inGame) {
    if (upgEquipped('dopamine')) {
      const c = UPG_CFG.chips.dopamine, d = UPG.dopa;
      const next = d.stage >= c.maxStages ? 'MAX' : (d.hits % c.hitsPerStage) + '/' + c.hitsPerStage;
      lines.push('<div class="bf dopa' + (d.stage ? ' on' : '') + '"><b>ドーパミン</b><span>' + d.hits + 'HIT ・ 段階' + d.stage + ' ・ ' + next + '</span></div>');
    }
    if (upgEquipped('adrenaline')) lines.push('<div class="bf adre' + (UPG_WHEN.lowHp() ? ' on' : '') + '"><b>アドレナリン</b><span>' + (UPG_WHEN.lowHp() ? '発動中' : '待機') + '</span></div>');
    if (upgEquipped('neural')) lines.push('<div class="bf neur' + (UPG.neural.t > 0 ? ' on' : '') + '"><b>神経伝達</b><span>' + (UPG.neural.t > 0 ? UPG.neural.t.toFixed(1) + 's' : '待機') + '</span></div>');
    if (upgEquipped('limiter')) lines.push('<div class="bf lim on"><b>リミッター解除</b><span>被ダメージ×' + UPG_CFG.chips.limiter.damageTaken + '</span></div>');
  }
  const html = lines.join('');
  if (html !== _buffHtml) { _buffHtml = html; upgUi.buffs.innerHTML = html; }
}

/* ---------- 効果音（短い合成音） ---------- */
function upgSfx(kind, n) {
  const ac = typeof audioCtx !== 'undefined' ? audioCtx : null;
  if (!ac || ac.state !== 'running') return;
  const t0 = ac.currentTime;
  const out = ac.createGain(); out.gain.value = 0.3; out.connect(ac.destination);
  const tone = (type, f0, f1, dur, vol, delay) => {
    const o = ac.createOscillator(), g = ac.createGain(), s = t0 + (delay || 0);
    o.type = type; o.frequency.setValueAtTime(f0, s); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), s + dur);
    g.gain.setValueAtTime(vol, s); g.gain.exponentialRampToValueAtTime(0.001, s + dur);
    o.connect(g); g.connect(out); o.start(s); o.stop(s + dur + 0.02);
  };
  const noise = (dur, vol, f0, f1, type, delay) => {
    const len = Math.max(1, Math.floor(ac.sampleRate * dur)), buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), s = t0 + (delay || 0);
    src.buffer = buf; f.type = type || 'lowpass';
    f.frequency.setValueAtTime(f0, s); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1 || f0), s + dur);
    g.gain.setValueAtTime(vol, s); g.gain.exponentialRampToValueAtTime(0.001, s + dur);
    src.connect(f); f.connect(g); g.connect(out); src.start(s); src.stop(s + dur + 0.02);
  };
  switch (kind) {
    case 'orb': { const f = 880 * Math.pow(2, Math.min(24, n || 0) / 12); tone('square', f, f, 0.05, 0.14); tone('triangle', f * 2, f * 2, 0.14, 0.12, 0.04); break; }
    case 'spurt': noise(0.35, 0.45, 2600, 500, 'bandpass'); tone('sine', 220, 520, 0.22, 0.18); for (let i = 0; i < Math.min(6, n || 3); i++) tone('triangle', 1400 + i * 180, 1600 + i * 180, 0.05, 0.05, 0.04 * i); break;
    case 'land': tone('triangle', 1900, 1700, 0.04, 0.05); break;
    case 'move': tone('square', 520, 520, 0.03, 0.08); break;
    case 'decide': tone('square', 660, 660, 0.05, 0.12); tone('square', 990, 990, 0.07, 0.1, 0.05); break;
    case 'back': tone('square', 440, 300, 0.07, 0.1); break;
    case 'deny': tone('square', 180, 140, 0.16, 0.18); break;
    case 'buy': tone('triangle', 520, 520, 0.08, 0.2); tone('triangle', 780, 780, 0.08, 0.2, 0.08); tone('triangle', 1040, 1040, 0.18, 0.2, 0.16); noise(0.1, 0.15, 3000, 800, 'bandpass'); break;
    case 'open': tone('sawtooth', 120, 240, 0.25, 0.12); tone('square', 880, 880, 0.05, 0.08, 0.22); break;
    case 'cut': noise(0.04, 0.12, 4000, 1500, 'highpass'); break;
    case 'grab': tone('triangle', 900, 700, 0.05, 0.16); noise(0.03, 0.12, 5000, 3000, 'highpass'); break;
    case 'drop': tone('triangle', 500, 380, 0.07, 0.12); break;
    case 'snap': tone('square', 1400, 1400, 0.03, 0.08); break;
    case 'pull': tone('sawtooth', 70 + (n || 0) * 60, 90 + (n || 0) * 80, 0.12, 0.06); noise(0.1, 0.05, 900, 600, 'bandpass'); break;
    case 'pop': noise(0.12, 0.45, 2400, 300, 'lowpass'); tone('sine', 300, 90, 0.14, 0.35); break;
    case 'insert': noise(0.08, 0.3, 1800, 400, 'lowpass'); tone('sine', 220, 120, 0.1, 0.25); tone('triangle', 1800, 1500, 0.06, 0.12, 0.06); break;
    case 'metal': tone('square', 160, 90, 0.12, 0.35); tone('triangle', 2400, 2100, 0.2, 0.2, 0.03); tone('triangle', 3300, 3000, 0.14, 0.12, 0.06); noise(0.06, 0.3, 6000, 2500, 'highpass'); break;
    case 'fail': tone('square', 260, 160, 0.12, 0.12); break;
    case 'dopaTick': tone('square', 1200, 1200, 0.04, 0.08); break;
    case 'dopaUp': tone('square', 660, 660, 0.06, 0.15); tone('square', 880, 880, 0.06, 0.15, 0.06); tone('square', 1320, 1320, 0.12, 0.15, 0.12); break;
    case 'dopaReset': tone('sawtooth', 500, 160, 0.2, 0.12); break;
    case 'neural': tone('sine', 300, 1500, 0.3, 0.2); tone('square', 1500, 1500, 0.08, 0.08, 0.28); break;
    case 'kick': noise(0.08, 0.35, 1600, 300, 'lowpass'); tone('square', 140, 70, 0.08, 0.2); break;
    case 'kickHit': noise(0.12, 0.5, 2200, 200, 'lowpass'); tone('sine', 120, 50, 0.12, 0.4); break;
  }
}
// 旧来の呼び方（周波数の並び）も残す（ビーム・バルカンの音）
function upgTone(freqs, dur, type, vol) {
  const ac = typeof audioCtx !== 'undefined' ? audioCtx : null;
  if (!ac || ac.state !== 'running') return;
  const t0 = ac.currentTime;
  freqs.forEach((f, i) => {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f, t0 + i * dur * 0.6);
    g.gain.setValueAtTime(vol || 0.06, t0 + i * dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * dur * 0.6 + dur);
    o.connect(g); g.connect(ac.destination);
    o.start(t0 + i * dur * 0.6); o.stop(t0 + i * dur * 0.6 + dur + 0.02);
  });
}

/* =========================================================
   頭部特殊アクション（E長押し）：バルカン砲／メガビーム
   ========================================================= */
function upgSkillKey(down) { UPG.eHeld = !!down; }
// 使える状態か（死亡中・メニュー・会話・暗転・搬送中・乗っ取り中・機械の操作中は使えない）
function upgCanUseSkill() {
  if (!locked() || manualOpen || upgBenchOpen()) return false;
  if (typeof STG !== 'undefined' && (STG.dialog || STG.fade || STG.dead > 0 || STG.busy)) return false;
  if (player.hp <= 0 || headDead || possess) return false;
  return upgHumanBody() || state === S.HEAD;
}
const _uF = new THREE.Vector3(), _uR = new THREE.Vector3(), _uU = new THREE.Vector3(), _uA = new THREE.Vector3(), _uB = new THREE.Vector3();
// 照準の向き（カメラの正面）と、右・上
function upgAimBasis() {
  camera.getWorldDirection(_uF);
  _uR.set(-_uF.z, 0, _uF.x).normalize();
  _uU.crossVectors(_uR, _uF).normalize();
}
// 目（とこめかみ）の位置。人間・ライジングは一人称なので視線の少し下、頭モードは頭の球の表面
function upgEyePoint(side, temple, out) {
  const sx = side < 0 ? -1 : 1;
  if (state === S.HEAD) {
    const f = _uA.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    const r = _uB.set(-f.z, 0, f.x);
    out.copy(headPos).addScaledVector(f, temple ? 0.04 : 0.2).addScaledVector(r, sx * (temple ? 0.27 : 0.08));
    out.y += temple ? 0.06 : 0.05;
  } else {
    out.copy(camera.position).addScaledVector(_uF, temple ? 0.55 : 0.25).addScaledVector(_uR, sx * (temple ? 0.34 : 0.09)).addScaledVector(_uU, temple ? 0.02 : -0.16);
  }
  return out;
}
// 光線と敵の当たり（足元から頭までの縦の円柱で近似）。一番近い敵と距離
function upgRayEnemy(from, dir, range) {
  let best = null, bd = range;
  for (const en of enemies) {
    if (en.state === E.DEAD || en.state === E.HIDDEN || !en.group.visible) continue;
    const p = en.group.position;
    const dx = p.x - from.x, dz = p.z - from.z;
    const hl = Math.hypot(dir.x, dir.z) || 1e-6;
    const t = (dx * dir.x + dz * dir.z) / (hl * hl);
    if (t < 0 || t > bd) continue;
    const cx = from.x + dir.x * t, cz = from.z + dir.z * t;
    const r = en.boss ? 0.7 : 0.5;
    if (Math.hypot(p.x - cx, p.z - cz) > r) continue;
    const y = from.y + dir.y * t;
    if (y < p.y - 0.1 || y > p.y + 2.35) continue;
    bd = t; best = en;
  }
  return best ? { en: best, d: bd } : null;
}
// ステージでは壁で止める（歩けない所に入ったら終わり）
function upgRayWall(from, dir, range) {
  if (typeof STG === 'undefined' || !STG.L || typeof stageWalkable !== 'function') return range;
  for (let d = 0.4; d < range; d += 0.3) {
    const x = from.x + dir.x * d, z = from.z + dir.z * d, y = from.y + dir.y * d;
    if (y < -0.2) return d;
    if (!stageWalkable(x, z, true) && !stageWalkable(x, z, false)) return d;
  }
  return range;
}

/* --- メガビーム：両目から伸びる赤い光（外側の淡い光と芯） --- */
function upgBeamFx() {
  if (UPG.beam.fx) return UPG.beam.fx;
  const mk = (r, color, op) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 8, 1, true),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.frustumCulled = false;
    m.visible = false;
    scene.add(m);
    return m;
  };
  const fx = { outer: [mk(0.045, 0xff3a1a, 0.55), mk(0.045, 0xff3a1a, 0.55)], core: [mk(0.014, 0xfff0d0, 0.95), mk(0.014, 0xfff0d0, 0.95)],
    hit: new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffa060, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending })) };
  fx.hit.visible = false; scene.add(fx.hit);
  UPG.beam.fx = fx;
  return fx;
}
function upgPlaceRod(m, a, b) {
  const len = a.distanceTo(b);
  m.position.copy(a).lerp(b, 0.5);
  m.scale.set(1, Math.max(0.001, len), 1);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), _uA.copy(b).sub(a).normalize());
  m.visible = true;
}
function upgHideBeam() {
  const fx = UPG.beam.fx;
  if (!fx) return;
  for (const m of fx.outer.concat(fx.core)) m.visible = false;
  fx.hit.visible = false;
}
function upgUpdateBeam(dt) {
  const b = UPG.beam;
  if (b.cd > 0) b.cd = Math.max(0, b.cd - dt);
  const want = upgHasAction('beam') && UPG.eHeld && upgCanUseSkill();
  if (!b.on && want && b.cd <= 0 && !b.spent) { b.on = true; b.t = 0; b.hits = 0; b.hitT = 0; upgTone([180, 140], 0.4, 'sawtooth', 0.05); }
  if (!UPG.eHeld) b.spent = false;                  // 押しなおすまで次は出ない（長押しのまま連続照射しない）
  if (b.on && (!want || b.t >= UPG_CFG.beam.maxTime)) {
    b.on = false; b.cd = UPG_CFG.beam.cooldown; b.spent = true;
    upgHideBeam();
  }
  if (!b.on) return;
  b.t += dt;
  upgAimBasis();
  const from = camera.position.clone();
  const dir = _uF.clone();
  const wall = upgRayWall(from, dir, UPG_CFG.beam.range);
  const hit = upgRayEnemy(from, dir, wall);
  const dist = hit ? hit.d : wall;
  const end = from.clone().addScaledVector(dir, dist);
  if (hit) {
    applyDamage(hit.en, UPG_CFG.beam.dps * dt);
    b.hits += UPG_CFG.beam.dps * dt;
    b.target = hit.en;
    // ドーパミン：ビームは当たり続けるので一定間隔で1ヒットと数える
    b.hitT -= dt;
    if (b.hitT <= 0) { b.hitT = UPG_CFG.chips.dopamine.beamHitInterval; upgCountHit(hit.en); }
  } else b.target = null;
  const fx = upgBeamFx();
  const jit = 1 + Math.sin(UPG.t * 60) * 0.18;
  for (let i = 0; i < 2; i++) {
    const eye = upgEyePoint(i === 0 ? -1 : 1, false, new THREE.Vector3());
    upgPlaceRod(fx.outer[i], eye, end); fx.outer[i].scale.x = fx.outer[i].scale.z = jit;
    upgPlaceRod(fx.core[i], eye, end);
  }
  fx.hit.position.copy(end);
  fx.hit.visible = true;
  fx.hit.scale.setScalar(hit ? 1.4 + Math.random() * 0.4 : 0.8);
  if (hit && Math.random() < 0.3) spawnFleshBurst(end, 1, 1.2, null, 0.6);
}

/* --- バルカン砲：こめかみの小型銃から交互に撃つ。当たるとスタン値だけが増える --- */
function upgVulcanFx() {
  if (UPG.vulcan.fx) return UPG.vulcan.fx;
  const fx = { tracers: [], flashes: [], i: 0 };
  for (let k = 0; k < 18; k++) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 5, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.visible = false; m.frustumCulled = false; scene.add(m);
    fx.tracers.push({ m, life: 0 });
  }
  for (let k = 0; k < 2; k++) {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffe0a0, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }));
    f.visible = false; scene.add(f);
    fx.flashes.push({ m: f, life: 0 });
  }
  UPG.vulcan.fx = fx;
  return fx;
}
function upgUpdateVulcan(dt, rdt) {
  const v = UPG.vulcan;
  const fx = upgVulcanFx();
  for (const t of fx.tracers) if (t.life > 0) { t.life -= rdt; if (t.life <= 0) t.m.visible = false; else t.m.material.opacity = t.life / 0.07; }
  for (const f of fx.flashes) if (f.life > 0) { f.life -= rdt; if (f.life <= 0) f.m.visible = false; }
  const want = upgHasAction('vulcan') && UPG.eHeld && upgCanUseSkill();
  v.on = want;
  if (!want) { v.t = 0; return; }
  v.t -= dt;
  while (v.t <= 0) {
    v.t += UPG_CFG.vulcan.interval;
    upgAimBasis();
    const side = (v.side++ % 2) ? 1 : -1;
    const muzzle = upgEyePoint(side, true, new THREE.Vector3());
    const dir = _uF.clone();
    dir.addScaledVector(_uR, (Math.random() - 0.5) * 2 * UPG_CFG.vulcan.spread).addScaledVector(_uU, (Math.random() - 0.5) * 2 * UPG_CFG.vulcan.spread).normalize();
    const from = camera.position;
    const wall = upgRayWall(from, dir, UPG_CFG.vulcan.range);
    const hit = upgRayEnemy(from, dir, wall);
    const end = from.clone().addScaledVector(dir, hit ? hit.d : wall);
    if (hit) {
      applyStun(hit.en, UPG_CFG.vulcan.stun);
      hit.en.hitFlash = 0.06;
      v.stunDealt = (v.stunDealt || 0) + UPG_CFG.vulcan.stun;
      hit.en._upgHitFrame = -1;          // 連射は1発ごとに1ヒット（同じフレームに2発出ても数える）
      upgCountHit(hit.en);
    }
    v.shots++;
    const tr = fx.tracers[fx.i++ % fx.tracers.length];
    upgPlaceRod(tr.m, muzzle, end); tr.life = 0.07;
    const fl = fx.flashes[side < 0 ? 0 : 1];
    fl.m.position.copy(muzzle); fl.m.visible = true; fl.life = 0.04;
    fl.m.scale.setScalar((state === S.HEAD ? 0.8 : 0.3) * (0.8 + Math.random() * 0.6));   // 一人称では目の前なので小さく
    upgTone([1400 + Math.random() * 200], 0.03, 'square', 0.02);
  }
}

/* =========================================================
   ジャンプ拡張：ジェットパック（頭モードのみ）
   ========================================================= */
function upgOnHeadJump() { if (upgHasAction('jetpack')) UPG.jet.armedAt = UPG.t; }
// updateHeadMode から毎フレーム呼ぶ。頭の上下の速度への加算と、天井の制限
function upgHeadThrust(dt) {
  const j = UPG.jet, c = UPG_CFG.jet;
  j.flying = false;
  if (!upgHasAction('jetpack') || headDead || state !== S.HEAD) return;
  if (headGrounded) { j.armedAt = j.armedAt === UPG.t ? j.armedAt : -1; j.used = false; j.fuel = Math.min(c.fuel, j.fuel + dt * c.fuel / c.recharge); }
  const armed = j.armedAt >= 0 && UPG.t - j.armedAt >= c.armDelay;
  if (armed && keys.Space && !headGrounded && j.fuel > 0 && locked() && !upgBenchOpen()) {
    j.flying = true; j.used = true;
    j.fuel = Math.max(0, j.fuel - dt);
    headVy = Math.min(c.maxRise, headVy + (c.thrust + (headVy > 0 ? CONFIG.headGravity : CONFIG.headFallGravity)) * dt);
  }
  // 天井（ステージでは今いる部屋の天井の少し下）。普通のジャンプは今までどおりなので、飛んだときだけ効かせる
  if (!j.used) return;
  let ceil = c.ceiling;
  if (typeof STG !== 'undefined' && STG.L) {
    const sp = STG.L.spaces.find((s) => s.type !== 'view' && inR(s, playerPos.x, playerPos.z));
    if (sp && sp.h) ceil = Math.min(ceil + 3, (sp.fy || 0) + sp.h - 0.45);
  }
  if (headH > ceil) { headH = ceil; if (headVy > 0) headVy = 0; }
}

/* =========================================================
   頭モード通常攻撃：鉄の足（左クリックで前を蹴る）
   ========================================================= */
function upgHeadAttack() {
  const c = UPG_CFG.ironLegs, L = UPG.legs;
  if (!upgHasAction('ironLegs') || state !== S.HEAD || headDead || player.hp <= 0 || !upgCanUseSkill()) return false;
  if (L.cd > 0) return false;
  L.cd = c.cooldown;
  L.swing = c.swing;
  upgSfx('kick');
  const f = _uA.set(-Math.sin(yaw), 0, -Math.cos(yaw));
  const cosA = Math.cos(c.angle * Math.PI / 180);
  let hit = 0;
  for (const en of enemies) {
    if (en.state === E.DEAD || en.state === E.HIDDEN || !en.group.visible) continue;
    const p = en.group.position;
    const dx = p.x - headPos.x, dz = p.z - headPos.z, d = Math.hypot(dx, dz);
    const r = en.boss ? 0.7 : 0.45;
    if (d - r > c.range) continue;
    if (d > 0.05 && (dx * f.x + dz * f.z) / d < cosA) continue;
    if (headPos.y > p.y + 2.4) continue;
    applyDamage(en, c.damage);
    applyStun(en, c.stun);
    en.hitFlash = 0.1;
    hit++;
    spawnFleshBurst(new THREE.Vector3(p.x - dx / (d || 1) * r, headPos.y, p.z - dz / (d || 1) * r), 2, 1.4, null, 0.4);
  }
  L.hits += hit;
  if (hit) { upgSfx('kickHit'); addShake(0.08); }
  return true;
}
function upgUpdateLegs(dt, rdt) {
  const L = UPG.legs;
  if (L.cd > 0) L.cd = Math.max(0, L.cd - dt * upgAttackSpeedMul());
  if (L.swing > 0) L.swing = Math.max(0, L.swing - rdt);
}

/* =========================================================
   頭に付く見た目（プレイヤーの頭・機械の頭で共用）
   頭の球は半径 0.24。前は -z。チップのモデルは根元が原点で +y が外向き
   ========================================================= */
function upgMat(c, opts) { return new THREE.MeshLambertMaterial(Object.assign({ color: c }, opts || {})); }
function upgGlow(c, op) { return new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op == null ? 0.9 : op, depthWrite: false, blending: THREE.AdditiveBlending }); }
function _m(geo, mat, x, y, z) { const m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); return m; }
const UPG_MODELS = {
  // --- チップ（根元は頭に少し埋まる。y<0 が頭の中） ---
  tube(g) {          // 小型真空管（ドーパミン）
    g.add(_m(new THREE.CylinderGeometry(0.022, 0.026, 0.03, 12), upgMat(0x3a3430), 0, -0.002, 0));
    for (let k = 0; k < 4; k++) g.add(_m(new THREE.CylinderGeometry(0.003, 0.003, 0.03, 4), upgMat(0xc8b070), Math.cos(k * 1.57) * 0.012, -0.02, Math.sin(k * 1.57) * 0.012));
    g.add(_m(new THREE.CylinderGeometry(0.017, 0.017, 0.05, 12), upgMat(0xffe0b0, { transparent: true, opacity: 0.55 }), 0, 0.04, 0));
    g.add(_m(new THREE.SphereGeometry(0.017, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), upgMat(0xffe0b0, { transparent: true, opacity: 0.55 }), 0, 0.065, 0));
    const fil = _m(new THREE.CylinderGeometry(0.006, 0.006, 0.03, 6), upgGlow(0xffa030), 0, 0.04, 0); fil.name = 'glow'; g.add(fil);
  },
  dial(g) {          // ダイヤル（アドレナリン）
    g.add(_m(new THREE.CylinderGeometry(0.03, 0.034, 0.014, 16), upgMat(0x2a2a2a), 0, 0.002, 0));
    g.add(_m(new THREE.CylinderGeometry(0.022, 0.024, 0.026, 12), upgMat(0xc83a2a), 0, 0.022, 0));
    g.add(_m(new THREE.BoxGeometry(0.006, 0.006, 0.02), upgMat(0xf0f0e0), 0, 0.036, -0.009));
    for (let k = 0; k < 8; k++) g.add(_m(new THREE.BoxGeometry(0.003, 0.002, 0.007), upgMat(0xe0e0d0), Math.sin(k * 0.785) * 0.031, 0.01, -Math.cos(k * 0.785) * 0.031));
  },
  terminal(g) {      // 端子（神経伝達促進）：針が頭に刺さる
    g.add(_m(new THREE.BoxGeometry(0.05, 0.02, 0.032), upgMat(0x2e4a6a), 0, 0.012, 0));
    for (let k = -1; k <= 1; k++) {
      g.add(_m(new THREE.CylinderGeometry(0.0025, 0.001, 0.04, 4), upgMat(0xd0d4d8), k * 0.015, -0.014, 0));
      g.add(_m(new THREE.CylinderGeometry(0.004, 0.004, 0.012, 6), upgMat(0xd8b860), k * 0.015, 0.027, 0.006));
    }
    const led = _m(new THREE.SphereGeometry(0.005, 6, 4), upgGlow(0x5ab0ff), 0.018, 0.024, -0.012); led.name = 'glow'; g.add(led);
  },
  lamp(g) {          // 表示灯（凝固促進）
    g.add(_m(new THREE.CylinderGeometry(0.024, 0.028, 0.018, 14), upgMat(0x4a4e50), 0, 0.004, 0));
    g.add(_m(new THREE.CylinderGeometry(0.02, 0.02, 0.008, 14), upgMat(0x8a9094), 0, 0.016, 0));
    const dome = _m(new THREE.SphereGeometry(0.018, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), upgMat(0x5ad87a, { emissive: 0x1a6a2a }), 0, 0.02, 0); dome.name = 'glow'; g.add(dome);
  },
  toggle(g) {        // トグルスイッチ（リミッター解除）
    g.add(_m(new THREE.BoxGeometry(0.036, 0.014, 0.05), upgMat(0x2a2a2a), 0, 0.004, 0));
    g.add(_m(new THREE.CylinderGeometry(0.01, 0.012, 0.01, 10), upgMat(0xb0b4b8), 0, 0.015, 0));
    const lever = new THREE.Group(); lever.position.y = 0.018; lever.rotation.x = -0.5;
    lever.add(_m(new THREE.CylinderGeometry(0.004, 0.005, 0.04, 6), upgMat(0xd0d4d8), 0, 0.02, 0));
    lever.add(_m(new THREE.SphereGeometry(0.008, 8, 6), upgMat(0xff5ad0), 0, 0.042, 0));
    g.add(lever);
    g.add(_m(new THREE.BoxGeometry(0.03, 0.002, 0.008), upgMat(0xffd040), 0, 0.012, 0.02));
  },
  // --- 改造パーツ（原点は anchor） ---
  vulcan(g) {
    for (const sx of [-1, 1]) {
      g.add(_m(new THREE.BoxGeometry(0.07, 0.07, 0.16), upgMat(0x4a4e52), sx * 0.255, 0, 0));
      for (let k = 0; k < 3; k++) {
        const brl = _m(new THREE.CylinderGeometry(0.009, 0.009, 0.14, 6), upgMat(0x202224), sx * 0.255 + Math.cos(k * 2.1) * 0.018, Math.sin(k * 2.1) * 0.018, -0.12);
        brl.rotation.x = Math.PI / 2; g.add(brl);
      }
      g.add(_m(new THREE.BoxGeometry(0.03, 0.03, 0.08), upgMat(0x6a6e72), sx * 0.225, 0, 0.03));
    }
  },
  beam(g) {
    for (const sx of [-1, 1]) {
      const ring = _m(new THREE.CylinderGeometry(0.04, 0.045, 0.05, 12), upgMat(0x3a3a3a), sx * 0.08, 0, -0.015);
      ring.rotation.x = Math.PI / 2; g.add(ring);
      const lens = _m(new THREE.CircleGeometry(0.03, 12), new THREE.MeshBasicMaterial({ color: 0xff3a20 }), sx * 0.08, 0, -0.042);
      lens.rotation.y = Math.PI; lens.name = 'glow'; g.add(lens);
    }
    g.add(_m(new THREE.BoxGeometry(0.1, 0.014, 0.02), upgMat(0x3a3a3a), 0, 0.01, -0.01));
  },
  jetpack(g) {
    for (const sx of [-1, 1]) {
      g.add(_m(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 10), upgMat(0x7a8088), sx * 0.1, -0.04, 0.02));
      g.add(_m(new THREE.SphereGeometry(0.05, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), upgMat(0x8a9098), sx * 0.1, 0.07, 0.02));
      g.add(_m(new THREE.CylinderGeometry(0.03, 0.05, 0.06, 8), upgMat(0x2a2a2a), sx * 0.1, -0.18, 0.02));
      const flame = _m(new THREE.ConeGeometry(0.045, 0.28, 8), upgGlow(0xffa040, 0.85), sx * 0.1, -0.34, 0.02);
      flame.rotation.x = Math.PI; flame.visible = false; flame.name = 'flame';
      g.add(flame);
    }
    g.add(_m(new THREE.BoxGeometry(0.28, 0.04, 0.05), upgMat(0x3a3430), 0, -0.02, -0.02));
  },
  legs(g) {          // 鉄の足：首の切断面に付く台座と、関節のある4本の脚
    g.add(_m(new THREE.CylinderGeometry(0.11, 0.09, 0.05, 14), upgMat(0x5a5e64), 0, 0, 0));
    g.add(_m(new THREE.CylinderGeometry(0.04, 0.04, 0.02, 10), upgMat(0x8a2a20), 0, -0.03, 0));
    g.userData.legs = [];
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + k * Math.PI / 2;
      const hip = new THREE.Group();
      hip.position.set(Math.sin(a) * 0.08, -0.02, Math.cos(a) * 0.08);
      hip.rotation.y = a;
      const thigh = new THREE.Group(); thigh.rotation.x = 0.9; hip.add(thigh);
      thigh.add(_m(new THREE.BoxGeometry(0.022, 0.022, 0.11), upgMat(0x8a8f96), 0, 0, 0.055));
      thigh.add(_m(new THREE.SphereGeometry(0.016, 8, 6), upgMat(0x40444a), 0, 0, 0));
      const knee = new THREE.Group(); knee.position.z = 0.11; knee.rotation.x = 0.9; thigh.add(knee);
      knee.add(_m(new THREE.SphereGeometry(0.014, 8, 6), upgMat(0x40444a), 0, 0, 0));
      knee.add(_m(new THREE.CylinderGeometry(0.008, 0.004, 0.12, 6), upgMat(0x9aa0a8), 0, 0, 0.06));
      knee.children[1].rotation.x = Math.PI / 2;
      g.add(hip);
      g.userData.legs.push({ hip, thigh, knee, front: Math.cos(a) < 0 });
    }
  },
};
// アイテムの見た目を作る（原点：チップは根元、パーツは anchor）
function upgMakeModel(id) {
  const it = UPG_ITEM[id];
  const g = new THREE.Group();
  g.name = 'item:' + id;
  g.userData.itemId = id;
  UPG_MODELS[it.model](g);
  g.traverse((o) => { if (o.isMesh) o.userData.itemId = id; });
  return g;
}
// 頭基準の置き方（パーツ：anchor の位置と向き）
function upgApplyAnchor(obj, it) {
  obj.position.fromArray(it.anchor.pos);
  obj.rotation.set(it.anchor.rot[0], it.anchor.rot[1], it.anchor.rot[2]);
}
// セーブの内容どおりに頭の飾りを作り直す（rig は頭の座標系のグループ）。作った物の一覧を返す
function upgBuildRig(rig) {
  while (rig.children.length) {
    const c = rig.children[0];
    rig.remove(c);
    c.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); } });
  }
  const out = { parts: {}, chips: {} };
  for (const slot in UPG.save.parts) {
    const id = UPG.save.parts[slot];
    if (!id) continue;
    const m = upgMakeModel(id);
    upgApplyAnchor(m, UPG_ITEM[id]);
    rig.add(m);
    out.parts[id] = m;
  }
  for (const c of UPG.save.chips) {
    const m = upgMakeModel(c.id);
    m.position.fromArray(c.p);
    m.quaternion.fromArray(c.q);
    rig.add(m);
    out.chips[c.id] = m;
  }
  rig.userData.rev = UPG.rev;
  rig.userData.items = out;
  return out;
}
// 鉄の足の動き（歩く・蹴る）とジェットパックの炎
function upgAnimateRig(items, opts) {
  const legs = items.parts.ironlegs;
  if (legs) {
    const sw = UPG.legs.swing > 0 ? Math.sin((1 - UPG.legs.swing / UPG_CFG.ironLegs.swing) * Math.PI) : 0;
    const walk = opts.walk ? Math.sin(UPG.t * 14) : 0;
    legs.userData.legs.forEach((l, i) => {
      const ph = (i % 2 ? 1 : -1) * walk;
      l.thigh.rotation.x = 0.9 + ph * 0.25 - (l.front ? sw * 1.1 : 0);
      l.knee.rotation.x = 0.9 - (l.front ? sw * 0.9 : 0);
    });
  }
  const jet = items.parts.jetpack;
  if (jet) jet.traverse((o) => { if (o.name === 'flame') { o.visible = !!opts.flying; o.scale.y = 0.8 + Math.random() * 0.5; } });
  for (const id in items.chips) items.chips[id].traverse((o) => {
    if (o.name === 'glow' && o.material) o.material.opacity = 0.65 + Math.sin(UPG.t * 6 + id.length) * 0.25;
  });
}
// プレイヤーの頭（headMesh）に付ける。headMesh は yaw に合わせて回っていないので、向きだけ合わせる
let upgPlayerRig = null;
function upgSyncPlayerHead() {
  if (!upgPlayerRig) { upgPlayerRig = new THREE.Group(); upgPlayerRig.name = 'upgRig'; headMesh.add(upgPlayerRig); }
  if (upgPlayerRig.userData.rev !== UPG.rev) upgBuildRig(upgPlayerRig);
  headMesh.rotation.set(0, yaw, 0);
  const items = upgPlayerRig.userData.items;
  // ライジング中は首のカメラのすぐ前に頭があるので、背中のタンクで視界を塞がないよう頭モードのときだけ出す
  if (items.parts.jetpack) items.parts.jetpack.visible = state === S.HEAD;
  const moving = state === S.HEAD && headGrounded && (keys.KeyW || keys.KeyA || keys.KeyS || keys.KeyD);
  upgAnimateRig(items, { flying: UPG.jet.flying, walk: moving });
}

/* =========================================================
   毎フレーム
   ========================================================= */
function upgUpdate(dt, rdt) {
  UPG.t += rdt;
  UPG.frame++;
  if (UPG.neural.t > 0) UPG.neural.t = Math.max(0, UPG.neural.t - dt);
  upgUpdateBeam(dt);
  upgUpdateVulcan(dt, rdt);
  upgUpdateLegs(dt, rdt);
  upgSyncPlayerHead();
  upgUpdateXpOrbs(dt, rdt);
  upgUpdateSparks(rdt);
  if (typeof benchUpdate === 'function') benchUpdate(rdt);
  upgUpdateHud(rdt);
}

/* ---------- デバッグ（コンソールから） ---------- */
window.BKUpg = {
  grant(n) { upgAddXp(n); return UPG.save.xp; },
  dump() { return JSON.parse(JSON.stringify(UPG.save)); },
  reset() {
    UPG.save = upgDefaultSave(); upgSave();
    UPG.beam.cd = 0; UPG.dopa.hits = 0; UPG.dopa.stage = 0; UPG.neural.t = 0;
    if (typeof STG !== 'undefined' && STG.L && STG.L.xpOrbs) for (const o of STG.L.xpOrbs) { o.got = false; o.state = 'rest'; o.g.visible = true; o.g.position.copy(o.home); o.g.scale.setScalar(1); }
    upgClearDrops();
    return UPG.save;
  },
  // 所持と装着をまとめて（テスト・確認用）。チップは頭の上の空いている所に刺す
  equip(id) {
    const it = UPG_ITEM[id];
    if (!it) return false;
    UPG.save.owned[id] = true;
    if (it.category === 'part') return upgEquipPart(id).ok;
    const n = UPG.save.chips.length, a = n * 1.1 + 0.4;
    const p = new THREE.Vector3(Math.sin(a) * 0.12, 0.2, Math.cos(a) * 0.12).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), p);
    p.multiplyScalar(0.235);
    return upgPlaceChip(id, p.toArray(), q.toArray());
  },
  cfg: UPG_CFG,
  items: UPG_ITEMS,
};
