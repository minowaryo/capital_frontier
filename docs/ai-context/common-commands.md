# common-commands.md — よく使うコマンド

> コマンドは Windows（PowerShell / Git Bash）と macOS（zsh）で共通。OS 固有の違いがあるものだけ分けて書く。

## 日常

```sh
npm run dev          # 開発サーバー（http://localhost:5173）
npm test             # テスト 1 回実行（Vitest）
npm run test:watch   # テストを監視モードで
npm run typecheck    # 型チェック（tsc -b）
npm run lint         # Lint（oxlint）
npm run check        # 型チェック + Lint + テスト + UI チェック（コミット前にこれ）
npm run check:ui     # UI ルールの静的チェック（docs/design/ui-guidelines.md）
npm run check:head   # 最新コミットだけを検査（ほかのセッションの作業中の変更を除く。一時 worktree を使う。known-pitfalls 参照）
npm run build        # 本番ビルド（dist/）
npm run preview      # ビルド結果をローカルで確認
npm run shots        # 画面のスクリーンショット（先に npm run dev。Chrome/Edge を使う。保存先 logs/ui-shots/）
npm run images       # 画像生成の試し運転（API は呼ばない。--run で実際に生成＝課金。ADR-0003）
npm run images:sheet # 全画像を画面と同じ比率で並べた一覧（logs/contact-sheet/。採用前の確認、art-direction.md §7）
```

`npm run images -- --run` は OpenAI の課金が発生する。上限は 1 回 4 枚、累計の費用は当面 3,000 円まで（ADR-0003）。累計は `npm run images -- --usage` で確かめる。キーは `.env` の `OPENAI_API_KEY`（コミットしない）。

特定のテストだけ：`npm test -- tests/engine.test.ts`、名前で絞る：`npm test -- -t "80歳"`。`npx vitest` は直接打たない（Windows でドライブ文字が小文字だと落ちる。`known-pitfalls.md`）。

## 初回セットアップ

### 共通

```sh
git clone https://github.com/<owner>/<repo>.git   # HTTPS を使う（SSH キーは未設定）
cd <repo>
# Node 22 を用意（下の OS 別手順）
npm ci               # lockfile どおりに入れる（npm install ではなく ci）
npm run check
npm run dev
```

### macOS（移行後）

```sh
# Homebrew が未導入なら https://brew.sh の手順で入れる
brew install fnm git
echo 'eval "$(fnm env --use-on-cd)"' >> ~/.zshrc   # ディレクトリに入ると .nvmrc を読んで切り替える
exec zsh
fnm install          # .nvmrc の 22 を入れる
node -v              # v22.x
```

- Windows から `node_modules/` をコピーしない。必ず `npm ci` で入れ直す（ネイティブバイナリが OS ごとに違う）。
- Git の改行設定は `.gitattributes` が優先されるので、`core.autocrlf` は既定（未設定）のままでよい。
- VS Code の拡張は「EditorConfig」を入れる。

### Windows（現在）

- Node 22 は公式インストーラか `winget install Schniz.fnm`（fnm）で入れる。fnm を使う場合は PowerShell プロファイルに `fnm env --use-on-cd | Out-String | Invoke-Expression` を追記する。
- このマシンは `core.autocrlf=true`。`.gitattributes` で LF に固定しているので、そのままでよい。

## Git

```sh
git status --short
git diff             # 未ステージの変更
git diff --cached    # ステージ済みの変更（コミット前の最終確認）
git log --oneline -10
```

- `git push` はユーザーの明示指示があるまで行わない（`CLAUDE.md`）。
- 複数セッションで並行作業中は、自分の担当ファイルだけを `git add <path>` する（`git add -A` / `git add .` を使わない）。
