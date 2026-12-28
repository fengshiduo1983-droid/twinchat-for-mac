# TwinChat Alpha 1.20 for Intel Mac

[简体中文](RELEASE.zh-CN.md) · [Installation guide](README.md)

TwinChat brings familiar desktop controls to Teams on the web for Intel Mac users who can no longer run the official Teams desktop client on macOS Ventura. Double-click a chat to open it in its own window, keep conversations side by side and double-click again to return to an open chat.

## Highlights

- Double-click a conversation to bring up a light gray window while the chat loads.
- Messages and the composer appear together. The window holds your place as older messages arrive.
- Choose Off, Subtle or Smooth under **Chat → Window Animation**.

## Download and verify

Choose **TwinChat-Alpha-1.20-x64.zip** under Assets for an Intel Mac with macOS 13.0 or later. Basic use has been confirmed on Ventura and Sonoma. Later Intel-compatible releases and Apple silicon with Rosetta await testing.

```sh
shasum -a 256 ~/Downloads/TwinChat-Alpha-1.20-x64.zip
```

Expected SHA-256

```text
de4c3503e33968f2de9e9cfbd4b8fecc3b1c567b0813db61ed32436f6f595cf5
```

Quit the old app with **⌘Q**, extract the ZIP, and move **TwinChat.app** to Applications. This ad-hoc signed preview has no Apple notarization. macOS may block launch.

## What to test

- Open two different chats and switch conversations in the main window. Check that each chat keeps its own conversation and draft.
- Choose **Bubbles**, quit with **⌘Q**, then reopen TwinChat. Check the Dock and menu bar icons.
- When someone shares a screen, choose **Pop out** to move the shared view into its own window. Close it to return the view to the meeting. The meeting stays in its original window.

Local signature and ZIP checks passed. Unit tests passed in 2,226 cases with 3 skipped. Live calling, meetings and screen sharing still need testing.

## Source and license

TwinChat is an independent modification of [Teams for Linux 2.37.0](https://github.com/IsmaelMartinez/teams-for-linux/tree/8e0f331f4037175e1bc2ec99ac21fb97e8671748) by Ismael Martinez and contributors. This fork adds independent macOS chats, enables the upstream shared-content pop-out by default and changes the app identity and icons. Modified on 2026-12-28.

Distributed under [GPL-3.0-or-later](LICENSE.md) without warranty, retaining upstream copyright and license notices. The matching source and build scripts are in **Source code (zip)** and **Source code (tar.gz)** under Assets. Microsoft Teams is a Microsoft trademark. This preview is maintained independently of Microsoft and the upstream project.
