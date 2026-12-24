# 付録A：調整値の全量（現行モックのソースから自動抽出）

現行モック（`main` ブランチ）の調整値を、コメントごとそのまま抜き出したもの。数値・単位・意図はここが正。
再実装では**同じ名前・同じ既定値**で調整用の設定にまとめ、実行中に変えられるようにすること（手触りの比較に使う）。

> 単位：時間は秒（s）、距離はメートル（m）、角度は度（deg）またはラジアン（rad）と各コメントに記載。
> 「ワールド時間」はスローモーションの影響を受ける時間、「実時間」は受けない時間。

## 戦闘・モード全般（main.js の CONFIG）

```js
const CONFIG = {
  /* --- ライジング（Q長押しで脊柱を伸ばす）--- */
  risingInteractRange: 7.0,    // スタン中の敵・死体に□が出る半径(m)
                               // ※ライジング中は移動不可（実装負荷軽減のためオミット）
  spineLength: 0.75,           // 伸びる脊柱の長さ(m)
  spineSegments: 9,
  severEnterTime: 0.28,        // 伸びきるまで(s)
  severExitTime: 0.18,         // Qを離してから戻るまで(s)
  risingSnapBack: 0.32,        // 戻るときに縮みすぎる量（ゴム感）
  slowMotionScale: 0.2,        // ライジング中のワールド速度（カメラ操作は影響を受けない）
  risingCutDamage: 0,          // 腕を斬ったときに敵へ入るダメージ。
                               // 0＝腕が減るだけでHPは減らない（斬撃で倒せない）
  targetRadiusPx: 120,         // □を選択するクロスヘアからの画面距離(px)
                               // ※高さ720px基準。実際の判定は画面高さに比例させるので
                               // 解像度が変わっても見た目の幅は同じになる
  fovNormal: 75,
  // 首越しカメラ。伸びた首を肩の代わりにした肩越し構図：
  // 頭の右後ろ・頭より少し低い位置から前を見て、首と頭が画面左に入る
  neckCamBack: 0.72,           // 頭からの後ろ(m)
  neckCamSide: 0.56,           // 頭からの右(m)。頭を画面左へ寄せて中央を空ける
  neckCamHeight: -0.16,        // 頭からの高さ(m)。負＝頭より下から首越しに見る
  fovNeck: 84,
  // 入りの演出（実時間）。何度も使う操作なので短く・止まらずに
  neckCamSlideTime: 0.30,      // 一人称→首越しの位置へ寄るまで(s)
  neckCamClimbStart: 0.06,     // 高さだけ頭から遅れて追う：追い始め(s)
  neckCamClimbEnd: 0.50,       //   追いつく(s)。この間、頭が先に上へ抜けて首を見上げる
  neckCamBulge: 0.35,          // 寄る途中だけ後ろへ膨らむ量(m)。首を画に入れるため

  /* --- 頭モード（ライジング中にSpaceで体を切り離す）--- */
  headBleedDuration: 10.0,     // 頭モードは出血で死ぬ。HP100を使い切るまで(s)
  headBleedTick: 0.25,         // 減る間隔(s)。1回 = playerMaxHp/(duration/tick) = 2.5
                               // ※時間制限ではなくHPなので、敵に殴られたぶんだけ早く死ぬ
  bloodDecalStepFar: 0.55,     // 血痕を落とす移動距離(m)。HP満タン時
  bloodDecalStepNear: 0.20,    // 同・瀕死時。減るほど間隔が詰まって出血が濃くなる
  bloodDecalLife: 16.0,        // 血痕が消えるまで(s)
  bloodDecalMax: 150,          // 同時に置ける血痕の数（超えた古い順に消える）
  headMoveSpeed: 6.6,          // 死体が爆発する前に届くようキビキビ動かす（旧4.4）
  headJumpSpeed: 16.5,
  headGravity: 52,             // 上昇中の重力。速度に合わせて締める
  headFallGravity: 78,         // 下降中はさらに強くしてふわつかせない
  headRestHeight: 1.06,        // 蜘蛛脚で立っているときの頭の高さ(m)
                               // ※これを下げると脚先が床に埋まる。
                               //   待機だけでなく、歩行アニメで脚が伸びたときで合わせてある
  headDetachPop: 3.6,          // 切り離した瞬間の跳ね（上）
  headDetachBack: 0.8,         // 切り離した瞬間に頭が後ろへ退く距離(m)
                               // ※0だと頭が自分の死体の中に埋まり、
                               //   後方カメラも死体で埋まる
  headCamDistance: 2.6,        // 三人称カメラ
  headCamHeight: 1.30,
  headTailLength: 1.5,         // しっぽになった脊柱の伸び倍率

  /* --- 死体 / 乗っ取り --- */
  corpseInteractDistance: 5.0, // 頭モードで[F]が出る距離(m)
  possessDuration: 1.15,       // 乗っ取り演出の長さ(s)
  possessStabAt: 0.55,         // 脊柱が首元に突き刺さるタイミング(0-1)

  /* --- 蜘蛛脚（ライジング中に首元から左右3本ずつ生える）--- */
  spiderLegsPerSide: 3,
  spiderLegSeg: [0.72, 0.78, 0.58],  // 根本→先端の各節の長さ(m)。合計2.08m
  spiderLegThick: 0.075,
  spiderLegFan: 0.46,          // 3本の前後への開き(rad)
  spiderLegTilt: 0.95,         // 第1関節の外向き傾き(rad)
  spiderLegBend: 1.95,         // 第2関節の折れ(rad)
  spiderLegClaw: 0.72,         // 第3関節の折れ(rad)
  spiderIdleSway: 0.10,        // 待機時の揺れ幅(rad)
  // 斬撃中は脚を伸ばして胸の高さで薙ぐ（値は待機ポーズからの差分）
  spiderSlashTilt: 0.42,
  spiderSlashBend: -1.60,
  spiderSlashClaw: -0.55,
  spiderSlashWindup: 0.30,     // 振りかぶりに使う割合(0-1)
  spiderSlashBack: 0.50,        // 後ろへ振りかぶる角度(rad)
  spiderSlashSweep: 3.0,        // 振りかぶり位置から前へ薙ぐ総量(rad)
                                // 約中間で脚先が真正面を通る
  spiderSwingTime: 0.34,       // 切断時の見た目だけの振り(s)

  /* --- 蜘蛛脚の展開 --- */
  spiderRiseScale: 0.76,       // ライジング中だけ脚を小さくする（頭モードは1.0のまま）
                               // ※頭モードの脚は体を支えている＝縮めると床に埋まる
  // 脚が視界（カメラと□の間）を塞がないようにするフェード。
  // 脚の付け根は頭＝カメラのすぐ手前にあるので、これが無いと必ず何本か画面を横切る。
  // 「カメラに近い」かつ「画面中央（＝狙っている□の方向）にある」節だけを消す。
  //   → 画面の端で構図を作っている脚はそのまま残り、邪魔な分だけ消える
  legFadeNear: 0.62,           // これより近ければ消える側(m)
  legFadeFar: 2.00,            // これより遠ければ距離だけで不透明(m)
  legFadeCenterPx: 300,        // 画面中心からこの距離より内側は消える(px・高さ720基準)
  legFadeEdgePx: 560,          // これより外側は消さない(px・同上)
  legSlashDeploySpeed: 40,     // 斬撃で脚が飛び出す速さ(1/s)。約0.05秒で伸びきる
  legDeploySpeed: 9,           // 格納の速さ(1/s)。斬り終わってから約0.3秒で頭の中へ戻る
                               // ※脚の向きは常に体の向き基準で真下へ垂れる。
                               //   ターゲット方向への軸補正は入れていない

  /* --- 敵を倒したときの頭の破裂 --- */
  headBurstPieces: 12,
  headBurstSpeed: 5.0,
  headBurstGravity: 26,

  /* --- 切断された部位 --- */
  partDriftSpeed: 0.9,         // 体から離れる速度(m/s・ワールド時間)
  partDriftUp: 0.55,           // 上方向成分
  partDriftDamp: 0.65,         // 減衰(毎秒)
  partFloatDuration: 4,        // モード終了後、落下するまでの秒数
  partDropGravity: 30,

  /* --- 腕回収（実験：滞空→Q解除→蜘蛛脚→FPS装着。旧方式も比較可能）--- */
  harvestExitTime: 0.28,       // 腕予約時のみ復帰を少し延ばす
  harvestReachTime: 0.14,      // Q解除から把持（実時間）
  harvestApproachTime: 0.29,   // 旧腕排出まで
  harvestAttachTime: 0.38,     // Q解除から装着（FPS復帰後）
  harvestRetractTime: 0.10,    // 装着後、脚を頭に格納
  harvestFloatHeight: 1.25,   // 肩より上、敵の頭上まで飛ばす
  harvestFloatRise: 0.36,     // 初速の強い上昇（実時間）
  harvestReselectTime: 0.48,  // 再斬撃の小さな揺れ（実時間）
  harvestReselectLift: 0.23,
  armGraftTime: 0.42,          // 旧方式（比較用）
  armGraftWindup: 0.30,        // うち「タメ」に使う割合(0-1)
  armGraftBack: 0.65,          // タメで一度引く距離(m)
  armGraftSpin: 26,            // 飛んでいる間の回転(rad/s)
  armGraftSwell: 0.35,         // 飛んでいる間の膚らみ
  armGraftHitstop: 0.13,
  armGraftShake: 0.38,
  armEjectSpeed: 5.0,          // 外れた古い腕が弾け飛ぶ速さ
  armEjectGibs: 9,             // 床の腕が肉片になるときの破片数
  armEjectGibSpeed: 2.6,       // その肉片の飛び散る速さ
  armDropLife: 3.0,            // 捨てた腕が床に残る秒数（ワールド時間）。過ぎると肉片になる
  armDropBlinkLead: 1.2,       // 残りこの秒数から点滅して「もう消える」と知らせる
  armEjectForward: 0.9,        // 射出に混ぜる前方成分。真横だと視界外へ飛んで拾えない
  armGibLife: 3.0,             // 腕から出た肉片が消えるまで(s)。交換のたびに床に溜めない

  /* --- 頭切断（ライジングでのフィニッシュ）--- */
  headCutHitstop: 0.45,
  headCutShake: 0.9,

  /* --- 掴みフィニッシャー（パンチの延長・自動発動）---
     発動条件は resolvePunch() 参照。プレイヤーは演出中に動けず無敵。
     ワールドは掴んでいる間だけスローになり、拳の動きだけ等速で見せる。      */
  finisherOnStun: true,        // スタン中の敵を殴ったら掴む
  finisherOnKill: false,       // そのパンチでHPが0になるときも掴む。
                               // false＝倒すだけでは掴まず、従来の頭破裂で死ぬ
                               // （死体は同じようにできるので乗っ取りには影響なし）
  finisherReach: 0.16,         // 拳が頭に届くまで(s)
  finisherHold: 0.42,          // 掴んで引き寄せている時間(s)
  finisherRecover: 0.38,       // 潰したあとの硬直(s)
  finisherSlowScale: 0.28,     // 掴んでいる間のワールド速度
  finisherPullDist: 2.0,       // 掴んでいる間の敵（原点）との距離(m)
                               // ※敵は前のめりなので頭はこの約1.1m手前、目の高さ付近に来る。
                               //   これより近い敵は腕の長さぶん押し戻す
  finisherPullSpeed: 7.0,      // 引き寄せ速度(m/s・実時間)
  finisherLean: 0.45,          // 掴まれた敵の前のめり(rad)。スタン姿勢0.35からの続き
  finisherHitstop: 0.36,
  finisherShake: 1.0,
  finisherBurstSpeedMul: 1.8,  // 破裂の勢い（通常の頭破裂に対する倍率）

  /* --- 腕の耐久 --- */
  armMaxHp: 100,
  armHitCost: 20,              // 近接をヒットさせるごとに減る量
  armLostPieces: 7,            // 腕が肉片になるときの破片数

  /* --- 銃腕 --- */
  gunDamage: 10,
  gunStun: 6,                  // ダメージ(10)より低くして、銃は「HP軸」に寄せる
  gunInterval: 0.25,           // 連射間隔(s)
  gunShotCost: 5,              // 1発ごとに腕HPが減る量
  gunBulletSpeed: 44,
  gunRange: 26,
  gunRecoil: 0.16,             // 一人称の腕の跳ね上がり(m)
  // 当たり判定。敵の体を「足元+0.95〜+1.95」の縦線分として見て、
  // 弾が1フレームで通った線分との最短距離で当たりを取る。
  // 高さを固定した1点で見ていると、触手で持ち上げた敵や投げた敵に当たらない
  gunHitRadius: 0.85,          // 当たり半径(m)。縦線分で見るぶん、
                               // 以前の「胸の1点・半径0.9」より当たる体積は広い
  gunHitRadiusHeld: 1.05,      // 拘束中／投げられて飛んでいる敵の当たり半径(m)。
                               // 暴れて速く動くぶん、こちらは甘く見る
  gunTetherDamageMul: 1.6,     // 触手で拘束している敵を撃ったときのダメージ倍率。
                               // 動けない的を撃っている＝腕を組み合わせた見返り
  gunTetherHitstop: 0.04,      // 同・ヒットストップ（通常の射撃は0.02）
  purgeHitRadius: 0.95,        // パージした手首の当たり半径(m)

  /* --- 触手腕（TENTACLE）---
     手首から先が3本の触手になっている腕。普段は根元が腕の中に引っ込んでいて、
     外に出ている先端だけがクネクネ動く。
       短押し : 左右2コンボの薙ぎ払い（パンチより射程が長く・速く・弱い＝牽制）
       長押し : クロスヘア方向へ触手を伸ばし、当たった敵に刺して拘束。
                刺したまま視点を振ると敵が振り回され、勢いが乗った状態で
                離すとその方向へ投げ飛ばせる。                               */
  tentSegs: 11,                // 触手1本の節の数（一人称の手元）
  tentBeamSegs: 48,            // 伸ばした触手（ワールド側）の節の数。
                               // 最大10mまで伸びるので粒が切れない数が要る
  tentLength: 0.80,            // 触手1本の全長(m)。手首から出ていない分は腕の中
  tentIdleOut: 0.44,           // 待機時に手首から出ている長さ(m)。
                               // 「3本あること」が一目で分かる長さが要るので、
                               // 引っ込ませすぎない（残り0.36mが腕の中）
  tentSpread: 0.062,           // 3本の根元の広がり(m)
  tentIdleWave: 0.10,          // 待機のうねり幅(m)。先端ほど大きく振れる
  tentIdleSpeed: 2.3,          // 待機のうねりの速さ。ランダムではなく位相差で生物感を出す
  tentIdleBreath: 0.7,         // 呼吸（ゆっくり伸び縮みする）の速さ(rad/s)
  tentIdleAccent: 1.6,         // たまに1本だけ大きくうねる量（0で無効）
  // 節の遅延追従。根元は理想位置へすぐ、先端ほど遅れて寄るので
  // 根元から先端へ波が伝わる＝鞭に見える
  tentFollowRoot: 60,          // 根元の追従の速さ(1/s)。ほぼ即時
  tentFollowTip: 11,           // 先端の追従の速さ(1/s)。小さいほど遅れて鞭感が出る

  /* 薙ぎ払い（短押し・左右2コンボ）
     判定は「前方扇の即時判定」ではなく、アニメと同じ角度を毎フレーム進めて
     刃の通った帯だけを薙ぐ（tentSweepPose / updateTentacleSweep）。
     途中で入ってきた敵も巻き込めるし、1段目と2段目で判定の左右が分かれる  */
  tentSweepStartup: 0.09,      // 振りかぶり。ここは判定なし
  tentSweepActive: 0.22,       // 薙ぎ抜き＝判定が出ている時間。尺を使って「薙いだ」と読ませる
  tentSweepCancel: 0.24,       // キャンセル可能点（発生からの時間）。
                               // アニメ尺とは別に持たせて、長い振りでもテンポを保つ
  tentSweepRecover: 0.26,      // 硬直
  tentSweepRange: 4.2,         // 射程。パンチ(2.4)より長い中距離
  tentSweepSpan: 78,           // 振り抜きで刃が向く角度(deg)。
                               // 振りかぶり側(-35度)から この角度まで薙ぎ払う
  tentSweepBand: 16,           // 刃の太さ(deg)。この幅ぶん左右に余裕を持たせる。
                               // 「横に広い」は帯の太さではなく薙いだ総角度(約100度)で出す
  tentSweepHitWindup: 0.20,    // 判定が振りかぶり側へ戻る量(tentSweepSpan比)。
                               // 見た目(0.45)より浅くして、1段目と2段目で
                               // 当たる側がはっきり分かれるようにしてある
  tentSweepDamage: 9,          // パンチ(20)の半分以下＝削り役
  tentSweepStun: 14,
  tentSweepHitCost: 8,         // ヒット1体ごとに減る腕HP
  tentSweepComboReset: 1.1,    // これだけ振らないと1段目に戻る(s)
  tentSweepBuffer: 0.38,       // 薙ぎ払いの先行入力を覚えておく長さ(s)。
                               // 振りが長いぶんキャンセル可能点(0.33s)も遅いので、
                               // 拳の inputBufferTime(0.25s)のままだと2段目が食われる
  tentSweepArc: 1.2,           // 見た目の薙ぎ幅(m)。振りかぶり→反対側へ抜ける
  tentSweepOut: 1.1,           // 薙ぎのあいだ伸びる長さ(m)

  /* 刺突（長押し）*/
  tentHoldTime: 0.17,          // これだけ押したら伸ばしはじめる(s)。パージ(0.22)より速い
  tentMaxRange: 10.0,          // 最大射程(m)
  tentExtendSpeed: 34,         // 伸びる速さ(m/s)。10mまで約0.3s
  tentRetractSpeed: 26,        // 戻る速さ(m/s)
  tentHitRadius: 0.95,         // 触手の軸から敵の体までこの距離なら刺さる(m)。
                               // 体は足元〜頭の縦カプセルとして見る
  tentStabDamage: 6,
  tentStabStun: 10,
  tentStabCost: 10,            // 刺した瞬間に減る腕HP
  tentStabHitstop: 0.16,       // 刺さった瞬間の停止(s)。通常ヒット(0.07)の倍以上
  tentStabShake: 0.5,
  tentStabYank: 4.0,           // 刺さった瞬間だけ手前へ食い込ませる速度(m/s)。
                               // 引き寄せ続けるのではなく、1回だけ「ぐっ」と来る
  tentStabYankDist: 0.35,      // 同・拘束半径をこのぶん詰める(m)
  tentFovPunch: 9,             // 刺さった瞬間の寄り(deg)
  tentFovTime: 0.38,           // 寄りが戻るまで(s)

  /* 拘束中の疑似物理（実時間で動かす。本物の物理は入れていない）
     刺した距離をそのまま拘束半径にする＝手元へ引き寄せない。
     刺さった位置で、ロープのように振り回す                                */
  tentHoldMinDist: 1.2,        // 拘束半径の下限(m)。至近で刺しても顔面に来ない
  tentPullSpring: 58,          // 目標位置へ引っ張るバネ定数
  tentPullDamp: 9.0,           // 減衰。小さいほど遅れて付いてくる＝振り回し感が出る
  tentSwingGain: 1.05,         // 視点の振り（目標位置の移動速度）を敵の速度に足す倍率
  tentSwingBoost: 18,          // この速さ(m/s)まで振ると上乗せが倍になる（大振りのご褒美）
  tentMaxSpeed: 34,            // 拘束中の敵の速度上限(m/s)。
                               // 遠くで刺すほど同じ視点の振りでも速度が出る（てこの原理）
  tentHoldMaxTime: 4.0,        // 拘束の上限(s)。腕が持たないので自動で外れる
  tentHoldDrain: 9,            // 拘束中に減る腕HP(毎秒)

  /* 振り回した敵をぶつける */
  tentSmashMin: 8.0,           // この速度以上でぶつけるとダメージになる(m/s)
  tentSmashRadius: 1.35,       // 敵同士がぶつかったとみなす距離(m)
  tentSmashDamage: 1.5,        // ぶつけられた側のダメージ ＝ 速度 × これ
  tentSmashDamageMax: 34,
  tentSmashSelf: 0.45,         // ぶつけた（刺さっている）側が受ける割合
  tentSmashKnock: 0.55,        // ぶつけられた敵が貰う速度の割合
  tentSmashLoss: 0.45,         // ぶつけた側が失う速度の割合
  tentSmashCd: 0.5,            // 同じ相手に連続で当たらない間隔(s)

  /* 解除時の投げ */
  tentThrowMin: 4.0,           // この速度未満で離すと、ただ外れる(m/s)
  tentThrowMul: 1.0,           // 離したときに残す速度の倍率
  tentThrowUp: 3.6,            // 投げに混ぜる上方向(m/s)。勢いに応じて 0.5〜1.5倍される。
                               // 放物線を描かせないと「転がった」ようにしか見えない
  tentThrowGravity: 18,        // 投げ中だけの重力。本来の重力(30)より軽くして滞空を伸ばす
  tentThrowDrag: 0.8,          // 横方向の減速(毎秒)。飛びすぎを抑える
  tentThrowDamage: 2.1,        // 着地ダメージ ＝ そのときの速度 × これ。
                               // 吹き飛びに上限を付けたぶん着地速度が落ちるので、
                               // 大振りの見返り（約35）が前と変わらないよう係数で戻してある
  tentThrowDamageMax: 36,
  tentThrowWallDamage: 20,     // 壁に叩きつけたときの上限ダメージ

  /* 拘束したまま地面へ叩きつける
     上に振ってから振り下ろすと、離さないまま投げの着地(SLAM)と同じ手応えが出る。
     「上に振る → 振り下ろす」という操作がそのまま技になる。
     落下速度だけを見るので、ただ降ろしただけでは鳴らない                  */
  tentGroundMin: 7.0,          // この落下速度以上で地面に当てたらダメージ(m/s)
  tentGroundDamage: 1.1,       // ダメージ ＝ 落下速度 × これ。
                               // 投げの着地(1.7)より低い。離さないまま何度も出せるので、
                               // 1回の重さは投げに譲って「繋がる」側に寄せてある
  tentGroundDamageMax: 26,
  tentGroundStun: 26,          // 1回ごとに入るスタン値。
                               // 拘束中はスタンで状態を奪えないので上限の手前で止める
  tentGroundBounce: 0.28,      // 叩きつけたあとに跳ね返る割合。横の勢いは殺さない

  /* フィニッシャー（薙ぎ払いの延長・自動発動）
     発動条件は拳の掴みと同じ（finisherOnStun / finisherOnKill）。
     3本の触手を頭に刺して引っ張り、首から頭を引き抜く。
     拳が「引き寄せて潰す」なら、こちらは「腕の長さのまま引き抜く」       */
  tentFinStab: 0.18,           // 触手が頭まで伸びて刺さるまで(s)
  tentFinPull: 0.46,           // 刺したまま引っ張っている時間(s)。首が伸びる
  tentFinRip: 0.30,            // 引き抜いたあとの硬直(s)
  tentFinSlowScale: 0.26,      // 引っ張っている間のワールド速度
  tentFinPullDist: 3.0,        // 引っ張っている間の敵（原点）との距離(m)。
                               // 拳(2.0)より遠い＝懐に入れずに仕留める。
                               // 死体が爆発半径(2.5m)の外に残るのが触手側の取り分
  tentFinPullSpeed: 6.0,       // その距離へ寄せる／押し戻す速さ(m/s・実時間)
  tentFinNeck: 0.62,           // 引っ張られて首が伸びる量(m)
  tentFinLean: 0.52,           // 引っ張られた敵の前のめり(rad)
  tentFinHeadSpeed: 7.5,       // 引き抜いた頭が自分の方へ飛ぶ速さの上限(m/s)。
                               // 実際の速さは「飛ぶ距離 ÷ tentFinHeadHang」なので、
                               // どの間合いで決めても目の前に落ちてくる
  tentFinHeadHang: 0.45,       // その頭が落ちはじめるまで(s)
  tentFinHitstop: 0.34,
  tentFinShake: 0.95,
  tentFinGibs: 9,              // 首から飛ぶ肉片の数
  tentFinGibSpeed: 4.2,

  /* --- 吹き飛びの上限（投げ・ぶつけ・叩きつけ共通）---
     速度を切り落とすのではなく、ソフトキャップから上を圧縮して上限へ漸近させる。
     弱い〜中くらいの投げは素のままなので、振った量が結果に出る気持ちよさは残り、
     大振りだけが「それ以上は伸びない」。画面外へ消えるのを止めるのが目的なので、
     水平（飛距離）と上方向（打ち上げ）を別々に抑えている                   */
  knockSoftSpeed: 15.0,        // 水平はここまで素通し(m/s)
  knockMaxSpeed: 24.0,         // 水平の上限。どれだけ振ってもこれは超えない(m/s)
  knockSoftUp: 5.0,            // 上方向のソフトキャップ(m/s)
  knockMaxUp: 9.0,             // 同・上限。これ以上打ち上げると画面の外へ出る
  knockMaxDist: 15.0,          // プレイヤーからこの距離を越えたら空中で減速しはじめる(m)
  knockFarDrag: 3.0,           // 越えている間に足す減速(毎秒)。霧の中まで転がるのを止める

  /* --- 倒した敵の死体の爆発 --- */
  corpseFuse: 3.0,             // 爆発までの秒数（ワールド時間。ライジング中は伸びる）
  corpseBlinkLead: 2.4,        // 残りこの秒数から体が点滅しはじめる（それまでは静かに横たわる）
  corpseBurstPieces: 16,
  corpseBurstSpeed: 6.5,
  corpseBurstRadius: 2.5,      // 爆発ダメージの半径(m)。フィニッシャーで引き寄せた死体は必ず範囲内
  corpseBurstDamagePlayer: 12, // 敵の一撃と同じ
  corpseBurstDamageEnemy: 30,
  corpseBurstStunEnemy: 20,

  /* --- プレイヤー --- */
  moveSpeed: 4,
  mouseSensitivity: 0.0022,
  playerMaxHp: 100,

  /* --- 近接攻撃 --- */
  punchStartup: 0.08,
  punchRecover: 0.28,
  punchRange: 2.4,
  punchAngle: 70,
  purgeHoldTime: 0.22,
  purgeRange: 12,
  purgeSpeed: 26,
  attackDamage: 20,
  attackStun: 40,
  purgeGibs: 6,                // パージした手が消えるときの肉片数
  purgedArmDamage: 8,
  purgedArmStun: 15,

  /* --- アクションキャンセル ---
     punchActive / kickActive は「発生してから振り抜くまで」＝
     アニメーションで拳・足が伸びきるまでの時間。
     この瞬間からあとの硬直だけが他のアクションでキャンセルできる。
     一人称の見た目もこの値でピークを作っているので、ここを動かすと
     アニメーションの振り抜きとキャンセル可能点が一緒に動く。          */
  punchActive: 0.10,           // パンチ：発生0.08 → 振り抜き0.18 → 終わり0.36
  kickActive: 0.14,            // キック：発生0.12 → 振り抜き0.26 → 終わり0.47
  inputBufferTime: 0.25,       // パンチの先行入力を覚えておく長さ(s)
                               // ※振り抜きまでの最長待ち(0.18s)より少しだけ長い。
                               //   これ以上伸ばすと、押していないパンチが
                               //   ドッジやフィニッシャーのあとに漏れて出る

  /* --- ガード（Ctrl長押し）--- */
  guardDamageMul: 0.5,         // ガード中に受けるダメージの倍率。これが残っている腕それぞれに入る
  guardRaiseTime: 0.10,        // 構えるまで(s)。押した瞬間からガードは効く（見た目だけの補間）
  guardMoveMul: 0.5,           // ガード中の移動速度の倍率

  /* --- キック / ドッジ --- */
  // リソースの数（青い丸）は体ごとに違う。乗っ取った体で resourceMin〜resourceMax の
  // ランダム（本番は死体ごとに設定する想定）。最初の体だけ resourceStart で固定
  resourceStart: 3,
  resourceMin: 2,
  resourceMax: 6,
  resourceRegenTime: 3.0,
  kickStartup: 0.12,
  kickRecover: 0.35,
  kickRange: 2.8,
  kickAngle: 75,
  kickStun: 10,                // 素キック。スタンの主な供給源はパンチ（腕コスト）とジャストにする
  kickInterruptStun: 15,
  kickJustStun: 25,
  dodgeDistance: 4.0,
  dodgeDuration: 0.26,
  dodgeRecover: 0.18,
  justDodgeSlowScale: 0.35,
  justDodgeSlowTime: 0.5,

  /* --- 敵 --- */
  enemyMaxHp: 100,
  enemyStunThreshold: 100,
  enemyStunDecay: 4.8,
  enemyStunDuration: 6.0,
  // スタンした敵に重なっている敵を押しのける。
  // 重なったままだと、ライジングの□が画面上で団子になって
  // 狙った腕を選べなくなる（□は遮蔽を見ないので、奥の腕も同じ場所に出る）
  stunShoveRadius: 2.2,        // この距離まで離す(m)。肩幅1.36mの倍近く取れば□は分かれる
  stunShoveMax: 1.8,           // 1回の押しのけで動かす上限(m)。完全に重なっていても飛びすぎない
  stunShoveEase: 0.10,         // 押しのけの時定数(s)。小さいほどキビキビ弾かれる
  enemyMoveSpeed: 1.9,
  enemyAttackRange: 2.2,
  enemyWindup: 0.75,
  enemyJustWindow: 0.17,
  enemyActive: 0.10,
  enemyRecovery: 0.5,
  enemyAttackCooldown: 1.6,
  enemyHitReactTime: 0.35,
  enemyDamageToPlayer: 12,
  enemyDodgeChance: 0.25,
  enemyDodgeForceHits: 3,
  enemyDodgeDistance: 4.0,
  enemyDodgeTime: 0.45,

  /* --- ボス：ダクトの男 ---
     通常の敵と同じAIをベースに、キックによるキャンセルとライジングでの
     腕奪取を足したもの。3部屋を逃げながら3ラウンド戦う。            */
  bossHpMul: 5,                  // 通常の敵の何倍のHPか。パンチ25発＝腕5本ぶん。
                                 // 3倍(15発)だと腕2本＋男の腕2本で足り、奪い合いが起きる前に終わる
                                 // （人間の手数を想定したボットで1ラウンド約8秒だった）
  bossStunThreshold: 125,        // スタンに必要な量（通常の敵は enemyStunThreshold=100）
  bossStunTakenMul: 0.6,         // 受けるスタン値の倍率。パンチ(40)が24になり、約6発でスタン。
                                 // 1.0 だと4発（1.5秒）で崩れて、男が一度も攻撃しないまま腕を取られる
  bossPoiseHits: 3,              // のけぞるのはこの回数に1回だけ。それ以外は殴られながらも動く
                                 // （毎回のけぞると殴り続けるだけで何もさせずに倒せてしまう）。
                                 // 攻撃の予備動作中はのけぞらない（止めるならキック）
  bossStunDuration: 5.0,         // 通常スタンの長さ(s)。腕を1〜2本斬れる猶予
  bossStunHitWake: 0.8,          // スタン中に殴られるたびに、このぶん早く目を覚ます(s)。
                                 // スタンは「腕を奪う時間」。殴り放題の時間にはしない
  bossKickChance: 0.38,          // プレイヤーがパンチを出したときキックで潰してくる確率
  bossKickCooldown: 2.6,         // 次にキックで潰してくるまでの最短(s)
  bossKickStartup: 0.30,         // 足を上げてから当たるまで。
                                 // パンチのキャンセル可能点(0.18s＋ヒットストップ)より
                                 // 十分あとに来るようにしてある＝見てからドッジで避けられる
  bossKickDamage: 8,
  bossKickStagger: 0.42,         // 潰されたあと何も出せない時間(s)
  bossRiseCooldown: 6.5,         // ライジング（腕狙い）の間隔(s)
  bossRiseWindup: 1.15,          // 腕を狙っている時間。この間にドッジ／キック／離脱する
  bossRiseRange: 3.6,            // この距離から出ると外れる
  bossRiseRecover: 0.75,
  bossRiseJustWindow: 0.26,      // 振り抜き直前のこの時間は印が白く光る＝ジャストドッジ／ジャストキックの窓
  bossStolenArmDamage: 4,        // 奪って付けている腕1本ごとに一撃が増える
  // --- 奪った腕の使い道（装着 or 捕食）---
  bossEatTime: 5.0,              // 1本食べ終わるまで(s・ワールド時間)。ライジング中はスローで伸びる
  bossEatHeal: 0.12,             // 1本食べ切ったときの回復（最大HP比）。食べた割合ぶんだけ回復
  bossEatHealCapRound: 0.24,     // 1ラウンドで捕食によって回復できる上限（最大HP比）
  bossEatCooldown: 12.0,         // 次に「食べる」を選べるまで(s)
  bossEatPreferHp: 0.70,         // HPがこの割合を下回ったら、装着より捕食を選びやすくなる
  bossEatLoss: 0.20,             // 食べ切る直前に取り返したときに減る耐久（腕の最大HP比）。進み具合に比例
  bossEatHitLineCd: 3.0,         // 「食事中だぞ！」を言い直すまでの最短(s)
  // --- 奪った腕の種類による攻撃の違い ---
  bossGunRange: 13.0,            // 銃腕を付けていると、この距離まで撃ってくる
  bossGunMinRange: 3.2,          // これより近いと撃たずに殴りに来る
  bossGunWindup: 0.75,           // 構えてから撃つまで(s)。最後の bossRiseJustWindow 秒は白く光る
  bossGunRecover: 0.45,
  bossGunCooldown: 3.4,
  bossBulletSpeed: 15.0,         // プレイヤーの弾(60)よりずっと遅い＝見てから避けられる
  bossBulletDamage: 9,
  bossBulletRadius: 0.42,
  bossTentReach: 1.3,            // 触手腕を付けていると、通常攻撃の間合いがこれだけ伸びる(m)
  bossTentPull: 0.9,             // 触手腕の攻撃が当たると、これだけ手前へ引き寄せられる(m)
  // --- HP0 → フィニッシャースタン → 決着 ---
  bossFinDash: 0.20,             // 蹴りのフィニッシャー：男の前まで踏み込む(s)
  bossFinImpact: 0.32,           // 踏み込み開始から蹴りが当たるまで(s)
  bossFinTotal: 0.80,            // フィニッシャー全体（この間は無敵・キャンセル不可）(s)
  bossKickedSpeed: 11.0,         // 蹴り飛ばされた体の初速(m/s)
  bossKickedTime: 0.65,          // 体が飛んで止まるまで(s)。途中で頭が抜けてダクトへ逃げる
  bossHeadPopAt: 0.16,           // 蹴られてから頭が体から抜けるまで(s)
  bossHideTime: 10.0,            // かくれんぼの制限時間(s)
  bossPreemptiveDamage: 0.40,    // 先制攻撃で削れる割合（最大HP比）
  bossJumpscareDelay: 1.35,      // カウント0からジャンプスケアまでの「間」(s)
  bossJumpscareTurn: 0.20,       // カメラが後ろを向くまで(s)
  bossJumpscareHold: 1.05,       // 顔アップの長さ(s)
  bossFleeRise: 0.55,            // R1/R2：HP0 で首が伸びて頭が抜けるまで(s)
  bossFleeTravel: 1.6,           // 頭がダクトへ飛び込むまで(s)
  bossRoundCorpses: 14,          // 第1ラウンドの部屋に置く死体
  bossHideCorpses: 22,           // かくれんぼ部屋に置く死体
  bossBurstKeep: 3,              // ラウンド開始時に残す死体（腕と体の補給を絞る）
  bossBurstInterval: 0.055,      // 死体が連鎖爆散する間隔(s)

  /* --- 体スキル（Zで発動・体ごとに1回）--- */
  asuraGrowTime: 0.55,         // 追加の腕が生えきるまで(s)
  asuraGrowStagger: 0.10,      // 腕ごとに生えはじめをずらす(s)。4本が順ににょきにょき出る
  asuraFollowDelay: 0.07,      // 本体の腕が攻撃してから追加の腕が続くまでの間隔(s)。
                               // 3時(9時)がこの値、2時(10時)がこの倍で出る
  asuraAimDist: 2.2,           // 追加の腕の手先が向く点（カメラの前方この距離の画面中央）(m)。
                               // 近いほど内向きに寝て、画面の真ん中を塞ぐ
  asuraArmScale: 0.8,          // 追加の腕の太さと長さ（本体の腕に対する倍率）。視界を塞ぎすぎないように
  asuraDamageMul: 1.0,         // 追加の腕の攻撃のダメージ／スタン倍率（本体の腕の何倍か）
  asuraHitstop: 0.035,         // 追加の腕のヒットストップ。本体(0.07)の半分＝連打のテンポを殺さない
  healFxTime: 1.3,             // 回復エフェクトの長さ(s)

  /* --- 手首アイテム（パージした手首に付ける。WRIST_ITEMS 参照）--- */
  wristPickupRespawn: 6.0,     // 取ったアイテムが台座に戻るまで(s・ワールド時間)。null で戻らない
  wristPickupReach: 0.6,       // パンチの射程(punchRange)にこれだけ足した距離まで台座のアイテムに届く(m)
  wristPickupAngle: 45,        // 正面からこの角度(deg)以内なら当たる

  /* --- スキャナ（手首アイテム）---
     クリック1回で前方へ波紋を出す。ダメージは0。長押しの特殊攻撃はない           */
  scanStartup: 0.10,           // 構えてから波紋が出るまで(s)
  scanActive: 0.12,            // 突き出し（ここからキャンセルできる）
  scanRecover: 0.30,           // 戻り
  scanCooldown: 0.90,          // 次のスキャンまで(s)。連打しても波紋は重ならない
  scanRange: 13.0,             // 波紋が届く距離(m)
  scanAngle: 38,               // 波紋の広がり（正面から左右へ, deg）
  scanSpeed: 24.0,             // 波紋が広がる速さ(m/s)
  scanBodyPad: 0.5,            // 体の太さぶんの余裕(m)
  scanHitCost: 20,             // 波紋が敵に触れたときに減る腕HP（1回のスキャンにつき1回だけ）

  /* --- 弱点（スキャンで付く赤い印）--- */
  weakHitRadius: 0.36,         // 攻撃の通り道が印からこの距離以内なら弱点に当たった(m)
  weakHitRadiusPerM: 0.012,    // 離れるほど少し甘くする（1mごとに足す量）。銃で遠くの印を狙えるように
  weakSweepHeight: 0.50,       // 触手の薙ぎ払いの刃の高さと印の高さの許容差(m)
  weakStunMul: 2.0,            // 強敵・ボスの弱点に当てたときのスタン値の倍率（雑魚は一撃で死ぬ）
  weakMarkerSize: 0.36,        // 印の大きさ(m)

  /* --- 強敵（ギミック検証室）--- */
  strongHp: 260,
  strongStunThreshold: 220,

  /* --- 爆弾腕 ---
     腕が胴体から離れると安全ピンが抜け、bombFuse 秒で爆発する。
     bombFuse は斬った腕が体につくまで(armGraftTime 0.42s)より必ず長くする
     （付く前に爆発すると「奪った腕が爆発する」が見えない）                     */
  bombFuse: 1.6,               // ピンが抜けてから爆発まで(s・ワールド時間。ライジング中は伸びる)
  bombRadius: 3.4,             // 爆発の半径(m・水平距離)
  bombDamagePlayer: 30,
  bombDamageEnemy: 45,
  bombStunEnemy: 60,
  bombChainSnapTime: 0.28,     // チェーンが張ってからピンが抜けるまで(s・実時間)。秒読みはピンが抜けてから
  bombChainLinks: 16,          // チェーンの輪の数
  bombChainSlack: 1.0,         // この長さより近いとチェーンがたるむ(m)

  /* --- 演出 --- */
  hitstopNormal: 0.07,
  hitstopTrade: 0.13,
  hitstopInterrupt: 0.17,
  hitstopJustKick: 0.37,
  shakeJustKick: 0.5,
  shakeInterrupt: 0.22,
  shakeNormal: 0.08,
};
```

## ステージ（stage.js の STAGE_CFG）

```js
const STAGE_CFG = {
  fadeTime: 0.45,          // 暗転・明転にかける時間(s)
  fadeHold: 0.25,          // 真っ暗のまま待つ時間(s)
  deathWait: 1.6,          // 死んでから暗転し始めるまで(s)
  interactAngle: 0.62,     // 照準からこれ（rad）より外れた物には反応しない（近くの物は緩める）
  // バルブ：F で蹴飛ばして回す（人間モードならどの腕でも開けられる）
  valveKick: {
    approach: 0.25,        // 正面へ踏み込んで向きを合わせる時間(s)
    impact: 0.42,          // 蹴りが当たるまで(s)
    total: 1.75,           // 開くまで(s)（蹴った勢いで回り、減速して止まると開く）
    spin: 17,              // 蹴った直後の回転の速さ(rad/s)
    decay: 2.2,            // 回転が弱まる速さ(/s)
  },
  corridorWall: 2.6,       // 通路の垂直な壁の高さ(m)。その上がかまぼこ天井
  doorSpeed: 1.6,          // 扉が開く速さ(1/s)
  supplyDelay: 4.0,        // 通常腕が足りない状態がこれだけ続いたら支給口に補充する(s)
  lightPool: 8,            // 実際に光る点光源の数。照明器具は多いので、近い順にこの数だけ灯す
  lightRange: 15,
  playerR: 0.35,           // 壁との当たりの半径（人間）
  headR: 0.26,             // 同（頭）
  armRespawnDelay: 2.5,    // 指定の腕がなくなってから補充されるまで(s)
};
```

## 成長システム（upgrades.js の UPG_CFG）

```js
const UPG_CFG = {
  xpAnimTime: 0.65,        // 購入で XP の表示が減っていく時間(s)
  chipLimit: 2,            // チップの装着上限（最初）。耐性剤を拾うとセーブの chipLimitBonus が増える
  tolerance: { step: 1, maxBonus: 8, radius: 0.75 },   // 耐性剤：1個で増える上限・増える上限の最大（暫定）・触れたと見なす距離(m)
  deathXpLoss: 0.20,       // 死んだときに失う XP の割合（暫定。購入品は失わない）
  shopUnlockAll: true,     // モック：入荷条件（UPG_ITEMS[].unlock）を無視して全商品を並べる
  xpHud: { countTime: 0.6, hold: 1.4, fade: 0.4 },     // 右上の所持 XP：カウントアップ・表示しておく時間・消える時間(s)
  xpOrb: {
    value: 10,             // 置いてある塊1個の XP（データで xp: 10 / 50 / 100 を書く）
    tiers: { 10: { scale: 0.75, color: 0x7ae0ff, emissive: 0x1a6a88 }, 50: { scale: 1.0, color: 0x9a8cff, emissive: 0x3a2a90 }, 100: { scale: 1.3, color: 0xffd060, emissive: 0x8a5a10 } },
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
  // 敵を倒したときに首の断面から吹き出す塊。1粒 perOrb XP を count[種類] = [最小, 最大] 粒（その範囲でランダム）
  xpDrop: {
    perOrb: 10,            // 1粒の XP
    count: { normal: [3, 5], strong: [6, 8], boss: [25, 30] },   // 粒数。強敵・ボスは未確定（暫定）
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
    cooldown: 60,         // 照射が終わってから次まで(s)
  },
  vulcan: {
    interval: 0.075,      // 発射間隔(s)。左右交互
    range: 20,            // 射程(m)
    stun: 5,              // 1発で敵のスタン値に入る量（HP は減らない）
    spread: 0.014,        // ばらつき(rad)
    heatMax: 2.5,         // 続けて撃てる時間(s)。超えるとオーバーヒートしてクールタイム
    heatCool: 1.2,        // 撃っていないときに熱が下がる速さ(/s。1 = 1秒分)
    overheat: 4.0,        // オーバーヒートのクールタイム(s)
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
    // 肉体の残り HP の割合がこれ以下で攻撃力の倍率（低い方から見る）
    adrenaline: { tiers: [{ hp: 0.10, attack: 1.30 }, { hp: 0.30, attack: 1.20 }, { hp: 0.50, attack: 1.10 }] },
    neural: { time: 5, move: 1.30 },
    coagulant: { bleed: 0.70 },
    limiter: { move: 1.50, damageTaken: 2.0 },      // 削除中（UPG_RETIRED_ITEMS）
  },
  ironLegsBleed: 0.50,                              // 削除中（UPG_RETIRED_ITEMS）
};
```

## アイテム定義（upgrades.js の UPG_ITEMS）

```js
const UPG_ITEMS = [
  { id: 'dopamine', name: 'ドーパミンブースト', category: 'chip', price: 300, slot: 'chip', attach: 'free', unlock: null,
    icon: { shape: 'tube', color: '#ffb040' }, model: 'tube',
    desc: '敵に攻撃を当て続けるほど体が昂ぶる。',
    effectText: '攻撃を成功させ続けると、攻撃力と移動速度が上昇する（10ヒット +10%・20ヒット +20%・30ヒット +30%）。敵からダメージを受けるとリセット',
    effects: [{ stat: 'attack', perStage: 'dopamine:attack', when: 'dopamine' }, { stat: 'move', perStage: 'dopamine:move', when: 'dopamine' }],
    attachAnim: { time: 0.28 }, removeAnim: { threshold: 1 } },
  { id: 'adrenaline', name: 'アドレナリンブースト', category: 'chip', price: 300, slot: 'chip', attach: 'free', unlock: null,
    icon: { shape: 'dial', color: '#e04a3a' }, model: 'dial',
    desc: '体が死にかけるほど力が湧く。',
    effectText: '体の損傷に伴い攻撃力が上昇する（肉体の残りHP 50%以下 +10%・30%以下 +20%・10%以下 +30%）',
    effects: [{ stat: 'attack', tiers: 'adrenaline', when: 'humanBody' }],
    attachAnim: { time: 0.28 }, removeAnim: { threshold: 1 } },
  { id: 'neural', name: '神経伝達チップ', category: 'chip', price: 400, slot: 'chip', attach: 'free', pierce: true, unlock: null,
    icon: { shape: 'terminal', color: '#5ab0ff' }, model: 'terminal',
    desc: '新しい体へ神経をつなぐ瞬間に反応を加速させる端子。',
    effectText: '体を乗り換えた後、5秒間 移動速度が30%上昇する',
    effects: [{ stat: 'move', mul: 1.30, when: 'neural' }],
    attachAnim: { time: 0.32 }, removeAnim: { threshold: 1.15 } },
  { id: 'coagulant', name: '血液凝固チップ', category: 'chip', price: 500, slot: 'chip', attach: 'free', unlock: null,
    icon: { shape: 'lamp', color: '#5ad87a' }, model: 'lamp',
    desc: '頭部の切断面の血を固まりやすくする。',
    effectText: '頭モードの出血量が30%低下する（装備中は常時有効）',
    effects: [{ stat: 'bleed', mul: 0.70, when: 'always' }],
    attachAnim: { time: 0.28 }, removeAnim: { threshold: 1 } },

  { id: 'vulcan', name: 'バルカン砲', category: 'part', price: 800, slot: 'headAction', attach: 'fixed', action: 'vulcan', unlock: null,
    icon: { shape: 'vulcan', color: '#c8ccd0' }, model: 'vulcan',
    anchor: { pos: [0, 0.06, -0.02], rot: [0, 0, 0] }, approach: [0, 0.22, 0],
    sockets: [[-0.245, 0, 0], [0.245, 0, 0]],
    keepout: [[-0.255, 0.06, -0.04, 0.14], [0.255, 0.06, -0.04, 0.14]],
    desc: 'こめかみの左右に付く小型の連射砲。',
    effectText: 'Eキーで連射。当たると敵のスタン値が増えてスタンしやすくなる。撃ち続けるとクールタイムが発生する',
    effects: [], attachAnim: { time: 0.32 }, removeAnim: { threshold: 1.3 } },
  { id: 'megabeam', name: 'メガビーム', category: 'part', price: 1200, slot: 'headAction', attach: 'fixed', action: 'beam', unlock: null,
    icon: { shape: 'beam', color: '#ff4a2a' }, model: 'beam',
    anchor: { pos: [0, 0.04, -0.2], rot: [0, 0, 0] }, approach: [0, 0, -0.2],
    sockets: [[-0.08, 0, -0.03], [0.08, 0, -0.03]],
    keepout: [[-0.08, 0.04, -0.22, 0.075], [0.08, 0.04, -0.22, 0.075]],
    desc: '両目に付ける照射レンズ。',
    effectText: 'Eキーで目からビームを放ち、敵にダメージを与える。使用後のクールタイム60秒。バルカン砲とは同時に装備できない',
    effects: [], attachAnim: { time: 0.32 }, removeAnim: { threshold: 1.3 } },
  { id: 'jetpack', name: 'ジェットパック', category: 'part', price: 1600, slot: 'jump', attach: 'fixed', action: 'jetpack', unlock: null,
    icon: { shape: 'jetpack', color: '#9aa0a8' }, model: 'jetpack',
    anchor: { pos: [0, -0.04, 0.22], rot: [0, 0, 0] }, approach: [0, 0, 0.24],
    sockets: [[-0.1, 0, 0.02], [0.1, 0, 0.02]],
    keepout: [[0, -0.05, 0.25, 0.17]],
    desc: '後頭部に背負う小型の推進器。',
    effectText: '頭モードでジャンプを長押しすると、短時間飛翔できる',
    effects: [], attachAnim: { time: 0.34 }, removeAnim: { threshold: 1.3 } },
];
```

## 削除中のアイテム（upgrades.js の UPG_RETIRED_ITEMS）

```js
const UPG_RETIRED_ITEMS = [
  { id: 'limiter', name: 'リミッター解除チップ', category: 'chip', price: 500, slot: 'chip', attach: 'free',
    icon: { shape: 'toggle', color: '#ff5ad0' }, model: 'toggle',
    effectText: '移動速度 +50%。敵から受けるダメージ 2倍',
    effects: [{ stat: 'move', mul: 1.50, when: 'always' }, { stat: 'damageTaken', mul: 2.0, when: 'always' }],
    attachAnim: { time: 0.28 }, removeAnim: { threshold: 1 } },
  { id: 'ironlegs', name: '鉄の足', category: 'part', price: 600, slot: 'headAttack', attach: 'fixed', action: 'ironLegs',
    icon: { shape: 'legs', color: '#8a8f96' }, model: 'legs',
    anchor: { pos: [0, -0.2, 0], rot: [0, 0, 0] }, approach: [0, -0.22, 0],
    sockets: [[0, 0, 0]], keepout: [[0, -0.24, 0, 0.15]],
    effectText: '頭モードで左クリック：前を蹴る弱い近接攻撃。出血ダメージ -50%',
    effects: [{ stat: 'bleed', mul: 0.50, when: 'always' }], attachAnim: { time: 0.34 }, removeAnim: { threshold: 1.3 } },
];
```

## アップグレード機械（bench.js の BENCH_CFG）

```js
const BENCH_CFG = {
  fov: 55,                 // 機械を使っているあいだの画角
  pullThreshold: 90,       // 引き抜くのに必要なマウスの移動量(px)。アイテムの removeAnim.threshold を掛ける（軽め）
  pullMaxOffset: 0.045,    // 引き抜く前に頭から浮く最大の距離(m)（抵抗で頭打ちになる）
  pullShakeFrom: 0.7,      // しきい値のこの割合から小刻みに震える
  snapPx: 150,             // パーツの取り付け位置に吸い付く画面上の距離(px)（広め）
  swapPx: 34,              // 付いているチップに重ねたと見なす画面上の距離(px)
  rotSpeed: 2.2,           // A/D の回転(rad/s)
  tiltSpeed: 1.6, tiltMax: 1.25,   // W/S で頭を前後に回す（上限 rad）
  showFlavor: true,        // 購入画面の詳細に、余白があれば説明文（フレーバーテキスト）も出す
  anim: { insert: 0.28, attach: 0.32, back: 0.22, toList: 0.3, pop: 0.12, fallMax: 1.6 },
  fallGravity: 3.2,        // 抜いた物をその場で離したときの落ち方(m/s^2)。画面の外まで落ちたら所持品に戻る
  flashTime: 1.1,          // 「購入完了」の表示(s)
  noteTime: 1.8,
};
```

## ボス戦アリーナの寸法（main.js の ARENA）

```js
const ARENA = {
  z0: -49, z1: -31,            // 3部屋共通の奥行き
  wallH: 4.2, wallT: 0.6,
  ductH: 2.0,
  rooms: [
    { name: 'DUCT ROOM A', x0: -30, x1: -12 },
    { name: 'DUCT ROOM B', x0: -9, x1: 9 },
    { name: 'DUCT ROOM C', x0: 12, x1: 30 },
  ],
  // 頭モードだけが通れる横穴。部屋 a と b をつなぐ
  ducts: [
    { a: 0, b: 1, x0: -12, x1: -9, z: -35.5, half: 0.85 },
    { a: 1, b: 2, x0: 9, x1: 12, z: -44.5, half: 0.85 },
  ],
  gate: { x0: -22.6, x1: -19.4 },   // 部屋Aの南側にある唯一の入口
};
```

## デモステージ（main.js の DEMO）

```js
const DEMO = {
  cx: 60,            // 廊下の中心x（ハブとは霧で完全に切れている）
  half: 4.6,         // 廊下の半幅(m)。ドッジ1回ぶんしか横に逃げ場がない
  zStart: 12,        // 入口のz。ここから -Z へ進む
  segLen: 17,        // 1ウェーブぶんの部屋の長さ(m)
  active: false,
  phase: 'IDLE',     // IDLE / OPEN（次の部屋へ歩く）/ FIGHT / CLEAR
  next: 0,           // 次に湧かせるウェーブindex
  wave: -1,          // 今戦っているウェーブindex
  pending: [],       // 時間差で湧く敵 { t, x, z, left, right }
  live: [],          // このウェーブで湧かせた敵
  spawned: [],       // この潜入で湧かせた敵ぜんぶ（掃除用）
  lockZ: null,       // 門で止まるz（null なら開放）
  gates: [],
};
```

## ギミック検証室（main.js の LAB）

```js
const LAB = {
  cx: -64, cz: 0, hw: 11, hd: 16,
  active: false, built: false,
  enemies: [],
};
```

## 腕の棚（main.js の RACK）

```js
const RACK = {
  x: 0, z: 1.2,            // 棚の中心。プレイヤーは (0, 6) に -Z を向いて出るので正面に見える
  slotGap: 1.30,           // 腕と腕の間隔(m)
  boardY: 1.15,            // 腕を載せる棚板の高さ(m)
  range: 9.0,              // □が出る距離(m)。risingInteractRange(7.0)より少し広くとってある
  signX: 3.6,              // 看板は棚の右どなり
  signRange: 3.8,          // 看板に[F]が出る距離(m)
  slots: [],               // { kind, group, world, el, pulse }
  signWorld: new THREE.Vector3(),
};
```
