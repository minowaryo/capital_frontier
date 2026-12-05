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

### Windows + `npx vite` — タスクを止めても Vite 本体が残り、ポートを握り続ける

- 現象: `run_in_background` の `npx vite --port 5179` をタスク停止した後も、`node ...vite.js` が孤児プロセスとして残った。次の起動が「Found another Vite dev process for this project」で失敗した。古いサーバーが応答し続けるため、確認結果も紛らわしくなる。
- 原因: Windows では、シェル（npx）を止めても子の node プロセスが一緒に終了しないことがある。Vite 8 は同じプロジェクトの二重起動をロックで拒否する。
- 対処: 起動時は `node node_modules/vite/bin/vite.js --port <番号>` で直接起動する（npx を挟まない）。残った場合は `Get-CimInstance Win32_Process -Filter "Name='node.exe'"` でコマンドラインを確かめ、自分が起動したものだけを `Stop-Process -Id <PID>` で止める。Mac では起きにくいが、`lsof -i :<port>` で同様に確認できる。

### Vitest 5.1.2 — `TypeError: Cannot read properties of undefined (reading 'config')` で全テストが落ちる

- 現象: `vitest run` が `describe` の時点で上記エラーになり「no tests」で終わる。2026-12-05 21:15 頃に 8 回連続で発生。その後は既定のプールでも `--pool=forks` でも 10 回連続で成功した。
- 原因: 未確定。発生したのは、複数の Claude Code セッションが同じフォルダで同時にテストを実行していた時間帯だけ。キャッシュ（`node_modules/.vite/vitest`）の競合が疑わしい。
- 対処: `npm test` に `--pool=forks` を付けた（他セッションで安定したという報告あり。効果は未検証）。出たら少し待って再実行する。続く場合は `node_modules/.vite` を消して再実行する。
