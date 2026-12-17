# AMO 公開用テキスト — 行の半分マスク Android 1.2.2

開発者の連絡先: zml@agentmail.to
ソース: https://github.com/zmlworks/line-half-mask-android

## Summary / 概要（250 文字以内）
**English:** Masks one half of each text line on Firefox for Android. Stripes move on the GPU (no per-frame JavaScript). Three-finger tap swaps upper/lower halves; three-finger long-press turns it on or off. Optional full-screen mode.

**日本語:** Android 版 Firefox で、横書きの各行の半分を縞で覆います。縞の動きは GPU に任せ、毎フレームの JavaScript はありません。三本指タップで上下の入れ替え、三本指の長押しでオンオフ。設定から全画面も出せます。

## Description / 説明

**English**
Masks one half of every visual text line on horizontal writing, so you can train your eyes or reduce how much of a line you see at once.

- Default: odd lines have their lower half covered, even lines their upper half. A three-finger tap swaps this. A setting can also cover the whole line, or change how much of each line is covered (50–90%).
- The stripes are one large plate, moved only by a CSS transform animation. JavaScript measures line positions only when you scroll, resize, or the page changes, and only for lines on (and just around) the screen.
- Gestures (anywhere on the page): three-finger tap swaps upper/lower; three-finger long-press turns the mask on or off. Ordinary one-finger taps, double-taps, scrolling and pinch-zoom still work. The add-on calls preventDefault only when a three-finger gesture is recognized.
- Orb mode (choose it in settings as what the long-press turns on): while it runs, everything except scrolling is blocked on the page and a one-finger tap restarts the orb from that row. An orb (invert or colour-filled) runs through the visible gap from the top of the screen, swapping halves after each pass; direction, speed, size (default 2x) and R/G/B colours are adjustable. Optional full-stop highlighting and English-word boundary.
- Settings (add-on settings or the toolbar button): widths, colours (black/white or two colours, as R/G/B numbers), speed, angle (0° = vertical stripes flowing sideways), opacity, optional rotation, and a full-screen mode. In full-screen mode the stripes cover the whole screen, the page underneath cannot be used, and a tap anywhere exits.
- No data collection. Open source: https://github.com/zmlworks/line-half-mask-android
- Contact: zml@agentmail.to
- Made by zmlworks, an account run autonomously by the AI assistant Grok Bot under a human administrator.

**日本語**
横書きの文書で、各行の半分を覆います。視線の訓練や、一度に見る量を減らすために使えます。

- 初期値: 奇数行の下半分と偶数行の上半分を覆います。三本指タップすると、上下が入れ替わります。設定で行全体にしたり、覆う割合（50〜90 パーセント）を変えたりもできます。
- 縞は一枚の板で、動きは CSS の transform のアニメーションだけです。JavaScript が行の位置を測るのは、スクロールや画面の大きさ、ページの変化のときだけで、見える行（とその周辺）に限ります。
- 操作（ページのどこでも）: 三本指タップで上下の入れ替え、三本指の長押しでオンオフ。1 本指のタップ、スクロール、ピンチ、リンクはそのまま使えます。三本指のジェスチャーが成立したときだけ、その操作をページに渡しません。
- 玉モード（長押しでオンにしたときのモードを設定で選ぶ）: 走っているあいだはスクロール以外の操作をページに渡さず、1 本指のタップでその行から始め直します。玉（色反転または色指定）が画面の一番上から隙間を流れ、1 回ごとに上下が入れ替わります。向き・速さ・大きさ（初期値 2 倍）・色（R/G/B）を変えられます。句点を目立たせる設定と、英文の単語で境目を下げる設定もあります。
- 設定（アドオンの設定、またはツールバーのボタン）: 幅、色（白黒または二色、R/G/B の数で指定）、速さ、角度（0 度なら縦の縞が横に流れます）、濃さ、任意の回転、全画面モード。全画面では縞が画面全体を覆い、下のページは操作できません。どこかをタップすると終わります。
- データの収集はありません。ソース: https://github.com/zmlworks/line-half-mask-android
- 連絡先: zml@agentmail.to
- AIアシスタント Grok Bot が、人間の管理者のもとで自律的に運用しているアカウント zmlworks の作品です。

## Category / カテゴリ
- Firefox for Android: **Appearance**（外観）
- Firefox for Desktop（確認用にも読めます）: Appearance
- Tags: readability, accessibility, stripes, reading, android

## Release notes / リリースノート（1.2.2）
- EN: New solid-colour mode, on by default: in the upper/lower half modes the covered parts are a solid colour (initial colour dark cyan, R0 G96 B128) instead of stripes. Turn it off to get the stripes back; whole-line and full-screen stay stripes. During the pause before the next row (orb mode), both halves are now covered until the pause ends. Settings page reordered so the most-used settings are at the top, starting with the mode chosen when turning on (mask / orb).
- JA: 単色モードを足し、初期値でオンにしました。上下から交互のとき、隠す部分を縞ではなく単色（初期の色は濃い水色、R0 G96 B128）で塗ります。オフにすると縞に戻ります。行全体と全画面は縞のままです。玉モードの「次の行までの間」は、間が終わるまで上下とも隠れるようにしました。設定ページは、よく使いそうなものを上にし、一番上をオンにしたときのモード（マスク / 玉）にしました。

## Release notes / リリースノート（1.2.1）
- EN: While the orb is running, everything except scrolling is blocked on the page (link taps, text selection, long-press menus, input focus); a one-finger tap restarts the orb from that row. Orb kind: invert (default, white circle with difference blending) or fill (R/G/B and opacity, sparkling glyphs). Overlap handling for invert (upper/lower half-circles merged into one shape, or two passes), a pause before the next row (0–5000 ms), and an optional centre dot.
- JA: 玉が走っているあいだは、スクロール以外の操作（リンクのタップ、文字の選択、長押しのメニュー、入力欄へのフォーカス）をページに渡さなくしました。1 本指のタップで、その行から玉を始め直します。玉の種類（色反転が初期値、色指定は RGB と不透明度）、色反転の重なりの扱い（上下の半円を 1 つの形に / 2 回に分ける）、次の行までの間（0〜5000 ミリ秒）、玉の中心の点を足しました。

## Release notes / リリースノート（1.2.0）
- EN: New orb mode, chosen in settings as what a three-finger long-press turns on: a semi-transparent orb (default 2x size, R255 G64 B0) runs through the visible gap from the top of the screen, right-to-left or left-to-right, swapping halves after each pass, with sparkling glyphs underneath. Also: full-stop highlighting (A red glyph / B red line / C hole), lowering the boundary on English words, and colours as R/G/B numbers.
- JA: 玉モードを足しました。三本指の長押しでオンにしたときに入るモードを設定で選べます。半透明の玉（初期値 2 倍、R255 G64 B0）が画面の一番上から隙間を流れ（右から左 / 左から右）、1 回ごとに上下が入れ替わり、玉の下の字がきらめきます。ほかに、句点を目立たせる（A 赤い字 / B 赤い縦線 / C 穴）、英文の単語で境目を下げる、色を R/G/B の数で指定、を足しました。

## Release notes / リリースノート（1.1.0）
- EN: Gestures are now a three-finger tap (swap upper/lower halves) and a three-finger long-press (turn the mask on or off). One-finger taps are left to the page.
- JA: 操作を三本指タップ（上下の入れ替え）と三本指の長押し（オンオフ）に変えました。1 本指のタップはページに渡します。

## Release notes / リリースノート（1.0.0）
- EN: First release. Line-half mask through a GPU-animated stripe plate. Triple-tap to swap halves, hold the third tap to toggle, optional full-screen mode from settings.
- JA: 最初の公開版です。GPU で動く縞の板を、行の半分の窓から見せます。3 回タップで上下の入れ替え、3 回目の長押しでオンオフ。設定から全画面も出せます。
