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

- 現象: `vitest run` が `describe` の時点で上記エラーになり、「no tests」で終わる。起きたり起きなかったりするように見える。
- 原因（2026-12-05 特定）: Windows で、作業フォルダのドライブ文字が**小文字**（`c:\workspace\...`）のまま起動すると起きる。Vitest 本体が `file:///C:/...` と `file:///c:/...` の 2 つのパスから二重に読み込まれ、`describe` から見える runner が未初期化になる。Claude Code の起動フォルダや VS Code のターミナルは `c:\` になることがある。`cmd /c "cd /d c:\... && npx vitest run"` で毎回再現し、`C:\` なら毎回通る。最初に疑ったプール（`--pool=forks`）や同時実行は無関係だった。
- 対処: `npm test` / `npm run test:watch` は `scripts/vitest.mjs` を経由させた。このスクリプトがドライブ文字を大文字に直し、Vitest も直したパスから起動する。**`npx vitest` を直接打たず、`npm test -- <引数>` を使う**（例: `npm test -- tests/engine.test.ts`、`npm test -- -t "80歳"`）。macOS / Linux では起きない（スクリプトは素通し）。
