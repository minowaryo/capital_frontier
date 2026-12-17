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

### Windows + git worktree + node_modules のリンク — worktree を消すと本体の node_modules が消える

- 現象（2026-12-05、f1）: 最新コミットだけを検査するために一時 worktree を作り、本体の `node_modules` へのジャンクション（`mklink /J`、`New-Item -ItemType Junction`、`fs.symlinkSync(..., 'junction')`）を張った。片付けで `git worktree remove --force` を実行したら、**リンク先の本体の `node_modules` の中身まで消えた**。続けて `npm ci` を試したが、ほかのセッションの `vite preview` がネイティブバイナリ（`@rolldown/binding-win32-x64-msvc`）をつかんでいて EPERM で止まり、その時点で中身をほとんど消していた。全セッションの `npm test`・dev サーバーが止まった。
- 原因: Windows の Git は、ジャンクションをリンクとして扱わず、普通のフォルダとして中身ごと消す。`rm -rf` や `fs.rmSync(..., { recursive: true })` でも同じ危険がある。`npm ci` は最初に `node_modules` を丸ごと消すので、使用中のファイルがあると途中で止まり、半端に消えた状態が残る。
- 対処:
  - 最新コミットの検査は **`npm run check:head`**（`scripts/check-head.mjs`）を使う。このスクリプトは、片付けの前にリンクだけを `fs.unlinkSync` で外し、外れたことを確かめてから一時フォルダを消す。外せなければ消さずに止まる。
  - 一時フォルダの名前は実行ごとに変わる（`cf-check-head-XXXXXX`、mkdtemp）。2026-12-06 までは固定名だったため、2 つのセッションが同時に回すと、片方の片付けがもう片方のフォルダを消して EBUSY / ENOENT で止まった。
  - 自分でリンクを張ったフォルダを消すときは、**先にリンクだけを外す**。PowerShell なら `(Get-Item <フォルダ>\node_modules -Force).Delete()`、Node なら `fs.unlinkSync(<link>)`。リンクを外す前に `rm -rf` や `git worktree remove` を使わない。
  - 壊れたときの復旧は `npm ci` ではなく **`npm install --no-audit --no-fund`** を使う。使用中で消せないファイルを置いたまま、足りないものだけ入れ直せる。ロックファイルが書き換わったら `git checkout package-lock.json` で戻す。最後に `npm ls --depth=0` で依存がそろったことを確かめる。
  - 別の方法として、`node_modules` をリンクでなくコピー（`cp -r`）すれば、この危険はない（時間とディスクを使う）。

### Windows PowerShell 5.1 + `git commit -F -` — コミットの件名の先頭に BOM が入る

- 現象（2026-12-05、74 が報告）: PowerShell で `$msg | git commit -F -` とすると、件名の先頭に見えない BOM（U+FEFF）が付いた。`git log --oneline` では気づきにくい。
- 原因: Windows PowerShell 5.1 は、外部コマンドへパイプで渡す文字列に UTF-8 の BOM を付けることがある（`$OutputEncoding` の既定）。
- 対処: コミットメッセージは、Bash のヒアドキュメントで一時ファイルに書いて `git commit -F <ファイル>` で渡す。短いものは `git commit -m` でもよい。PowerShell から渡すときは、ヒアストリングを `-m` に直接書く（`-m @'...'@`）。パイプで渡さない。

### Windows + Docker / WSL + Vite — 5173 番の dev サーバーが応答しない

- 現象（2026-12-06、77 が報告）: `http://localhost:5173/` を開いても、前に起動した Vite が応答しなかった。
- 原因: Docker と WSL が、同じ 5173 番を IPv4 で使っていた。ブラウザが `localhost` を IPv4 で引くと、Vite ではなくそちらにつながる。
- 対処: 別の番号で起動する（例: `node node_modules/vite/bin/vite.js --port 5180`）。使っているプロセスは `Get-NetTCPConnection -LocalPort 5173` で確かめる。Mac では `lsof -i :5173`。

### Vitest — 重いエンジンのテストが、たまに `TestTimeoutError: Test timed out in 5000ms` で落ちる

- 現象（2026-12-17）: `npm run check` で、何百回も人生を遊ぶテスト（「時代の転換が始まった後、そのきっかけのイベントは前兆に出ない」、宝くじの期待値など）が、実行ごとに違う 1〜2 件だけ落ちた。単独で動かすと 4 秒台で通る。
- 原因: 既定の制限時間は 5 秒。同じテストの所要時間が、マシンの混み具合（ほかのアプリや Docker）で 5 倍ほど揺れる（手掛かりの精度のテストは 10〜53 秒）。エンジンが育つほど、すれすれのテストが増える。
- 対処: `vite.config.ts` の `test.testTimeout` を 120 秒にし、テストごとに書いていた `}, 30_000)` / `}, 60_000)` は外した（制限時間は 1 か所で決める）。テストが本当に止まらないときは 120 秒で落ちる。重いテストを足すときも個別の値は書かない。
