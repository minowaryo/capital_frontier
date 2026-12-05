# ADR-0002: Superpowers プラグインを有効にする（プロジェクトルール優先）

## Status
Trial（Prototype 0.1 完了時に、使い続けるか見直す）

## Date
2026-12-05

## Context

- ユーザーの指示：既に使えるようにしてある Superpowers（`superpowers@claude-plugins-official`、`obra/superpowers`）を入れ、ブレインストーミングのスキルなどを開発に組み込みたい。
- このプロジェクトは、ゲームデザインの発散（イベント・勝ち筋・能力・見せ方）と、それを小さく実装して遊ぶ繰り返しが中心。発散を構造化する `brainstorming` と、エンジンの `test-driven-development` が役に立つ。
- ユーザーのハーネステンプレートの ADR-0014 は、業務案件向けに Superpowers を不採用としている。理由は 2 つ。SessionStart フックが毎セッション指示文を注入する。TDD スキルが「テスト承認 → 実装」の人間承認境界を強制しない。
- ユーザーは別プロジェクト（openclow_trial）で、プロジェクトの `.claude/settings.json` の `enabledPlugins` から有効にしている。ユーザー全体の設定には入っていない（2026-12-05 確認）。

## Decision

- `.claude/settings.json` に `"enabledPlugins": { "superpowers@claude-plugins-official": true }` を追加する（プロジェクト単位で有効化。ユーザー全体の設定は変えない）。
- 優先順位を `.claude/rules/00-poc.md` に明記する：**ユーザーのグローバル `CLAUDE.md` ＞ このプロジェクトの `CLAUDE.md` / `.claude/rules/` ＞ Superpowers のスキル**。
- スキルごとの使い方（`00-poc.md` の表）：
  - `brainstorming`：ゲームデザインの発散に使う。設計メモは `docs/superpowers/specs/` に置いてよいが、採用した内容は `docs/rules.md` / `docs/adr/` に反映して初めて正になる。
  - `test-driven-development` / `systematic-debugging` / `verification-before-completion`：そのまま使う。
  - `using-git-worktrees` / `finishing-a-development-branch`：自動では使わない。マージ・push はユーザー指示のときだけ。
- テンプレートの自作版スキル（`systematic-debugging`、`verification-before-completion`、`grill-me`）はコピーしない。Superpowers と役割が重なるため。

## Rationale

- PoC では、テンプレートが Superpowers を避けた理由の比重が下がる。PoC 版 Gate ではテストの人間承認（Gate 4）を求めない（`00-poc.md`）。毎セッションの指示注入のコストも、1 人の短いセッションなら許容範囲。
- 発散を構造化してくれる `brainstorming` は、「何が面白いか」を探すこのプロジェクトの中心作業に合う。
- プロジェクト単位で有効にすれば、他のプロジェクト（業務案件）に影響しない。

### 採用しなかった代替案
- **テンプレートの自作スキル（grill-me 等）だけを使う**：ブレインストーミング専用のスキルがなく、ユーザーの希望に合わない。
- **ユーザー全体（`~/.claude/settings.json`）で有効化**：Laravel 案件では ADR-0014 の懸念がそのまま当てはまるため避ける。

## Consequences

### メリット
- 「ブレインストーミングして」で、質問 → 案の比較 → 設計メモの流れを使える。
- TDD・デバッグ・完了前の検証の規律がスキルとして自動で働く。

### デメリット・リスク
- Superpowers の指示（worktree 作成、ブランチ完了処理など）がプロジェクトのルールとぶつかる可能性がある。→ `00-poc.md` で優先順位を明記した。ぶつかった事例は `docs/ai-context/known-pitfalls.md` に記録する。
- 設計メモが `docs/superpowers/` に溜まり、仕様の正（`docs/rules.md`）と二重管理になる可能性がある。→ 採用したら `rules.md` に反映し、メモは経緯として残すだけにする。
- プラグインの初回インストールは、Claude Code の起動時（プロジェクトを信頼したとき）に確認が出るか、`/plugin` から手動で行う。このセッションでは動作を確認していない。
- `brainstorming` などの既定の保存先はプラグインのバージョンで変わりうる。違っていたら `00-poc.md` の表を実際の挙動に合わせる。

## Related
- `.claude/settings.json`、`.claude/rules/00-poc.md`
- テンプレート側：`meta/adr/ADR-0013`（自作スキルの Trial）、`ADR-0014`（業務案件での Superpowers 不採用）
