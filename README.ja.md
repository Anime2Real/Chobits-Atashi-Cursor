<div align="center">

# Chobits · Atashi Cursor

[简体中文](./README.md) ｜ **日本語** ｜ [English](./README.en.md)

[![Made with Love](https://img.shields.io/badge/Made%20with-Love-ff69b4.svg)](https://github.com/Anime2Real/Chobits-Atashi-Cursor) [![GitHub Release](https://img.shields.io/github/v/release/Anime2Real/Chobits-Atashi-Cursor)](https://github.com/Anime2Real/Chobits-Atashi-Cursor/releases) [![Downloads](https://img.shields.io/github/downloads/Anime2Real/Chobits-Atashi-Cursor/total)](https://github.com/Anime2Real/Chobits-Atashi-Cursor/releases)

**ちぃが読んでいた絵本『あたしだけのヒト 〜だれもいないまち〜』を覚えていますか？**

絵本の中の「あたし」が、あなたのデスクトップにやってきました。マウスを動かすと星を追いかけ、手を止めると星を抱いたまま、そばですやすや眠ります。

<a href="https://anime2real.github.io/Chobits-Chii-Mascot-Release/"><img src="https://raw.githubusercontent.com/Anime2Real/Chobits-Chii-Mascot-Release/ae959e4d181890598bbd9944a4daccaed0e5c93c/app/src/assets/chii-picturebook-ja.webp" width="19.5%" alt="『あたしだけのヒト 〜だれもいないまち〜』日本語版の表紙"></a>
<a href="https://anime2real.github.io/Chobits-Atashi-Cursor/?lang=ja"><img src="media/desktop.gif" width="78%" alt="振り向いて金色の星を追いかける「あたし」"></a>

**[ブラウザで遊ぶ](https://anime2real.github.io/Chobits-Atashi-Cursor/?lang=ja)**　·　**[デスクトップ版をダウンロード](#desktop-downloads)**

<sub>表紙をクリックするとちぃの紹介ページに、動画をクリックすると体験版に移動します。夜空はデモ用で、デスクトップでは背景が透明になります。</sub>

</div>

> 💖 絵本の「あたし」が好きな方は、[GitHub](https://github.com/Anime2Real/Chobits-Atashi-Cursor) で Star をひとつ。ほかの『ちょびっツ』ファンにも見つけてもらいやすくなります。

## ⭐ あたしと遊ぼう

[3D 版](https://anime2real.github.io/Chobits-Atashi-Cursor/?lang=ja)の「ふれあい」で星を追って飛び立つ姿を、「おやすみ」で眠りにつく様子を見られます。自分で操作するときは「自由に遊ぶ」を選んでください。

| マウスの操作 | あたしの反応 |
| --- | --- |
| 動かしてから止める | 振り向いて星を追いかけ、追いつくとぎゅっと抱きしめます。 |
| すばやく大きく動かして止める | 飛び上がり、着地の勢いで前のめりに。少し遅れて長い耳が揺れます。 |
| クリックする、または左ボタンでドラッグする | クリックでジャンプ。ドラッグすると星に手を伸ばします。 |
| 左右にやさしくなでる | 首をかしげ、目を細めるとハートが浮かびます。 |
| 左右にすばやく振る | 目を回して座り込み、頭の上を星がくるくる回ります。 |
| ホイールを回す | 星を放り上げてキャッチします。 |
| 星を抱いたまま待つ | 耳を澄ませ、約 8 秒で座り、約 30 秒で眠ります。マウスを動かすと目を覚まします。 |

上の表はオンライン版の操作方法です。デスクトップ版でも 3.0.0 から飛行、急ブレーキ、新しい耳の動きを楽しめます。オフライン版 V2.4 にはこれらの変更は含まれません。

<details>
<summary>GIF で見る · なでる、目を回す、手を伸ばす、星を投げる</summary>

![GIF で見る · なでる、目を回す、手を伸ばす、星を投げる](media/gestures.gif)

</details>

<details>
<summary>GIF で見る · 星を抱いてから眠り、目を覚ますまで</summary>

![GIF で見る · 星を抱いてから眠り、目を覚ますまで](media/rest.gif)

</details>

<a name="desktop-downloads"></a>

## ⬇️ デスクトップ版をダウンロード

更新する前に旧版を終了してください。チェックサムは各リリースページにあります。

| 環境 | ダウンロード | 動作環境とインストール |
| --- | --- | --- |
| **macOS** | [v3.0.0-rc.2 · ZIP](https://github.com/Anime2Real/Chobits-Atashi-Cursor/releases/download/v3.0.0-rc.2/Atashi-v3.0.0-rc.2-macOS-arm64.zip) | Apple Silicon、macOS 14 以降。展開した Atashi.app を「アプリケーション」に移して起動します。 |
| **Windows** | [v3.0.0-preview.2 · ZIP](https://github.com/Anime2Real/Chobits-Atashi-Cursor/releases/download/v3.0.0-preview.2/Atashi-v3.0.0-preview.2-Windows-x64.zip) | x64。すべて展開し、同じフォルダーのファイルを移動せずに Atashi.exe を起動します。 |
| **Ubuntu** | [v3.0.0-preview.2 · DEB](https://github.com/Anime2Real/Chobits-Atashi-Cursor/releases/download/v3.0.0-preview.2/Atashi-v3.0.0-preview.2-Ubuntu-amd64.deb) | amd64。インストール後、アプリメニューから起動します。X11 ではデスクトップ上で追従し、Wayland では専用ウィンドウで動きます。 |

macOS 版は Developer ID で署名し、Apple の公証を取得しています。正式版 3.0.0 以降、Windows 版の実行ファイルと DLL はすべて Certum の証明書で署名されています。Ubuntu 版は未署名で、SHA-256 で検証できます。Windows 版と Ubuntu 版は実機での動作未確認です。

[macOS のチェックサム](https://github.com/Anime2Real/Chobits-Atashi-Cursor/releases/tag/v3.0.0-rc.2) · [Windows / Ubuntu のチェックサム](https://github.com/Anime2Real/Chobits-Atashi-Cursor/releases/tag/v3.0.0-preview.2) · [すべてのリリース](https://github.com/Anime2Real/Chobits-Atashi-Cursor/releases)

### デスクトップでの使い方

- **macOS**　メニューバーの ★ でサイズ、透明度、効果音、ログイン時の起動を設定できます。文字に重なるときはポインタとの縦の間隔を広げてください。スクロールで星を投げる設定はトラックパッドでも使えます。
- **Windows / Ubuntu X11**　トレイアイコンを右クリックすると、ジャンプや星投げを選べます。デスクトップモードではポインタを表示したまま、キー入力やスクロールを他のアプリから取得しません。Ubuntu でアイコンが見つからない場合は、もう一度起動するとメニューが開きます。
- **作業中**　クリックは背後のアプリに届きます。メニューから一時的に非表示にすることもできます。

[macOS の設定とプライバシー](desktop/README.md) · [Windows / Ubuntu の使い方](desktop/portable/README.md) · [不具合を報告](https://github.com/Anime2Real/Chobits-Atashi-Cursor/issues)

## 🌙 ブラウザ版とオフライン版

[3D 版](https://anime2real.github.io/Chobits-Atashi-Cursor/?lang=ja)の右上にある「月夜」で背景を切り替え、「音オフ」で効果音を有効にできます。画面下ではサイズを調整したり、ピンクと紫を切り替えたりできます。

![朝と月夜の街で星を追いかける「あたし」](media/glow.gif)

オフライン版は HTML ファイルをひとつダウンロードしてブラウザで開くだけで遊べます。キャラクターはページ内でのみ動きます。

- **3D 版**　[オンラインで遊ぶ](https://anime2real.github.io/Chobits-Atashi-Cursor/?lang=ja) · [V2.4 をダウンロード](https://github.com/Anime2Real/Chobits-Atashi-Cursor/releases/download/v2.4.0/Atashi-v2.4.0.html)。WebGL 2 が必要です。
- **2D 絵本版**　[オンラインで遊ぶ](https://anime2real.github.io/Chobits-Atashi-Cursor/v1/?lang=ja) · [V1 をダウンロード](https://github.com/Anime2Real/Chobits-Atashi-Cursor/releases/download/v1.0.0/Atashi-v1.0.0.html)。初期の手描きのポーズを楽しめます。

## 🛠️ ローカルでの開発

Node.js 22 以降を使い、リポジトリのルートで次のコマンドを実行します。

```sh
npm ci
npm test
npm run build
```

`docs/index.html` を開くとプレビューできます。GitHub Pages は `main` の `docs/` を公開します。Web 版のソースを変更したら、再ビルドしたページも一緒にコミットしてください。オフライン版の出力先は `dist/` です。

| ディレクトリ | 内容 |
| --- | --- |
| [desktop](desktop/README.md) | デスクトップアプリ、ポインタ追従、透明ウィンドウ、パッケージ作成 |
| [src/v2](src/v2) | Three.js モデル、耳の物理演算、歩行、ジェスチャー、効果音 |
| [src/v1](src/v1) | Canvas 2D 絵本版 |

[デスクトップ版のリリース手順](desktop/RELEASE.md)

## 🙏 謝辞

絵本の表紙は [Anime2Real のちぃデスクトップマスコット](https://anime2real.github.io/Chobits-Chii-Mascot-Release/)より。追従と方向転換の動きは [Cat Cursor](https://github.com/brocketdesign/cat-cursor) を参考にしました。3D 描画には [Three.js](https://threejs.org/) を使用し、配布物にライセンスを同梱しています。

本プロジェクトは CLAMP『ちょびっツ』の非公式ファン作品です。原作およびキャラクターの権利は各権利者に帰属します。
