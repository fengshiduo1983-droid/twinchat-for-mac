# TwinChat

[简体中文](README.zh-CN.md) · [Alpha 1.20 release notes](RELEASE.md)

TwinChat is for people who still use **macOS 13 Ventura** on an Intel Mac and can no longer run the official Microsoft Teams desktop client. It brings familiar desktop interactions to Teams on the web, especially opening chats side by side and switching between them.

TwinChat is an unofficial fork of [Teams for Linux](https://github.com/IsmaelMartinez/teams-for-linux), maintained independently of Microsoft and the upstream project.

## What does TwinChat add to the Teams PWA experience?

[Microsoft lists chat pop-outs as a limitation of Teams on the web](https://learn.microsoft.com/en-us/microsoftteams/new-teams-web). TwinChat adds these conveniences on Mac.

- **Double-click to open a chat.** A direct or group conversation opens in a dedicated window with its own messages and composer.
- **Work side by side.** Keep two conversations visible while you browse a third in the main window.
- **Find an open chat.** Double-click the same conversation again to bring its existing window to the front.
- **Use Mac shortcuts.** Press **⌘⇧O** to open the current chat or **⌘⇧2** for a second full Teams window.
- **Open a message link.** Copy a link from a direct or group chat and choose **Chat → Open Copied Teams Link** to open the conversation.
- **Run independently.** TwinChat bundles Electron and reuses your signed-in Teams session across chat windows. You can run it without installing Chrome or Edge.

## Compatibility

Microsoft supports the [three most recent major macOS versions](https://learn.microsoft.com/en-us/microsoftteams/teams-client-system-requirements) for its desktop client. TwinChat Alpha 1.20 requires macOS 13.0 or later.

| Mac or feature | Status |
| --- | --- |
| Intel Mac running macOS 13 Ventura or 14 Sonoma | Basic use confirmed on both systems |
| Later macOS versions on compatible Intel Macs | Expected to work, pending testing |
| macOS 12 Monterey and earlier | Below the minimum for this build |
| Apple silicon | Intel x64 package only. Rosetta compatibility unverified |
| Calls, meetings and screen sharing | Live audio, video and two-way sharing still need testing |

## Install the preview

Open **Releases** in this repository and choose the **Alpha 1.20** pre-release. Download `TwinChat-Alpha-1.20-x64.zip` and compare its checksum with the one in the release notes.

```sh
shasum -a 256 ~/Downloads/TwinChat-Alpha-1.20-x64.zip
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

The second command creates a locally signed app at `dist/Alpha-1.20/mac/TwinChat.app`.

## Feedback

Report TwinChat issues in this repository. Include your Mac model, macOS version, TwinChat version and steps to reproduce. Remove names, account details, chat messages and meeting links from screenshots and logs.

## Credits and license

Based on [Teams for Linux 2.37.0](https://github.com/IsmaelMartinez/teams-for-linux/tree/8e0f331f4037175e1bc2ec99ac21fb97e8671748) by Ismael Martinez and contributors. This fork adapts macOS window management, adds independent chats, enables the upstream shared-content pop-out by default and adds selectable Dock and menu bar icons.

TwinChat is distributed under [GPL-3.0-or-later](LICENSE.md), without warranty. Original copyright and license notices apply. Microsoft Teams is a trademark of Microsoft. Microsoft and the upstream maintainers do not publish or endorse this build.
