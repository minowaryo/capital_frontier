# original-docs — ユーザーが持ち込んだ一次資料

企画者（ユーザー）が別の会話で作り、このリポジトリに置いた原本を保管する場所。

- **AI は編集・削除・新規作成をしない（参照のみ）**。追加・差し替えはユーザーが行う。AI はユーザーの指示で受け入れ（ASCII 名への変更とこの一覧の更新）だけ行う。
- ファイル名は ASCII にしている（ADR-0001：Mac の日本語ファイル名の正規化問題を避けるため）。元の名前は下の表に残す。
- 内容をゲームに採用するときは、`docs/rules.md`（仕様）か `docs/adr/`（技術判断）に反映してはじめて正になる。ここにある記述そのものは仕様ではない。

## 一覧

| ファイル | 元のファイル名 | 受け取り日 | 位置付け |
|---|---|---|---|
| [CAPITAL_FRONTIER_handoff-memo.md](CAPITAL_FRONTIER_handoff-memo.md) | CAPITAL_FRONTIER_引き継ぎメモ.md | 2026-12-05 | **マスターメモ**（21 章）。企画の方向・初期スコープ・開発順・技術構成・検証基準。迷ったらこちらを優先 |
| [CAPITAL_FRONTIER_idea-bank.md](CAPITAL_FRONTIER_idea-bank.md) | CAPITAL_FRONTIER_補足アイデアバンク.md | 2026-12-05 | マスターメモの**別冊**。イベント連鎖、人生ルート、シナリオ、世界観、感情設計などの発想素材。正式仕様でも TODO リストでもない |

## 使い分け（CAPITAL_FRONTIER_idea-bank.md §20 より）

- 初期スコープ・優先順位はマスターメモ（CAPITAL_FRONTIER_handoff-memo.md）を優先する。
- 「面白くするアイデアが要る」段階で、別冊（CAPITAL_FRONTIER_idea-bank.md）から素材を選び、最小の実装で検証する。全部を実装しない。
- 別冊の【追加案】は企画者が承認した仕様ではない。採用するときはユーザーに確認する。

## 経緯

- 2026-12-05：引き継ぎメモは最初のコミットで `docs/handoff-memo.md` として取り込み、その後このフォルダに移した。同日ユーザーが同じ内容のメモ（引き継ぎメモ）を再度置いたが、完全に同一だったため重複分は削除した。
- 2026-12-05：Explorer で元の資料と分かるよう、ユーザーの指示で `handoff-memo.md` → `CAPITAL_FRONTIER_handoff-memo.md`、`idea-bank.md` → `CAPITAL_FRONTIER_idea-bank.md` に名前を変えた（ASCII のまま）。
