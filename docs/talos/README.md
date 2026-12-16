# Talos 引き継ぎ資料（BK モック → 高品質版の再実装テスト）

ブラウザで検証してきたモック（https://hanio-stack.github.io/BKMoc/ ・このリポジトリの `main`）の**遊び・数値・手触りをそのまま**、
バイブコーディング用エンジン Talos に作り直させ、**見た目・演出・音・手触りをどこまで上げられるか**を確かめるための資料。

## 中身

| ファイル | 内容 | Talos への渡し方 |
|---|---|---|
| `01_GAME_SPEC.md` | ゲームの全要素の仕様（操作・状態・戦闘・腕・ライジング・頭モード・乗っ取り・敵・ボス・ステージ・成長システム・HUD・カメラと時間・音） | 毎フェーズ、該当する節を渡す（最初は全体を読ませる） |
| `02_QUALITY_TARGETS.md` | 品質目標（アートディレクション・モデル・アニメーション・VFX・音・UI・**手触り**）と、やってはいけないこと | 毎フェーズ一緒に渡す |
| `03_BUILD_PLAN.md` | フェーズごとの指示文（そのまま貼れる）・受け入れ基準・検証シナリオ・**評価表** | フェーズの指示として順に使う |
| `90_APPENDIX_TUNING.md` | 調整値・アイテム定義・部屋の寸法の全量（ソースから自動抽出。コメントつき） | 数値の正として渡す |
| `img/` | 現行モックの画面（参考。見た目はこれを超えること） | 構図・読みやすさの参考として渡す |

あわせて渡すとよいリポジトリのファイル：
- `stages/*.js`（セーフルーム・1-1・1-2 の部屋・敵・ギミックの配置データ。座標はメートル）
- `maps/README.md` と `docs/levellab/`（外部マップ作成ツール LevelLab の取り込み形式。後回しでよい）
- `main.js` 冒頭のコメント（仕様の原文）

## Talos Engine について（https://talosengine.ai/ ・2026-12-16 時点の公開情報）

- Windows 10/11（64bit）で動くエディタ＋エンジン。**エンジン自身が MCP サーバーを持ち**、Claude Code・Codex・Cursor・Gemini CLI などがその MCP ツールで
  シーン・スクリプト（TypeScript）・画面を作り、**内蔵のプレイテスター（critic.play）で目標まで遊び**、壊れた所だけ直す。各変更は差分で確認・取り消しできる。
- **招待制のベータ**（無料。https://talosengine.ai/access/ から申し込み。招待されたら GitHub かメールのコードでサインイン）。
- 書き出しは Windows / Linux（Web は WebGPU 向けのプレビュー）。
- MCP サーバーは**自分の PC のエディタの中**で動く。クラウドの Claude Code セッションからは使えないので、Windows PC で Claude Code（または Cursor など）を開いて使う。

### Talos で始める手順
1. 招待を受けたら、Windows PC の Claude Code に https://talosengine.ai/start/ の「Paste this into your AI」の文面をそのまま貼る（ダウンロード・ハッシュ確認・インストール・サインイン・サンプルプロジェクトの作成・`--connect-ai` で AI の接続まで進む）。
2. サンプルの代わりに新しいプロジェクトを作らせ、このフォルダ（`docs/talos/` 一式）と `stages/*.js` をプロジェクトに置く。
3. Claude Code をそのプロジェクトのフォルダで起動し直し、`/mcp` で Talos Engine のサーバーがつながっていることを確かめる。
4. 下の「使い方」に沿って、フェーズごとに指示する。各フェーズで次を付け加えると Talos の強みを使える：
   > 「各ミッション・検証シナリオ（03_BUILD_PLAN.md）をシーンの目標として登録し、critic.play で目標まで遊んで、動かない操作・詰み・スクリプトのエラーが無いことを確かめてから報告して。手触りの数値は CONFIG にまとめ、エディタから変えられるようにして。」

## 使い方

1. Talos に README → 01 → 02 → 付録 の順で読ませ、「数値とルールは変えない。見た目・音・演出・手触りは最大限上げる」と伝える。
2. `03_BUILD_PLAN.md` のフェーズ 0 から順に指示文を貼る。各フェーズの終わりに受け入れ基準を確認し、動画を撮らせる。
3. 手触りは人が遊んで確かめる（`02_QUALITY_TARGETS.md` §7.2）。違和感はデバッグ画面で数値を変えて比べる。
4. 最後に評価表（`03_BUILD_PLAN.md`）で点を付け、モックと同じシナリオで並べて比べる。

## 現行モックの画面（参考）

| | |
|---|---|
| ![](img/01_hub_start.png) ハブ（人間モード・腕の棚） | ![](img/02_punch.png) パンチ |
| ![](img/03_rising_targets.png) ライジング（首越しカメラ・□ターゲット） | ![](img/04_rising_slash.png) 蜘蛛脚で斬る |
| ![](img/05_head_mode.png) 頭モード | ![](img/06_head_bleed_trail.png) 頭モードの移動 |
| ![](img/07_gun_arm.png) 銃腕 | ![](img/08_tentacle_stab.png) 触手腕 |
| ![](img/09_asura.png) 体スキル：阿修羅 | ![](img/10_boss_room.png) ボス戦の部屋 |
| ![](img/11_demo_corridor.png) デモステージ | ![](img/12_lab.png) ギミック検証室 |
| ![](img/13_safe_room.png) セーフルームと経験値の塊 | ![](img/14_reception.png) 受付（ステージ選択） |
| ![](img/15_bench_home.png) アップグレード機械 HOME | ![](img/16_bench_chip_shop.png) チップ購入 |
| ![](img/17_bench_modify.png) 身体改造 | ![](img/18_stage11_entry.png) 1-1 入口 |
| ![](img/19_stage11_gate_hall.png) 1-1 第一閘門 | ![](img/20_valve.png) バルブ（蹴って開ける） |
| ![](img/21_conveyor_room.png) 1-1 搬送ライン室 | ![](img/22_assemble_room.png) 1-1 検体再構成室 |
| ![](img/23_stage12_main_hall.png) 1-2 主搬送棟 | ![](img/24_stage12_arena.png) 1-2 大型試験場 |

## 注意

- 資料は 2026-12-16 時点の `main`（PR #26 まで）の内容。モックが更新されたら付録は作り直す（`docs/talos` を作ったときと同じ抽出で再生成できる）。
- 仕様の原文は `main.js` 冒頭のコメント。資料と食い違ったら原文と付録が正。
- 未確定・実験中のもの（腕の回収方式・強敵とボスの XP・死亡時の喪失率・耐性剤の数値など）は `01_GAME_SPEC.md` §19。切り替え式で作らせる。
