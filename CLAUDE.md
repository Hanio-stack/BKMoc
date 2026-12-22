# BKMoc 作業ルール

作業開始時に [GAME.md](GAME.md) と [MOCK_SPEC.md](MOCK_SPEC.md) も必ず読む。ゲーム体験の判断基準・比較検証・引き渡しの試験運用を補足するガイドであり、本書の既存作業フローとマージ規則は引き続き適用する。

BK Combat Flow Mock（three.js r128 を使った静的ページ）。`main` が GitHub Pages で公開される:
https://hanio-stack.github.io/BKMoc/

- 構成: `index.html` / `main.js`（戦闘・モードのロジック。調整値は `CONFIG` に集約）/ `style.css`。ビルドなし。
  ステージ（セーフルーム／DEMO STAGE 1-1・1-2）は `stage.js`（仕組み）と `stages/*.js`（配置データ）。
  main.js からはステージ中だけ stage.js の入口（`stageKeyHook` / `stageConfine` / `updateStage` など）を呼ぶ。
  成長システム（XP・経験値の塊・アイテム定義・装着状態・性能の倍率・頭部アクション／ジャンプ拡張／頭の攻撃・プレイヤーの保存（localStorage `bk.player`））は `upgrades.js`。
  数値は `UPG_CFG`、アイテムは `UPG_ITEMS`（データで定義。チップ4・改造パーツ3。削除中の物は `UPG_RETIRED_ITEMS`）、スロットは `UPG_SLOTS`。
  セーフルームのアップグレード機械（購入の画面・身体改造のドラッグ＆ドロップ・専用カメラ）は `bench.js`（調整値は `BENCH_CFG`）。
  デバッグはコンソールの `BKUpg.grant(n)` / `BKUpg.dump()` / `BKUpg.reset()` / `BKUpg.equip(id)`。
  LevelLab（マップ制作ツール）の書き出し JSON の取り込みは `levellab.js`（全マップ共通。マップ専用のコードは書かない）。
  公開ステージは `maps/manifest.js` の一覧と `maps/levellab/*.js`（`node tools/levellab-publish.js` で作る）。手順と形式は `maps/README.md`。
- 設計資料 `BK_action-spec.md` / `BK_combat-mock_spec.md` は非公開（`.gitignore`）でリポジトリにない。
  人間向けの現行モック仕様は [MOCK_SPEC.md](MOCK_SPEC.md)。実装（`main.js` / `CONFIG`、各モジュール）と照合して読む。古いコメント・マニュアルと現行実装に差がある場合は記録し、オーナーの最新の明示指示・承認済み仕様を優先する。

## 作業フロー（必ずこの順で）

1. **依頼を受ける** — オーナーが実装内容を伝える。
2. **ブランチを切る** — 最新の `main` から作業ごとにブランチを作る（例: `feature/arm-rack-fix`）。
   `main` へ直接コミット・Push しない。
3. **実装してテストする** — 完了後は挙動と見た目のテストを多めに行う（下記「テスト」）。
   完璧だと思えるまで直してから共有する。
4. **共有する** — ブランチを Push し、プルリクエストを作る（**マージはしない**）。
   オーナーへは「変更点」「テスト結果」「ローカル確認手順」を送る。
5. **オーナーが確認** — 問題なければオーナーがマージを依頼する。
6. **マージする** — 依頼を受けてからプルリクエストをマージする（履歴が残るよう merge commit で）。
   マージ後は GitHub Pages に約1分で反映される。

マージ依頼がない限り、どのプルリクエストもマージしない。

## 現行モック仕様書の更新（必須）

- ゲームの操作・挙動・調整値・UI・演出・成長・敵／ボス・ステージ・ギミックなど、仕様が変わる作業では、変更とテストの結果をもとに [MOCK_SPEC.md](MOCK_SPEC.md) の該当箇所を同じ作業ブランチ／PRで更新する。新機能、削除、旧仕様化も反映する。
- 更新日・対象のゲーム実装基準（BUILDまたは実装コミット）・変更履歴を更新し、PRに仕様書の変更箇所を記載する。仕様が変わらない内部修正では「仕様変更なし」とPRに記載する。
- 仕様書の記載は実装と照合し、テスト未実施を合格にしない。正式採用前の案、比較用の旧版、モック専用デバッグ、暫定値を現行仕様と混同しない。公開されていない資料を転載しない。
- マージ前に仕様書との整合性を確認する。仕様書のための更新も既存のブランチ・承認後マージルールに従う（mainへの直接コミットは禁止）。

## テスト

作業環境の Chromium（Playwright）で実際にページを動かして確認する。

- コンソールエラーが出ないこと
- 起動・クリック開始・各モード（人間 / ライジング / 頭 / 乗っ取り / デモ / ボス / セーフルーム・ステージ）のうち、
  変更に関係するものはキー入力で再現して動作を確認する
- 変更前後のスクリーンショットを撮って見た目を比較する
- 変更していない機能が壊れていないか（回帰）も確認する

注意: 作業環境からは cdnjs に接続できない。テスト時は npm の `three@0.128.0`
（`build/three.min.js`）を取得し、Playwright の route で cdnjs の URL へ差し替えて読み込む。
マウスロック中の視点操作の感触や手触りはテストできないので、オーナー確認に委ねる旨を共有時に書く。

## ローカル確認手順（共有時のテンプレート）

オーナーは Windows（PowerShell）。共有時はブランチ名を埋めてこの形で送る:

```powershell
cd <BKMocのフォルダ>
git fetch
git switch <ブランチ名>
git pull
start index.html        # ブラウザで開いて確認
```

確認が終わったら `git switch main` で戻る。マージ後は `main` で `git pull` して最新にする。

## その他

- コミットメッセージは日本語で、何を変えたか分かるように書く。
- `main.js` / `stage.js` / `upgrades.js` / `bench.js` / `levellab.js` / `stages/*.js` / `maps/*` / `style.css` を変えたら、`index.html` の `?v=`（日付＋連番）と
  `window.BK_ASSET_V` を必ず上げる。
  GitHub Pages はファイルを約10分キャッシュさせるので、上げ忘れると古い `main.js` と
  新しい `index.html` が混ざって画面が真っ黒になる（2026-10-10 に実際に発生）。
- オーナーの自宅PCの `deploy.ps1` は pull せずに `add -A → commit → push` するので、
  自宅で編集する前に `git pull` が必要（共有時に必要なら一言添える）。
