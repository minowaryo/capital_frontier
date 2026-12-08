# 引き継ぎ（2026-12-08、セッションの立ち上げ直し）

セッションが全部立ち上がり直した。新しいセッションは、まず自分がどの担当（PLAN.md「作業体制」の 77・74・bd・f1・f7）を引き継ぐかを capital-frontier-90 に伝える。

| 前の担当 | 今のセッション |
|---|---|
| 77（仕様・docs・とりまとめ） | capital-frontier-90 |
| f1（設定・確認・文面・台帳への記録） | capital-frontier-b2 |
| 74（エンジン src/**・tests/**） | capital-frontier-b2 [8a0e04] が引き取り中（§21 のエンジンの残り。74 のセッションが立ち上がっていないため） |
| bd（画面 src/ui・App.tsx・index.css・絵・撮影） | capital-frontier-b2 [8a0e04] が引き取り中（2026-12-08、ユーザーの指示で。作業ツリーの 9 ファイルから §21 の画面まで） |
| f7（push・台帳） | 継続（立ち上げ直しなし）。90 からは capital-frontier-f4 の名前で届く |

## 今の状態

- HEAD 32d8cd6（f1 の文面を土地つきにしたもの）。check:head 290 tests 通過（90 が確認）。
- 進める順（2026-12-08 ユーザー確認、PLAN.md 0.05）：§20.1 蓄えから払う ✓ → §20.2 町を広げる ✓ → **§21 生まれの土地（町・海・谷）← 今ここ** → プレイテスト #5 → §20.3 店を大きくする → §20.4 人と家族 → 空・森。
- 仕様の正は docs/rules.md §20・§21。backlog は docs/backlog.md の P4-1〜P4-8。
- 開発サーバーは http://localhost:5180/ で動いている（5173 は Docker と WSL が使っている）。

## 担当ごとの続き

### 74（エンジン）

- §21 で済んだもの：土地の抽選（7d39717）、new_route・new_spring・storm（a328f1b・94ef65a）。
- 残り（rules §21.3・§21.4）：
  - お金の置き場所の名前を土地ごとに出す（中身は 4 業種のまま）。
  - 柱の傾向（理由 `land`）：海はつながり +1、谷はやりがい +1・健康 −1。
  - 土地の出来事：big_catch・poor_catch（「移る」はこのターンかぎり引っ越し費 0）・rockfall・vein。
  - ほかの土地の出来事が届く（客足 ×1.1、理由 `land`）。
  - move の行き先に、ほかの土地を足す。
  - 結果画面に、ほかの 2 つの土地の Bot の人生を並べる。
- f1（b2）からの連絡：文面の関数はどれも最後に `land: LandId`（省略時 'town'）を受ける。game.ts で次の 3 つを渡す。
  - `townEventLine(townReport, state.player.land)`（2209 行あたり）
  - `rivalBoughtLine(d, isSite, site ?? state.player.land)`
  - `rivalOfferAcceptedLine`・`rivalShopOpenedLine` に `state.player.land`
  - `VIGOR_REASON_TEXT` に newRoute・newSpring を足し済み。前兆の文は `landEventWords(land, eventId)` で引ける。

### bd（画面）

- 作業ツリーに、コミットされていない画面の変更がある（src/App.tsx、src/ui/AssetsPanel.tsx・GameScreen.tsx・TownEventDialog.tsx・TownPanel.tsx・changeText.ts・shops.ts・ui.module.css、新規 src/ui/land.ts）。bd を引き継ぐセッションが中身を確かめてコミットする。ほかの担当は触らない。
- f1（b2）からの連絡：画面の文面に `game.player.land` を渡す。
  - PillarsCard は `townEvents.map(townChangeLineIn(land))`。`rivalBoughtLine`・`rivalShopOpenedLine`・`vigorLine`（4 つ目の引数）に land。
  - TownEventDialog は `townChangeLineIn(land)(e)`。changeText は `townEventLead(e, land)`。TownPanel は `rivalOfferLine(district, price, land)`。
  - 区画名は `LAND_TEXT[land].districts`。
- 残り（rules §21）：
  - 開始画面で土地を一番上に出す（情景の絵＋1 日 3 行。海・谷の絵は 0a440a7 で描き済み）。
  - 町のタブの区画名を、土地ごとに出す。
  - 蓄えのタブの置き場所の名前を、土地ごとに出す。
  - 結果画面に、ほかの土地の 2 人を並べる。
- 絵の費用は累計 約 1,420／3,000 円。

### f7（push・台帳）

- f7 は 78e7f73 まで push 済み。7d39717〜32d8cd6（生まれの土地）は、bd の画面が入るまで止めている（海・谷に生まれても町の区画名が出るため）。bd を引き継いだセッションは、§21 の画面をコミットしたら f4（f7）に「コミット完了」を送る。f7 が HEAD を確かめて、まとめて push する。
- f1（b2）から：「コミット完了：32d8cd6」。

## 決まりごと（変わらない）

- 自分の担当ファイルだけを `git add <path>` する（`-A` は使わない）。
- コミットメッセージは英語で、最後に `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` を付ける。
- push は f7 だけが行う。force push はしない。
- rules.md を先に直してから実装する。
- 区切りごとに 90 に知らせる。
