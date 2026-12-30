# TwinChat Alpha 1.43 · Intel Mac 测试版

[English](RELEASE.md) · [安装指南](README.zh-CN.md)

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
- **打开窗口时先看到反馈**。双击后先显示浅灰色窗口。动画只作用于加载中的空窗口，消息和输入框就绪后一起清晰显示。补入较早的消息时，窗口会尽量保持阅读位置。
- **单独查看会议共享画面**。在会议中点击共享工具栏的 **Pop out**，可以把共享内容移到另一块显示器上，同时在原窗口查看参会者。窗口较窄时可在 **更多 (…)** 中查找。
- **切换 Dock 和菜单栏图标**。打开 **Chat → Dock Icon**，选择 **Apple** 或 **Bubbles**，Dock 和菜单栏图标会同步更新。

## 下载与校验

请在本次发布的 Assets 中下载 **TwinChat-Alpha-1.43-x64.zip**。安装包适用于运行 macOS 13.0 及以上系统的 Intel Mac。Ventura 和 Sonoma 已实测基本功能。更高版本的 macOS 以及 Apple 芯片 Mac 上的 Rosetta 运行效果仍待验证。

在终端运行以下命令。

```sh
shasum -a 256 ~/Downloads/TwinChat-Alpha-1.43-x64.zip
```

请核对 SHA-256 校验值。

```text
ea033d5268904aac2521ad1f147f782db139775a2ba48f059aaf245463c4b693
```

按 **⌘Q** 退出旧版，解压后将 **TwinChat.app** 拖入「应用程序」。本测试版使用本地临时签名，未经 Apple 公证，macOS 可能拦截首次启动。

## 欢迎重点测试

- 点击 **Meet now**，输入会议名称后点击 **Start meeting**。独立会议窗口应直接显示 Teams 预入会页面，不重复加载日历，也不闪过其他页面。
- 手动点击 **Get a link**，确认 Teams 弹窗保持默认行为并显示链接；随后在链接弹窗中点击 **Start meeting**，应直接复用已有链接。
- 检查设备和背景选项，点击 **Join now**，然后点击 **Leave**，会议窗口应关闭，主窗口保持原页面；在预入会页面点击 **Cancel** 也应及时关闭窗口。
- 链接流程不会自动弹出 **Invite people to join you** 对话框；需要邀请时从会议内的 People / 邀请入口打开。

本版会议相关单元测试与 ESLint 通过。本地集成探针验证了后台获取链接、直接加载链接、Join/Leave 清理和主窗口保持。实际音视频通话、会议和屏幕共享仍需实测。

## 项目来源与许可证

TwinChat 基于 Ismael Martinez 和其他贡献者开发的 [Teams for Linux 2.37.0](https://github.com/IsmaelMartinez/teams-for-linux/tree/8e0f331f4037175e1bc2ec99ac21fb97e8671748) 修改。本项目为 macOS 增加独立聊天和会议窗口，默认启用了上游已有的会议共享内容弹窗，并调整了应用名称和图标。本版修改日期为 2026 年 12 月 30 日。

本修改版按 [GPL-3.0-or-later](LICENSE.md) 发布，保留上游版权和许可声明，按许可证条款提供且无担保。可从本次发布的 Assets 下载 **Source code (zip)** 或 **Source code (tar.gz)**，获取对应的源码和构建脚本。Microsoft Teams 是微软的商标。本项目由社区独立维护，与微软及上游维护团队无隶属关系。
