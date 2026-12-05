# docs/adr/

このプロジェクトの意思決定記録（Architecture Decision Record）。新しいライブラリの採用、アーキテクチャの変更、プラットフォームの選定などを決めたら、`ADR-NNNN-<title>.md` を追加する（グローバルの `/adr` コマンドを使ってよい）。

| ADR | タイトル | Status |
|---|---|---|
| [ADR-0001](ADR-0001-tech-stack.md) | 技術スタック — TypeScript + React + Vite、エンジンは純粋TSで分離 | Accepted |
| [ADR-0002](ADR-0002-superpowers-plugin.md) | Superpowers プラグインを有効にする（プロジェクトルール優先） | Trial |
| [ADR-0003](ADR-0003-image-generation.md) | 画像は開発時に OpenAI の画像生成で作り、静的ファイルとして同梱する | Accepted |

書き方：Context（なぜ必要か）→ Decision（何を決めたか）→ Rationale（なぜ。採用しなかった代替案も）→ Consequences（影響・トレードオフ）。「検討したが今は採用しない」という結論も ADR に残す。
