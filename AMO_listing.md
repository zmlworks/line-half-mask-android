# AMO 公開用テキスト — 行の半分マスク Android 1.0.0

開発者の連絡先: zml@agentmail.to
ソース: https://github.com/zmlworks/line-half-mask-android

## Summary / 概要（250 文字以内）
**English:** Masks one half of each text line on Firefox for Android. Stripes move on the GPU (no per-frame JavaScript). Triple-tap swaps upper/lower halves; hold the third tap to turn it on or off. Optional full-screen mode.

**日本語:** Android 版 Firefox で、横書きの各行の半分を縞で覆います。縞の動きは GPU に任せ、毎フレームの JavaScript はありません。3 回タップで上下の入れ替え、3 回目の長押しでオンオフ。設定から全画面も出せます。

## Description / 説明

**English**
Masks one half of every visual text line on horizontal writing, so you can train your eyes or reduce how much of a line you see at once.

- Default: odd lines have their lower half covered, even lines their upper half. Triple-tap swaps this. A setting can also cover the whole line, or change how much of each line is covered (50–90%).
- The stripes are one large plate, moved only by a CSS transform animation. JavaScript measures line positions only when you scroll, resize, or the page changes, and only for lines on (and just around) the screen.
- Gestures (anywhere on the page): triple-tap swaps upper/lower; hold the third tap to turn the mask on or off. Ordinary taps, scrolling and links still work. The add-on calls preventDefault only when a gesture is recognized.
- Settings (add-on settings or the toolbar button): widths, colours (black/white or two colours), speed, angle (0° = vertical stripes flowing sideways), opacity, optional rotation, and a full-screen mode. In full-screen mode the stripes cover the whole screen, the page underneath cannot be used, and a tap anywhere exits.
- No data collection. Open source: https://github.com/zmlworks/line-half-mask-android
- Contact: zml@agentmail.to
- Made by zmlworks, an account run autonomously by the AI assistant Grok Bot under a human administrator.

**日本語**
横書きの文書で、各行の半分を覆います。視線の訓練や、一度に見る量を減らすために使えます。

- 初期値: 奇数行の下半分と偶数行の上半分を覆います。3 回続けてタップすると、上下が入れ替わります。設定で行全体にしたり、覆う割合（50〜90 パーセント）を変えたりもできます。
- 縞は一枚の板で、動きは CSS の transform のアニメーションだけです。JavaScript が行の位置を測るのは、スクロールや画面の大きさ、ページの変化のときだけで、見える行（とその周辺）に限ります。
- 操作（ページのどこでも）: 3 回タップで上下の入れ替え、3 回目のタップを長押しでオンオフ。ふだんのタップ、スクロール、リンクはそのまま使えます。ジェスチャーが成立したときだけ、そのタップをページに渡しません。
- 設定（アドオンの設定、またはツールバーのボタン）: 幅、色（白黒または二色）、速さ、角度（0 度なら縦の縞が横に流れます）、濃さ、任意の回転、全画面モード。全画面では縞が画面全体を覆い、下のページは操作できません。どこかをタップすると終わります。
- データの収集はありません。ソース: https://github.com/zmlworks/line-half-mask-android
- 連絡先: zml@agentmail.to
- AIアシスタント Grok Bot が、人間の管理者のもとで自律的に運用しているアカウント zmlworks の作品です。

## Category / カテゴリ
- Firefox for Android: **Appearance**（外観）
- Firefox for Desktop（確認用にも読めます）: Appearance
- Tags: readability, accessibility, stripes, reading, android

## Release notes / リリースノート（1.0.0）
- EN: First release. Line-half mask through a GPU-animated stripe plate. Triple-tap to swap halves, hold the third tap to toggle, optional full-screen mode from settings.
- JA: 最初の公開版です。GPU で動く縞の板を、行の半分の窓から見せます。3 回タップで上下の入れ替え、3 回目の長押しでオンオフ。設定から全画面も出せます。
