<div align="right">

[English](README.md) · [日本語](README.ja.md)

</div>

<div align="center">

<img src="app/assets/icon.png" width="112" alt="QuakeSignal 应用图标" />

# QuakeSignal（震息）

### 地震预警、附近地震报告与防灾指南：一套代码，在所有平台原生运行。

[![App CI](https://github.com/TastyHeadphones/QuakeSignal/actions/workflows/app.yml/badge.svg?branch=main)](https://github.com/TastyHeadphones/QuakeSignal/actions/workflows/app.yml)
[![Built with nsh](https://img.shields.io/badge/built_with-nsh.dev-0E63C4)](https://nsh.dev)
[![Platforms](https://img.shields.io/badge/iOS_·_Android_·_macOS_·_Windows_·_Linux_·_Web-native-141820)](#支持的平台)
[![MIT License](https://img.shields.io/badge/license-MIT-30B14F)](LICENSE)
[![Privacy](https://img.shields.io/badge/privacy-policy-0A3D73)](docs/PRIVACY.md)

</div>

QuakeSignal 接收日本和中国的公开地震数据源，并以“距离您所在城市多远”来呈现每一次地震。
它是一个 [nsh](https://nsh.dev) TSX 应用：同一套代码在 iPhone 和 iPad、Android、macOS、Windows、Linux 与 Web
上渲染真正的原生视图。

> [!IMPORTANT]
> QuakeSignal 是独立的非官方应用。它通过 Wolfx 转发日本气象厅和中国的地震信息，这些信息可能延迟、缺失、
> 被修订或有误。请始终以官方发布和当地应急指示为准。

## 功能

| | 功能 | 说明 |
|---|---|---|
| 📡 | 实时数据 | 通过 Wolfx WebSocket 接收日本气象厅、中国地震台网、四川、福建、重庆的地震预警，以及日本气象厅和中国地震台网的地震报告，并以 HTTP 快照为基准。 |
| 📍 | 距离优先 | 选择城市后，每次地震都显示距离与方位；只有在预警范围内且达到最低震级才会提醒。 |
| ⚠️ | 状态清晰 | 初报、更新、终报、取消和演练都用标题和标签区分，绝不只靠颜色。 |
| 🚨 | 紧急全屏 | 附近出现新预警时打开全屏警报，显示应采取的行动、S 波到达估计，并播放合成警报声。 |
| 🔔 | 本地通知 | 应用运行时，符合条件的预警和报告会发出系统通知。 |
| 🛰️ | 雷达 | 以您的城市为中心的方位图，显示距离环、预警范围和按震级着色的震中。 |
| 🗂️ | 报告与详情 | 支持筛选和下拉刷新的历史列表、事件详情和更新时间线。 |
| 🧰 | 离线指南 | 趴下、掩护、抓牢，四种场景应对，震后步骤，应急包清单和家庭报平安联系人。 |
| 🖥️ | 桌面增强 | macOS、Windows、Linux 上的侧边栏布局和显示当前状态的托盘图标。 |

## 支持的平台

| 平台 | 最低要求 | 导航 | CI 生成的安装包 |
|---|---|---|---|
| iOS / iPadOS | iOS 15 | 原生标签栏 | iOS 模拟器 `.app` |
| Android | Android 8（API 26） | 原生标签栏 | 调试签名 `.apk` |
| macOS | macOS 14 | 侧边栏 + 托盘 | 未签名 `.app` |
| Windows | Windows 10 1809 | 侧边栏 + 托盘 | 目录 / `.zip` |
| Linux | glibc 2.39、GTK 4.14 | 侧边栏 + 托盘 | 目录 + `.tar.gz` |
| Web | 现代浏览器 | 侧边栏或底部标签 | 静态网站 |

每个安装包都作为 [App 工作流](.github/workflows/app.yml) 的产物上传。安装包未签名，未自动提交到应用商店。

## 设计

平时只有安静的纸色和一种蓝色；情况紧急时逐级升级为状态色，最终变为全屏红色警报。
设计系统（设计令牌、按设备形态的布局、页面、无障碍）见 [`app/DESIGN.md`](app/DESIGN.md)，
所有颜色都是 [`app/theme.json`](app/theme.json) 中的浅色／深色令牌。

| 正常 | 注意 | 预警 | 演练 |
|:---:|:---:|:---:|:---:|
| `#23914A` | `#C97400` | `#D42C20` | `#7A49D1` |
| 附近无预警 | 附近近期有震动 | 预警范围内有生效预警 | 明确标注的演练 |

## 架构

- **客户端（`app/`）**：运行在 QuickJS 上的 nsh TSX，配合 Rust 引擎与原生视图（UIKit、Android、AppKit、Win32、GTK、DOM）。
  纯逻辑在 `src/core`，信号状态在 `src/store`，应用自己的组件层在 `src/ui`，页面在 `src/pages`。
  详见 [`app/README.md`](app/README.md)。
- **中继（`backend/cloudflare/`，可选，自行部署）**：监听日本气象厅数据源、向已注册的原生 iOS 客户端推送 APNs 通知的 Cloudflare Worker。应用本身不需要它。

## 构建与验证

所有构建、测试和打包都在 GitHub 托管的 GitHub Actions 运行器上进行（见 [`AGENTS.md`](AGENTS.md)）。
推送或提交修改 `app/` 的拉取请求会运行 **App** 工作流：`nsh check`、`nsh build --release`、`nsh test`，
以及各平台的 `nsh package`。

[安装 nsh](https://nsh.dev/docs/installation) 后，可在 `app/` 目录中运行：

```bash
nsh run App.tsx
```

## 中继与推送

应用不需要服务器：它直接读取 Wolfx 数据，并在运行时发出提醒。
本项目不再托管推送中继，GitHub Actions 只验证 `backend/`（**Backend** 工作流），从不部署。
如需为原生 iOS 客户端提供后台推送，请按照 [`docs/SELF_HOSTING.md`](docs/SELF_HOSTING.md)（英文）将中继部署到你自己的 Cloudflare 账户。
设备注册需要 Apple App Attest，而 nsh 客户端在没有原生模块时无法提供，因此 **nsh 客户端不会注册后台推送**。

## 本地化

所有页面都提供英语、日语和简体中文（[`app/locales/`](app/locales/)），跟随系统语言或设置中的选择。

## 安全与送达限制

- QuakeSignal 与日本气象厅、中国地震台网、Wolfx 及政府应急机构无关，不是官方预警或预报服务。
- 提醒取决于上游数据源、网络和应用是否在运行；已关闭的应用收不到提醒。
- S 波到达时间只是根据发震时间和距离的粗略估计，并非本地烈度预报。

## 许可证

QuakeSignal 以 [MIT License](LICENSE) 发布。
