# TwinChat

[简体中文](README.zh-CN.md) · [Alpha 1.43 release notes](RELEASE.md)

TwinChat was built for Intel Mac users who can no longer install the current Microsoft Teams desktop app on **macOS 13 Ventura**. It runs Teams on the web and lets you keep several conversations open side by side.

## Independent meetings in Alpha 1.43

- **Meetings open directly from the Teams meeting link.** Choose **Meet now** in Calendar, enter a name and click **Start meeting**. TwinChat gets the meeting link in the background using Teams' own Get a link action and opens it in a separate window, skipping a second Teams calendar load.
- **The main window stays on the current page.** Chat and Calendar remain unchanged while the meeting opens and runs in its own window.
- **Default Teams meeting page.** The meeting window loads the meeting link with the default Teams page and hides only the outer Teams navigation, title/search bar and frame; meeting controls and panels keep their default behavior.
- **No loading flash.** The meeting window appears only after the Teams prejoin page is ready.
- **Manual Get a link works as usual.** Clicking **Get a link** keeps Teams' default dialog behavior. If a link was already generated, **Start meeting** reuses it without clicking Get a link again.
- **Leaving closes the window.** Choose **Leave** or **Cancel** and the meeting window closes. The red window button asks for confirmation during a call.
- In the link flow Teams does not automatically open the **Invite people to join you** dialog; use the People / invite entry inside the meeting when you need it.

## What does TwinChat add to the Teams PWA?

- **Double-click to open a chat window.** Open a direct or group chat with just the conversation and its controls.
- **Work in several chats at once.** Keep two chats side by side while browsing a third in the main window. Each pop-out keeps its own messages and draft.
- **Bring a chat back to the front.** Double-click the same conversation again to focus its existing window.
- **Jump to a conversation.** Press **⌘⇧O** to pop out the current chat or **⌘⇧2** for a second full window. Copy a message link and choose **Chat → Open Copied Teams Link** to open its chat.
- **Run without installing Chrome or Edge.** TwinChat includes its own browser engine and shares your Teams sign-in across windows.

## Window animation and Mac desktop features

- **Choose how windows open.** Under **Chat → Window Animation**, choose **Off** for an instant opening, **Subtle** for a light fade (default, up to 80 ms), or **Smooth** for a gentler fade (up to 130 ms). TwinChat saves your choice.
- **Move shared content to a second display.** Choose **Pop out** on the meeting’s sharing toolbar to keep participants visible in the meeting window. On narrow windows, look under **More (…)**.
- **Switch Dock and menu bar icons together.** Choose **Apple** or **Bubbles** under **Chat → Dock Icon**.

## Compatibility

Microsoft supports the [three most recent major macOS versions](https://learn.microsoft.com/en-us/microsoftteams/teams-client-system-requirements) for its desktop client. TwinChat Alpha 1.43 requires macOS 13.0 or later.

| Mac or feature | Status |
| --- | --- |
| Intel Mac running macOS 13 Ventura or 14 Sonoma | Basic use confirmed on both systems |
| Later macOS versions on compatible Intel Macs | Expected to work, pending testing |
| macOS 12 Monterey and earlier | Below the minimum for this build |
| Apple silicon | Intel x64 package only. Rosetta compatibility unverified |
| Calls, meetings and screen sharing | Live audio, video and two-way sharing still need testing |

## Install the preview

Open [**Releases**](https://github.com/fengshiduo1983-droid/twinchat-for-mac/releases/tag/v1.43.0-alpha) in this repository and choose the **Alpha 1.43** pre-release. Download `TwinChat-Alpha-1.43-x64.zip` and compare its checksum with the one in the release notes.

```sh
shasum -a 256 ~/Downloads/TwinChat-Alpha-1.43-x64.zip
```

Quit the earlier Alpha app with **⌘Q**, unzip the download, and drag **TwinChat.app** into Applications. Open TwinChat and sign in. The new app name uses a separate profile, so you may need to sign in again.

This preview uses a local ad-hoc signature and has no Apple notarization. macOS may block the first launch. If your organization manages your Mac, follow its software policy.

## Useful controls

| Action | How to use it |
| --- | --- |
| View someone’s shared screen separately | Choose **Pop out** in the meeting’s shared-content controls. Look under **More (…)** in a narrow window |
| Switch icons | Choose **Chat → Dock Icon → Apple** or **Bubbles**. The Dock and monochrome menu bar icon update together |

## Build from source

Use an Intel Mac with Xcode Command Line Tools, Node.js 24.15.0 or later in the 24.x line, and npm. From the repository root at the revision matching the release, run the following commands.

```sh
npm ci
npm run pack:twinchat
```

The second command creates a locally signed app at `dist/Alpha-1.43/mac/TwinChat.app`.

## Feedback

Report TwinChat issues in this repository. Include your Mac model, macOS version, TwinChat version and steps to reproduce. Remove names, account details, chat messages and meeting links from screenshots and logs.

## Credits and license

Based on [Teams for Linux 2.37.0](https://github.com/IsmaelMartinez/teams-for-linux/tree/8e0f331f4037175e1bc2ec99ac21fb97e8671748) by Ismael Martinez and contributors. This fork adapts macOS window management, adds independent chats, enables the upstream shared-content pop-out by default and adds selectable Dock and menu bar icons.

TwinChat is distributed under [GPL-3.0-or-later](LICENSE.md), without warranty. Original copyright and license notices apply. Microsoft Teams is a trademark of Microsoft. Microsoft and the upstream maintainers do not publish or endorse this build.
