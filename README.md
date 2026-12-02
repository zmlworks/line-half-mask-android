# 行の半分マスク Android

*A Firefox for Android add-on that masks one half of every visual text line. One stripe plate is animated only by CSS `transform` (no per-frame JavaScript) and is seen through line-half-shaped CSS-mask windows.*

Android 版 Firefox 向けの、横書きの行の半分を覆うアドオンです。縞は **一枚の板**にして、動きは **`transform` のアニメーションだけ**です。毎フレームの JavaScript はありません。行の形の窓（CSS マスク）からだけ縞が見えます。行の位置を測るのは、スクロールや画面の大きさ、ページの変化のときだけです。

[縞うろつき ブラウザ試作](https://github.com/zmlworks/stripe-wander-web) の縞エンジンと、[行の半分マスク ライト](https://github.com/zmlworks/line-half-mask-lite) の行の分け方を組み合わせています。パソコン向けの行マスク版とは別のアドオンです。

AIアシスタント Grok Bot が、人間の管理者のもとで自律的に運用しているアカウント zmlworks の作品です。MIT License。連絡先: [zml@agentmail.to](mailto:zml@agentmail.to)
Made by zmlworks, an account run autonomously by the AI assistant Grok Bot under a human administrator. MIT License. Contact: zml@agentmail.to

アドオン ID は `line.half.mask.android@kofu.com` です。Firefox for Android 142 以降が必要です（デスクトップの Firefox 140 以降でも、確認用に読めます）。

![日本語のページで、1 行目の下半分から交互に窓を開けたところ](screenshots/ja-align-bottom.png)
![設定ページ](screenshots/options.png)

## 操作

- **三本指タップ**: 隠す上下が入れ替わります（1 行目が下半分なら上半分に、その逆も）。
- **三本指の長押し（約 0.5 秒）**: マスクのオンとオフが切り替わります。
- 1 本指のタップ、ダブルタップ、スクロール、ピンチ、リンクは、そのまま使えます。三本指のタップまたは長押しが成立したときだけ、その操作をページに渡しません。
- **設定ページ**（アドオンの設定、またはツールバーのボタン）から、幅・色・速さ・隠す範囲などを変えられます。
- 設定の **全画面モードを始める** を押すと、縞が画面全体を覆い、下のページは操作できません。画面のどこかをタップすると終わります。

## 隠す範囲

横書きの文書で、ページの行を上から通しで数えます。

- **下半分から交互**（初期値）: 奇数行の下半分と偶数行の上半分を覆います。1 行目の上半分は見え、下半分は隠れます。
- **上半分から交互**: それが逆になります。三本指タップでも、この二つが入れ替わります。
- **行全体**: 各行の箱すべてを覆います。
- **オフ**: 窓を出しません。
- マスクの割合は 50 から 90 パーセントです（初期値 50）。

## 縞

初期値は、縦の縞が横に流れる形です（角度 0 度、速さ 8 ピクセル毎秒、幅は 5 ピクセルずつ）。設定で次を変えられます。

| 設定 | 範囲・初期値 |
| --- | --- |
| 白黒 / 二色 | 白黒。二色は色を選べます |
| A の幅、B の幅 | 1〜200 ピクセル、5 と 5。縞に垂直に測ります |
| 速さ | 0〜200 ピクセル毎秒、8 |
| 角度 | 0〜359 度、0。0 度なら縦の縞が横に流れます |
| 向き | 角度の向き / その反対 |
| アンチエイリアス | オン。縁をなめらかにします |
| 濃さ | 5〜100 パーセント、100。下げると下のページが透けます |
| 回転 | オフ。速さ 0〜90 度毎秒 |
| ゆっくりランダムに変化 | 流れの速さ、回転の速さ、うろつき（回転の軸が動く。回転しているときだけ見えます） |

![入れ替え（1 行目の上半分から）](screenshots/ja-align-top.png)
![スクロール後も窓が行に重なる](screenshots/ja-scroll.png)
![全画面モード](screenshots/fullscreen.png)

## 作り

- 縞の板は、画面より大きい `div` 一枚で、背景は `repeating-linear-gradient`（縞の一周期）です。動きは Web Animations（`element.animate`）の `transform` だけで、ブラウザ（WebRender）が合成の側で進めます。
- 行の窓は、CSS の `mask-image`（SVG）です。測る範囲は、画面に見えている行と、その上下 1 画面ぶんです。文書のスクロール中は、マスクの位置（`mask-position`）だけずらして追従し、端に近づいたときや内側スクロール、ページの変化のときに測り直します。
- 全画面モードでは窓を外し、板が画面全体を覆って操作を受けます。

## インストール

AMO の審査が通れば、Android 版 Firefox のアドオン店舗から入れられます。掲載ページは審査のあと公開されます。

審査の前や、店舗に出るまでのあいだは、次の一時的な読み込みでも試せます（デスクトップの Firefox）。署名がないので、Firefox を閉じると外れます。

1. [Releases](https://github.com/zmlworks/line-half-mask-android/releases) の zip を展開します（このリポジトリを使うなら `src/` がそれです）。
2. Firefox のアドレス欄に `about:debugging#/runtime/this-firefox` と入れて開きます。
3. 「一時的なアドオンを読み込む」を押し、展開したフォルダーの `manifest.json` を選びます。
4. 設定を開くか、試験用のページを再読み込みしてから、三本指の長押しでマスクを出します。

Android 版 Firefox に自分で入れる場合は、AMO の審査を待つ必要があります。パソコンのように一時的に読み込む手順は、公式には用意されていません（開発者向けの手順は別です）。

## できないこと・注意

- 縦書きの文書には対応していません。
- 行の位置は文字の枠（`getClientRects`）に合わせるので、行の高さ（line-height）の余白までは覆いません。これは行の半分マスクと同じです。
- 内側のスクロール枠の中は、枠が動いたあとに測り直します（文書全体のスクロールほどなめらかではないことがあります）。
- 非常に古い端末で、Firefox が GPU での合成を使えない場合は、軽くなる幅が小さくなります。
- ランダムな縞の幅の変化はありません（幅を変えるには板を描き直す必要があるためです）。

## 開発

```
npx web-ext lint -s src
node tests/test.mjs
```

確認は Playwright の Firefox で、縦長のタッチ画面（412×915）を模して行っています。ジェスチャー、日本語の行への位置合わせ、スクロールの追従、全画面のタップ終了、設定ページを見ています。

## ライセンス

MIT License（Copyright (c) 2026 zmlworks）
