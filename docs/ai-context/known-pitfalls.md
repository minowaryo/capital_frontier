# known-pitfalls.md — 既知のハマりどころ

> 常時は読まない。エラー調査時、同種のライブラリや機能を扱うときに読む。解決したら下に追記する（記録は消さない）。

## 記載ルール

- 1 件 = 見出し（`###`）+ 現象・原因・対処の 3 行
- ライブラリ名・バージョンが分かれば書く
- 一般的なコーディング規約はここに書かない（`.claude/rules/` へ）

```markdown
### [ライブラリ/機能] — [症状を一言で]

- 現象:
- 原因:
- 対処:
```

---

## 記録

### Git（Windows, core.autocrlf=true）— 改行コードが OS ごとに変わる

- 現象: Windows で作業すると作業ツリーが CRLF になり、Mac で開くと全行が差分になる。
- 原因: このマシンのグローバル設定が `core.autocrlf=true`。
- 対処: `.gitattributes` に `* text=auto eol=lf` を置き、全テキストを LF に固定した。確認は `git ls-files --eol`（`i/lf w/lf` になっていれば正常）。

### npm（Windows で作った lockfile）— Mac で Vite / oxlint が起動しない可能性

- 現象: 他 OS で作った `package-lock.json` から入れると、ネイティブバイナリ（`@rolldown/binding-*`、`@oxlint/binding-*`、`@typescript/typescript-*`、`lightningcss-*`）が見つからないエラーになることがある。
- 原因: プラットフォーム別の optional dependency が lockfile に記録されていない、または他 OS の `node_modules/` をコピーした。
- 対処: 2026-12-05 時点の lockfile には darwin-arm64 / darwin-x64 の両方が記録済み。それでも出たら `node_modules/` を消して `npm ci`。直らなければ `package-lock.json` を消して `npm install` で作り直し、差分をコミットする。

### Claude Code（自動モード）— dev サーバーを `&` で起動して強制終了しようとすると拒否される

- 現象: `npx vite &` と `Stop-Process` / `kill-port` を組み合わせたコマンドが権限分類器に拒否された。
- 原因: プロセスの強制終了を含むコマンドは安全側で止められる。
- 対処: dev サーバーは Bash ツールの `run_in_background` で起動し、確認後はタスク停止（TaskStop）で止める。
