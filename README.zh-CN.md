# TwinChat

[English](README.md) · [Alpha 1.20 发布说明](RELEASE.zh-CN.md)

TwinChat 是为仍在使用 **macOS 13 Ventura**、已经无法使用微软官方 Teams 桌面客户端的 Intel Mac 用户开发的。它基于 Teams 网页版，尽量还原官方客户端的日常操作体验，尤其是双击打开聊天、并排查看多个会话和快速切回已有窗口。

TwinChat 基于 [Teams for Linux](https://github.com/IsmaelMartinez/teams-for-linux) 修改，由社区独立维护，与微软及上游维护团队无隶属关系。

## 相比 Teams PWA，TwinChat 多了哪些便利？

[微软的网页版功能说明](https://learn.microsoft.com/en-us/microsoftteams/new-teams-web)将聊天独立弹窗列为 Teams 网页版的功能限制。TwinChat 在 Mac 上补上了这些常用操作。

- **双击即开**。双击单聊或群聊，单独打开该会话，窗口里只显示聊天内容和相关控件。
- **多个聊天并排**。把两个聊天窗口放在桌面上，同时在主窗口查看第三个会话。
- **快速找回窗口**。再次双击同一个会话，已打开的窗口会回到最前面。
- **快捷键操作**。按 **⌘⇧O** 单独打开当前聊天，按 **⌘⇧2** 打开第二个完整的 Teams 窗口。
- **直接打开消息链接**。复制单聊或群聊中的消息链接，选择 **Chat → Open Copied Teams Link**，直接打开对应会话。
- **独立运行**。应用内置 Electron，打开聊天窗口时复用当前 Teams 登录会话，无需另装 Chrome 或 Edge。

## 系统兼容性

微软官方 Teams 桌面客户端支持[最近三个 macOS 大版本](https://learn.microsoft.com/en-us/microsoftteams/teams-client-system-requirements)。TwinChat Alpha 1.20 的最低系统要求为 macOS 13.0。

| 设备或功能 | 测试情况 |
| --- | --- |
| Intel Mac，macOS 13 Ventura 或 14 Sonoma | 两个系统均有用户实测，确认基本功能可用 |
| 支持 Intel Mac 的更高版本 macOS | 预计可用，待实测 |
| macOS 12 Monterey 及更早版本 | 低于当前安装包的最低系统要求 |
| Apple 芯片 Mac | 当前仅提供 Intel x64 包，Rosetta 兼容性待验证 |
| 通话、会议和屏幕共享 | 真实音视频通话、入会、共享屏幕收发仍待验证 |

## 安装测试版

在本仓库的 **Releases** 中找到 **Alpha 1.20** 预发布版，下载 `TwinChat-Alpha-1.20-x64.zip`。在终端运行以下命令，将结果与发布说明里的 SHA-256 校验值对照。

```sh
shasum -a 256 ~/Downloads/TwinChat-Alpha-1.20-x64.zip
```

如果正在使用旧版，请先按 **⌘Q** 退出。解压后，把 **TwinChat.app** 拖进「应用程序」并打开。TwinChat 使用独立的配置目录，首次启动可能需要重新登录。

测试包使用本地临时签名，未经 Apple 公证。macOS 可能拦截首次启动。公司管理的 Mac 请遵循所在组织的软件安装规定。

## 常用操作

| 想做什么 | 操作方法 |
| --- | --- |
| 单独查看对方共享的画面 | 在会议共享工具栏点击 **Pop out**。窗口较窄时可在 **更多 (…)** 里查找 |
| 切换图标 | 打开 **Chat → Dock Icon**，选择 **Apple** 或 **Bubbles**，Dock 和顶部菜单栏黑白图标会一起更新 |

## 从源码构建

在 Intel Mac 上准备好 Xcode 命令行工具、Node.js 24（24.15.0 或更高的 24.x 版本）及 npm。下载与发布版对应的源码，在仓库根目录运行以下命令。

```sh
npm ci
npm run pack:twinchat
```

构建完成后，本地签名的应用位于 `dist/Alpha-1.20/mac/TwinChat.app`。

## 反馈问题

请在 TwinChat 仓库的 Issues 中提交反馈，附上 Mac 型号、macOS 版本、TwinChat 版本和复现步骤。上传截图或日志前，请遮盖姓名、账号、聊天内容和会议链接。

## 项目来源与许可证

TwinChat 基于 Ismael Martinez 和其他贡献者开发的 [Teams for Linux 2.37.0](https://github.com/IsmaelMartinez/teams-for-linux/tree/8e0f331f4037175e1bc2ec99ac21fb97e8671748) 修改。主要改动包括适配 macOS 窗口管理、增加独立聊天窗口、默认启用上游已有的共享内容弹窗，以及增加可切换的 Dock 和菜单栏图标。

本修改版按 [GPL-3.0-or-later](LICENSE.md) 发布，保留原有版权和许可声明，按许可证条款提供且无担保。Microsoft Teams 是微软的商标。本版本由 TwinChat 社区独立发布，未经微软或上游维护团队背书。
