# TwinChat Alpha 1.35 for Intel Mac

[简体中文](RELEASE.zh-CN.md) · [Installation guide](README.md)

TwinChat was built for Intel Mac users who can no longer install the current Microsoft Teams desktop app on **macOS 13 Ventura**. It runs Teams on the web and lets you keep several conversations open side by side.

## Independent meetings in Alpha 1.35

- **Cancel closes the preview faster.** Click **Cancel** and the meeting window closes as soon as Teams exits the preview.
- **Background filters are visible again.** Turn on the camera and choose **Background filters** to browse thumbnails in the Teams side panel.
- **Meet now uses the Teams dialog.** Teams controls its position and behavior, which may vary between personal and work accounts.
- Choose **Meet now** in Calendar. TwinChat loads the meeting in the background while you enter its name. **Start meeting** opens a separate window with a macOS spinner if setup takes longer than 300 ms.
- Check your devices, choose **Join now** and invite people using the Teams contact list in that window. You can keep using Chat and Calendar in the main window.
- After **Leave**, TwinChat closes the window when Teams removes the hangup button. The red window button asks for confirmation during a call.

## What does TwinChat add to the Teams PWA?

- **Double-click to open a chat window.** Open a direct or group chat with just the conversation and its controls.
- **Work in several chats at once.** Keep two chats side by side while browsing a third in the main window. Each pop-out keeps its own messages and draft.
- **Bring a chat back to the front.** Double-click the same conversation again to focus its existing window.
- **Jump to a conversation.** Press **⌘⇧O** to pop out the current chat or **⌘⇧2** for a second full window. Copy a message link and choose **Chat → Open Copied Teams Link** to open its chat.
- **Run without installing Chrome or Edge.** TwinChat includes its own browser engine and shares your Teams sign-in across windows.

## Window animation and Mac desktop features

- **Choose how windows open.** Under **Chat → Window Animation**, choose **Off** for an instant opening, **Subtle** for a light fade (default, up to 80 ms), or **Smooth** for a gentler fade (up to 130 ms). TwinChat saves your choice.
- **See the window as soon as it opens.** Only the light gray loading window fades in. Messages and the composer appear together at full opacity. TwinChat holds your reading position as earlier messages load.
- **Move shared content to a second display.** Choose **Pop out** on the meeting’s sharing toolbar to keep participants visible in the meeting window. On narrow windows, look under **More (…)**.
- **Switch Dock and menu bar icons together.** Choose **Apple** or **Bubbles** under **Chat → Dock Icon**.

## Download and verify

Choose **TwinChat-Alpha-1.35-x64.zip** under Assets for an Intel Mac with macOS 13.0 or later. Basic use has been confirmed on Ventura and Sonoma. Later Intel-compatible releases and Apple silicon with Rosetta await testing.

```sh
shasum -a 256 ~/Downloads/TwinChat-Alpha-1.35-x64.zip
```

Expected SHA-256

```text
b58180b84474407d70593f6b6f23f93fd337eb3b18a5219b06710769680efa87
```

Quit the old app with **⌘Q**, extract the ZIP, and move **TwinChat.app** to Applications. This ad-hoc signed preview has no Apple notarization. macOS may block launch.

## What to test

- Open two different chats and switch conversations in the main window. Check that each chat keeps its own conversation and draft.
- Choose **Bubbles**, quit with **⌘Q**, then reopen TwinChat. Check the Dock and menu bar icons.
- When someone shares a screen, choose **Pop out** to move the shared view into its own window. Close it to return the view to the meeting. The meeting stays in its original window.

Local signature and ZIP checks passed. Unit tests passed in 2,254 cases with 3 skipped. With a simulated camera, the preview showed 37 background images and closed 119 ms after Cancel in one local test. Live calling, meetings and screen sharing still need testing.

## Source and license

TwinChat is an independent modification of [Teams for Linux 2.37.0](https://github.com/IsmaelMartinez/teams-for-linux/tree/8e0f331f4037175e1bc2ec99ac21fb97e8671748) by Ismael Martinez and contributors. This fork adds independent macOS chats and meetings, enables the upstream shared-content pop-out by default and changes the app identity and icons. Modified on 2026-12-29.

Distributed under [GPL-3.0-or-later](LICENSE.md) without warranty, retaining upstream copyright and license notices. The matching source and build scripts are in **Source code (zip)** and **Source code (tar.gz)** under Assets. Microsoft Teams is a Microsoft trademark. This preview is maintained independently of Microsoft and the upstream project.
