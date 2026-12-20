<div align="right">

[English](README.md) · [简体中文](README.zh-CN.md)

</div>

<div align="center">

<img src="app/assets/icon.png" width="112" alt="QuakeSignal アプリアイコン" />

# QuakeSignal（震息）

### 緊急地震速報、周辺の地震情報、防災ガイドを、ひとつのコードであらゆる端末にネイティブで。

[![App CI](https://github.com/TastyHeadphones/QuakeSignal/actions/workflows/app.yml/badge.svg?branch=main)](https://github.com/TastyHeadphones/QuakeSignal/actions/workflows/app.yml)
[![Built with nsh](https://img.shields.io/badge/built_with-nsh.dev-0E63C4)](https://nsh.dev)
[![Platforms](https://img.shields.io/badge/iOS_·_Android_·_macOS_·_Windows_·_Linux_·_Web-native-141820)](#対応プラットフォーム)
[![MIT License](https://img.shields.io/badge/license-MIT-30B14F)](LICENSE)
[![Privacy](https://img.shields.io/badge/privacy-policy-0A3D73)](docs/PRIVACY.md)

</div>

QuakeSignal は日本と中国の公開地震フィードを受信し、すべての地震を「あなたの都市からの距離」で表示します。
[nsh](https://nsh.dev) の TSX アプリひとつで、iPhone・iPad、Android、macOS、Windows、Linux、Web
のそれぞれに本物のネイティブビューを描画します。

> [!IMPORTANT]
> QuakeSignal は非公式の独立したアプリです。気象庁と中国の地震情報を Wolfx 経由で中継しており、
> 情報は遅延・欠落・更新・誤りを含む場合があります。必ず公式の発表と自治体の指示に従ってください。

## 主な機能

| | 機能 | 内容 |
|---|---|---|
| 📡 | リアルタイム受信 | 気象庁・中国地震台網・四川・福建・重慶の緊急地震速報と、気象庁・中国地震台網の地震情報を Wolfx WebSocket で受信。HTTP スナップショットを基準として読み込みます。 |
| 📍 | 距離が第一 | 都市を選ぶと、すべての地震に距離と方角を表示。警戒範囲内かつ最小マグニチュード以上だけを通知します。 |
| ⚠️ | 明確な状態表示 | 速報・続報・最終報・取消・訓練を、色だけでなくタイトルとバッジで区別します。 |
| 🚨 | 緊急画面 | 周辺で有効な速報を受けると全画面の警報を表示。取るべき行動、S 波到達の目安、合成した警報音を出します。 |
| 🔔 | ローカル通知 | アプリ起動中、条件に合う速報と地震情報をシステム通知で知らせます。 |
| 🛰️ | レーダー | 都市を中心とした方位図に距離の輪、警戒範囲、マグニチュード別の震央を描きます。 |
| 🗂️ | 地震情報と詳細 | 絞り込みと引っ張って更新に対応した履歴、詳細、更新履歴のタイムライン。 |
| 🧰 | オフラインのガイド | 姿勢を低く・頭を守り・動かない、4 つの状況別行動、揺れがおさまった後、非常持ち出し袋、家族の安否確認。 |
| 🖥️ | デスクトップ | サイドバーのレイアウトと、現在の状態を示すトレイアイコン（macOS・Windows・Linux）。 |

## 対応プラットフォーム

| プラットフォーム | 最小要件 | ナビゲーション | CI で作るパッケージ |
|---|---|---|---|
| iOS / iPadOS | iOS 15 | ネイティブのタブバー | iOS シミュレーター用 `.app` |
| Android | Android 8（API 26） | ネイティブのタブバー | デバッグ署名 `.apk` |
| macOS | macOS 14 | サイドバー＋トレイ | 未署名 `.app` |
| Windows | Windows 10 1809 | サイドバー＋トレイ | ディレクトリ / `.zip` |
| Linux | glibc 2.39、GTK 4.14 | サイドバー＋トレイ | ディレクトリ＋`.tar.gz` |
| Web | 最新ブラウザー | サイドバーまたは下部タブ | 静的サイト |

各パッケージは [App ワークフロー](.github/workflows/app.yml) の成果物としてアップロードされます。
パッケージは未署名で、ストア提出は自動化していません。

## デザイン

普段は落ち着いた紙の色とひとつの青だけ。危険が迫ると状態の色で段階的に強まり、最後は全画面の赤い警報になります。
デザインシステム（トークン、端末ごとのレイアウト、画面、アクセシビリティ）は
[`app/DESIGN.md`](app/DESIGN.md)、色はすべて [`app/theme.json`](app/theme.json) のライト／ダークのトークンです。

| 平常 | 注意 | 警報 | 訓練 |
|:---:|:---:|:---:|:---:|
| `#23914A` | `#C97400` | `#D42C20` | `#7A49D1` |
| 周辺に警報なし | 最近周辺で揺れ | 警戒範囲内で有効な速報 | 明確に区別した訓練 |

## 構成

- **クライアント（`app/`）**：QuickJS 上の nsh TSX と Rust エンジン、ネイティブビュー（UIKit、Android、AppKit、Win32、GTK、DOM）。
  純粋なロジックは `src/core`、シグナルは `src/store`、アプリ独自のコンポーネントは `src/ui`、画面は `src/pages`。
  詳しくは [`app/README.md`](app/README.md)。
- **リレー（`backend/cloudflare/`、任意・セルフホスト）**：気象庁フィードを監視し、登録済みのネイティブ iOS クライアントへ APNs プッシュを配信する Cloudflare Worker。アプリの動作には不要です。

## ビルドと検証

ビルド・テスト・パッケージはすべて GitHub がホストする GitHub Actions ランナーで実行します（[`AGENTS.md`](AGENTS.md)）。
`app/` を変更してプッシュまたはプルリクエストを作ると **App** ワークフローが
`nsh check`、`nsh build --release`、`nsh test`、各プラットフォームの `nsh package` を実行します。

[nsh をインストール](https://nsh.dev/docs/installation)していれば、`app/` で次のように起動できます。

```bash
nsh run App.tsx
```

## リレーとプッシュ通知

アプリはサーバーを必要とせず、Wolfx から直接データを読み込み、起動中に通知します。
本プロジェクトはプッシュ通知リレーをホストしておらず、GitHub Actions は `backend/` を検証するだけ（**Backend** ワークフロー）でデプロイはしません。
ネイティブ iOS クライアント向けにバックグラウンドのプッシュ通知が必要な場合は、[`docs/SELF_HOSTING.md`](docs/SELF_HOSTING.md)（英語）に従って
ご自身の Cloudflare アカウントへリレーをデプロイしてください。端末登録には Apple App Attest が必要で、
nsh クライアントはネイティブモジュールなしでは提供できないため、**nsh クライアントはバックグラウンドのプッシュ通知に登録しません**。

## ローカライズ

すべての画面を英語・日本語・簡体字中国語で提供しています（[`app/locales/`](app/locales/)）。
システムの言語、または設定で選んだ言語で表示します。

## 安全と配信の限界

- QuakeSignal は気象庁、中国地震台網、Wolfx、行政の防災機関とは無関係です。公式の警報・予報サービスではありません。
- 通知は上流のフィード、ネットワーク、アプリの起動状態に依存します。終了しているアプリには届きません。
- S 波の到達時刻は発生時刻と距離からの大まかな目安で、震度の予測ではありません。

## ライセンス

QuakeSignal は [MIT License](LICENSE) で公開しています。
