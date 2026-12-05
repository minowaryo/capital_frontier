# 00-poc.md — PoC の進め方（このプロジェクトの全体方針）

## このプロジェクトに適用しないグローバルルール

ユーザーのグローバルルール（`~/.claude/rules/`）は Laravel + Vue + MySQL の業務案件向け。このプロジェクトは TypeScript + React のブラウザゲームの PoC なので、次のとおり扱う。

| グローバルルール | このプロジェクトでの扱い |
|---|---|
| `10-laravel.md` / `15-vue.md` / `20-mysql.md` | **適用しない**（スタックが違う。代わりに `.claude/rules/15-frontend.md`） |
| `30-testing.md`（Feature Test・実 DB） | **読み替える**：`.claude/rules/30-testing.md`（エンジンの Vitest テストが最優先） |
| `40-security.md`（Policy / Gate・FormRequest 等） | Laravel 固有部分は適用しない。secrets を書かない・コミットしない、は守る |
| `00-global.md` の Gate 0〜3（requirements / use-cases / data-model の承認） | **PoC 版 Gate に置き換える**（下記） |
| `00-global.md` の Explore → Plan → Implement → Test、スコープ外を触らない、テストなし実装の禁止 | **そのまま守る** |
| `CLAUDE.md`（グローバル）の Git ルール：`git push` は明示指示まで禁止、`--force` は絶対禁止、コミットは英語 | **そのまま守る** |

## PoC 版 Gate

> 2026-12-05 の方針：ハーネスは PoC に必要な最小限だけ使い、まず作者が 1 回遊べるところまで進める（ユーザー指示）。この Gate 表の採用はユーザーの最終確認待ち。異なる指示があればそれに従う。

| Gate | 条件 | 解禁 |
|---|---|---|
| PoC-0 | `docs/ai-context/` 記入済み ＋ 技術選定 ADR（ADR-0001） | AI 支援の開始 |
| PoC-1 ★ | `docs/rules.md` の該当節をユーザーが確認済み（＝ requirements / use-cases / data-model の代わり） | その節の実装 |
| — | 各機能は Red（失敗するテスト）→ Green → Refactor。テストの人間承認（グローバルの Gate 4）は PoC では求めない | — |
| PoC-完了 | 実際に起動して 1 回通しで遊べる（`docs/playtest-log.md` に記録） | 次のプロトタイプへ |

- 仕様を変えるときは `docs/rules.md` を先に直してから実装する。食い違いを見つけたら黙ってどちらかに寄せず、報告する。
- 画面の文言・ボタン・ルールの値など**プレイヤーから見える挙動を変える変更**は、PoC でもユーザーに見せてから入れる（`rules.md` にない値の勝手な追加をしない）。

## 新機能の判断基準

新しい機能・仕様を足すときは、3 つのコア（Predict 予測 / Grow 育成 / Replay 再挑戦）のどれを強めるかを書く。どれにも効かないものは後回し。初期対象外（オンライン、認証、DB、課金、3D、画像、生成 AI など。`PLAN.md`）は作り込まない。

## 複数セッションでの並行作業

- 担当ファイルは `PLAN.md` の「作業体制」に従う。他セッションの担当ファイルは編集せず、依頼を送る。
- コミットは自分の担当ファイルだけ `git add <path>` で行う（`git add -A` / `git add .` を使わない）。`index.lock` で失敗したら少し待って再試行する。

## Superpowers プラグインとの関係

Superpowers（`superpowers@claude-plugins-official`）を `.claude/settings.json` で有効にしている（ADR-0002）。スキルは使ってよいが、**このプロジェクトのルールとユーザーのグローバル `CLAUDE.md` が常に優先する**。

| Superpowers のスキル | このプロジェクトでの使い方 |
|---|---|
| `brainstorming` | ゲームデザインの発散（新しいイベント、勝ち筋、能力、UI の見せ方など）で使う。出力した設計メモは `docs/superpowers/specs/` に置いてよい。**採用が決まった内容は `docs/rules.md`（仕様）か `docs/adr/`（技術判断）に反映してはじめて正になる** |
| `writing-plans` / `executing-plans` | 実装計画は `docs/superpowers/plans/` に置いてよい。フェーズ計画の正は `PLAN.md` |
| `test-driven-development` | エンジンの実装で使う（`.claude/rules/30-testing.md` と同じ Red → Green → Refactor） |
| `systematic-debugging` / `verification-before-completion` | そのまま使う。「動いた」と言う前に実際に `npm run check` やブラウザで確かめる |
| `subagent-driven-development` / `dispatching-parallel-agents` | ユーザーがサブエージェントの利用を認めたタスクでのみ使う |
| `using-git-worktrees` / `finishing-a-development-branch` | **自動で使わない**。worktree 作成・ブランチのマージ・`git push` はユーザーの指示があったときだけ。Git の扱いはグローバル `CLAUDE.md` と下記が優先 |

## Git

- `main` 上で作業してよい（PoC・個人開発・小さなコミット単位）。大きな変更を一括でコミットしない。
- コミットメッセージは英語、`type: imperative summary`（`feat` / `fix` / `refactor` / `test` / `docs` / `chore`）。
- `git push` はユーザーの明示指示があるまで行わない。force push はしない。
