# TwinChat

[English](README.md) · [Alpha 1.43 发布说明](RELEASE.zh-CN.md)

TwinChat 最初是为了解决 **macOS 13 Ventura 上无法安装新版 Microsoft Teams 官方桌面客户端**的问题。它把 Teams 网页版带到 Intel Mac 上，让你可以把几个聊天窗口并排放在桌面上。

## Alpha 1.43 独立会议窗口

- **直接通过会议链接打开独立窗口。** 在日历中点击 **Meet now**，输入会议名称后点击 **Start meeting**。TwinChat 会在后台通过 Teams 自带的 Get a link 获取会议链接并在独立窗口直接加载，不再重复加载一次 Teams 日历。
- **主窗口保持当前页面。** 会议打开和进行期间，主窗口的聊天和日历页面保持不变。
- **使用 Teams 默认会议页面。** 会议窗口按默认 Teams 页面加载会议链接，只隐藏外围左侧导航、标题/搜索栏和边框，会议控件与面板保持默认行为。
- **不再闪过无关页面。** 窗口等到 Teams 预入会页面就绪后才显示。
- **手动 Get a link 保持默认行为。** 手动点击 **Get a link** 时仍使用 Teams 默认弹窗；如果链接已经生成，再点击 **Start meeting** 会直接复用已有链接，不再重复点击 Get a link。
- **退出即关闭窗口。** 点击 **Leave** 或 **Cancel** 后会议窗口关闭；通话中点击窗口左上角关闭按钮会弹出离会确认。
- 链接流程下 Teams 不会自动弹出 **Invite people to join you** 对话框；需要邀请时从会议内的 People / 邀请入口操作。

## 相比 Teams PWA，TwinChat 多了什么？

- **双击打开独立聊天窗口**。双击单聊或群聊就能弹出该会话，窗口只显示聊天内容和操作控件。
- **同时处理多个会话**。并排查看两个聊天，在主窗口切换到第三个会话时，两个独立窗口各自保留消息和草稿。
- **快速找回已打开的聊天**。再次双击同一联系人或群聊，原窗口就会回到最前面。
- **用快捷键或消息链接直达会话**。按 **⌘⇧O** 弹出当前聊天，按 **⌘⇧2** 打开第二个完整窗口。复制消息链接后，可从 **Chat → Open Copied Teams Link** 打开对应聊天。
- **无需另装 Chrome 或 Edge**。TwinChat 自带浏览器引擎，多个聊天窗口共用一次登录。

## 窗口动画和 Mac 桌面功能

- **切换弹窗动画**。在 **Chat → Window Animation** 选择 **Off**（立即显示）、**Subtle**（默认，轻微淡入，最长 80 毫秒）或 **Smooth**（更柔和的淡入，最长 130 毫秒）。选择会自动保存。
- **单独查看会议共享画面**。在会议中点击共享工具栏的 **Pop out**，可以把共享内容移到另一块显示器上，同时在原窗口查看参会者。窗口较窄时可在 **更多 (…)** 中查找。
- **切换 Dock 和菜单栏图标**。打开 **Chat → Dock Icon**，选择 **Apple** 或 **Bubbles**，Dock 和菜单栏图标会同步更新。

## 系统兼容性

微软官方 Teams 桌面客户端支持[最近三个 macOS 大版本](https://learn.microsoft.com/en-us/microsoftteams/teams-client-system-requirements)。TwinChat Alpha 1.43 的最低系统要求为 macOS 13.0。

| 设备或功能 | 测试情况 |
| --- | --- |
| Intel Mac，macOS 13 Ventura 或 14 Sonoma | 两个系统均有用户实测，确认基本功能可用 |
| 支持 Intel Mac 的更高版本 macOS | 预计可用，待实测 |
| macOS 12 Monterey 及更早版本 | 低于当前安装包的最低系统要求 |
| Apple 芯片 Mac | 当前仅提供 Intel x64 包，Rosetta 兼容性待验证 |
| 通话、会议和屏幕共享 | 真实音视频通话、入会、共享屏幕收发仍待验证 |

## 安装测试版

在本仓库的 [**Releases**](https://github.com/fengshiduo1983-droid/twinchat-for-mac/releases/tag/v1.43.0-alpha) 中找到 **Alpha 1.43** 预发布版，下载 `TwinChat-Alpha-1.43-x64.zip`。在终端运行以下命令，将结果与发布说明里的 SHA-256 校验值对照。

```sh
shasum -a 256 ~/Downloads/TwinChat-Alpha-1.43-x64.zip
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

构建完成后，本地签名的应用位于 `dist/Alpha-1.43/mac/TwinChat.app`。

## 反馈问题

请在 TwinChat 仓库的 Issues 中提交反馈，附上 Mac 型号、macOS 版本、TwinChat 版本和复现步骤。上传截图或日志前，请遮盖姓名、账号、聊天内容和会议链接。

## 项目来源与许可证

TwinChat 基于 Ismael Martinez 和其他贡献者开发的 [Teams for Linux 2.37.0](https://github.com/IsmaelMartinez/teams-for-linux/tree/8e0f331f4037175e1bc2ec99ac21fb97e8671748) 修改。主要改动包括适配 macOS 窗口管理、增加独立聊天窗口、默认启用上游已有的共享内容弹窗，以及增加可切换的 Dock 和菜单栏图标。

本修改版按 [GPL-3.0-or-later](LICENSE.md) 发布，保留原有版权和许可声明，按许可证条款提供且无担保。Microsoft Teams 是微软的商标。本版本由 TwinChat 社区独立发布，未经微软或上游维护团队背书。
