# TwinChat Alpha 1.20 · Intel Mac 测试版

[English](RELEASE.md) · [安装指南](README.zh-CN.md)

TwinChat 面向仍在使用 macOS Ventura、已无法使用微软官方 Teams 桌面客户端的 Intel Mac 用户。它基于 Teams 网页版，尽量还原官方客户端的操作体验。双击单聊或群聊即可打开独立窗口，多个会话可并排查看，再次双击即可切回已有窗口。

## 本版亮点

- 双击聊天后，浅灰色窗口先出现，消息和输入框就绪后一起显示。
- 补入历史消息时保持阅读位置。滚动或输入后由你控制位置。
- 在 **Chat → Window Animation** 选择 Off、Subtle 或 Smooth。

## 下载与校验

请在本次发布的 Assets 中下载 **TwinChat-Alpha-1.20-x64.zip**。安装包适用于运行 macOS 13.0 及以上系统的 Intel Mac。Ventura 和 Sonoma 已实测基本功能。更高版本的 macOS 以及 Apple 芯片 Mac 上的 Rosetta 运行效果仍待验证。

在终端运行以下命令。

```sh
shasum -a 256 ~/Downloads/TwinChat-Alpha-1.20-x64.zip
```

请核对 SHA-256 校验值。

```text
de4c3503e33968f2de9e9cfbd4b8fecc3b1c567b0813db61ed32436f6f595cf5
```

按 **⌘Q** 退出旧版，解压后将 **TwinChat.app** 拖入「应用程序」。本测试版使用本地临时签名，未经 Apple 公证，macOS 可能拦截首次启动。

## 欢迎重点测试

- 同时打开两个聊天窗口，再切换主窗口的会话。确认每个独立窗口都保留各自的聊天内容和草稿。
- 选择 **Bubbles**，按 **⌘Q** 完全退出，重新打开后检查 Dock 和顶部菜单栏图标。
- 对方共享屏幕时，点击 **Pop out** 将共享画面单独弹出。关闭弹窗后，画面应回到原会议窗口，会议继续进行。

本地签名及 ZIP 校验通过。单元测试 2,226 项通过，3 项跳过。通话、会议和屏幕共享仍需实测。

## 项目来源与许可证

TwinChat 基于 Ismael Martinez 和其他贡献者开发的 [Teams for Linux 2.37.0](https://github.com/IsmaelMartinez/teams-for-linux/tree/8e0f331f4037175e1bc2ec99ac21fb97e8671748) 修改。本项目为 macOS 增加独立聊天窗口，默认启用了上游已有的会议共享内容弹窗，并调整了应用名称和图标。本版修改日期为 2026 年 12 月 28 日。

本修改版按 [GPL-3.0-or-later](LICENSE.md) 发布，保留上游版权和许可声明，按许可证条款提供且无担保。可从本次发布的 Assets 下载 **Source code (zip)** 或 **Source code (tar.gz)**，获取对应的源码和构建脚本。Microsoft Teams 是微软的商标。本项目由社区独立维护，与微软及上游维护团队无隶属关系。
