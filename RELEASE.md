# TwinChat Alpha 1.43 for Intel Mac

[简体中文](RELEASE.zh-CN.md) · [Installation guide](README.md)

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
- **See the window as soon as it opens.** Only the light gray loading window fades in. Messages and the composer appear together at full opacity. TwinChat holds your reading position as earlier messages load.
- **Move shared content to a second display.** Choose **Pop out** on the meeting’s sharing toolbar to keep participants visible in the meeting window. On narrow windows, look under **More (…)**.
- **Switch Dock and menu bar icons together.** Choose **Apple** or **Bubbles** under **Chat → Dock Icon**.

## Download and verify

Choose **TwinChat-Alpha-1.43-x64.zip** under Assets for an Intel Mac with macOS 13.0 or later. Basic use has been confirmed on Ventura and Sonoma. Later Intel-compatible releases and Apple silicon with Rosetta await testing.

```sh
shasum -a 256 ~/Downloads/TwinChat-Alpha-1.43-x64.zip
```

Expected SHA-256

```text
ea033d5268904aac2521ad1f147f782db139775a2ba48f059aaf245463c4b693
```

Quit the old app with **⌘Q**, extract the ZIP, and move **TwinChat.app** to Applications. This ad-hoc signed preview has no Apple notarization. macOS may block launch.

## What to test

- Choose **Meet now**, type a meeting name and click **Start meeting**. The separate meeting window should appear directly at the Teams prejoin page, without loading Calendar twice or flashing another page.
- Click **Get a link** manually and check that the Teams dialog stays open with the link. Clicking **Start meeting** from that link dialog should reuse the existing link.
- Check devices and background filters, click **Join now**, then choose **Leave**; the meeting window should close and the main window should keep its page. Cancel from prejoin should also close the window.
- The link flow does not auto-open the **Invite people to join you** dialog; open People / invite inside the meeting when needed.

Meeting-related unit tests and ESLint passed. Local integration probes verified the background Get a link flow, direct link loading, Join/Leave cleanup and main-window preservation. Live audio/video calls, meetings and screen sharing still need testing.

## Source and license

TwinChat is an independent modification of [Teams for Linux 2.37.0](https://github.com/IsmaelMartinez/teams-for-linux/tree/8e0f331f4037175e1bc2ec99ac21fb97e8671748) by Ismael Martinez and contributors. This fork adds independent macOS chats and meetings, enables the upstream shared-content pop-out by default and changes the app identity and icons. Modified on 2026-12-30.

Distributed under [GPL-3.0-or-later](LICENSE.md) without warranty, retaining upstream copyright and license notices. The matching source and build scripts are in **Source code (zip)** and **Source code (tar.gz)** under Assets. Microsoft Teams is a Microsoft trademark. This preview is maintained independently of Microsoft and the upstream project.
