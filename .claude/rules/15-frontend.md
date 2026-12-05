# 15-frontend.md — TypeScript / React / エンジンのルール

選定の経緯は `docs/adr/ADR-0001-tech-stack.md`。グローバルの `15-vue.md` はこのプロジェクトには適用しない。

## エンジン（`src/engine/`）— 最重要

- **純粋な TypeScript**。React・DOM・`window`・`localStorage`・`fetch`・`Date.now()`・`Math.random()` を使わない。
- 形は `applyAction(state, action) → 新しい state ＋ 発生したイベント`。引数の state を書き換えない（イミュータブル）。
- 乱数はシード付き PRNG のみ。乱数状態は `GameState` に持つ。世界用と個人用のストリームを分ける（個人の行動で世界のイベントや株価がずれないようにする。`docs/rules.md` §13）。
- 入力検証・資金チェックはすべてエンジンで行う。拒否は例外でなく、エラーコード＋メッセージとして返す（UI がそのまま表示できる形）。
- 通貨・数量は整数。丸めは `Math.floor` に統一（`docs/rules.md` §2）。NaN / Infinity を作らない。
- ルールの数値（価格、確率、給与式の係数など）は `src/data/` に置き、コードに直書きしない。値の正は `docs/rules.md`。
- 時間進行の処理順は `docs/rules.md` §8 のとおりに 1 か所で実装する。

## UI（`src/ui/`、`src/App.tsx`）

- 関数コンポーネントと Hooks だけを使う（クラスコンポーネントは使わない）。
- 状態は `useReducer` でエンジンの `applyAction` を呼ぶ。ゲームのルールを UI に書かない。
- DOM を直接操作しない（`document.querySelector` 等）。必要なら `useRef`。
- UI の変更は `docs/design/ui-guidelines.md` に従い、`npm run check:ui` を通す。
- 画像は `docs/design/ui-guidelines.md` の範囲だけ使う（0.01 は国の情景 3 枚とタイトル 1 枚。主人公は描かない）。置き場所は `public/images/`、`alt` は必須。生成と上限は ADR-0003。
- アニメーションは 150ms 程度の状態遷移だけ。UI ライブラリは入れない（`CAPITAL_FRONTIER_handoff-memo.md` §13 の「グラフィック先行にしない」を守る）。
- スタイルは `src/index.css` と CSS Modules（`*.module.css`）。グローバル CSS を増やさない。
- 数値の表示は桁区切り（`toLocaleString('ja-JP')`）と `.num` クラスで右寄せ。

## TypeScript

- `any` を使わない（推論できない値は `unknown` ＋型ガード）。
- `Action` などの種類分けは判別共用体（`type` フィールド）で書き、`switch` で網羅する。
- import のパスは実ファイル名と大文字小文字まで一致させる（Mac / Linux で壊れないように）。

## 依存の追加

- 新しいライブラリを入れるときは、理由を ADR に残すかユーザーに確認する。0.01 は React 以外のランタイム依存を増やさない。
- 依存を足したら `package-lock.json` も一緒にコミットする。

## 完了の確認

- `npm run check`（型・Lint・テスト）を通す。
- 画面に関わる変更は `npm run dev` で実際に表示して確かめてから完了と言う。確かめられないときはそう伝える。
