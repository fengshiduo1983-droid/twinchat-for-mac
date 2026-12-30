# Main App Window

Manages the primary BrowserWindow that hosts the Teams web interface.

## Components

- **[index.js](index.js)**: Entry point and window lifecycle management
- **[authRecovery.js](authRecovery.js)**: In-app auth recovery (`auth.reauthRecovery.enabled`): detection, per-surface state (root window or one profile view), the mid-call prompt and the clear-and-reload. See [Auth Recovery](#auth-recovery)
- **[browserWindowManager.js](browserWindowManager.js)**: Window creation, configuration, and event handling. Also inhibits the screen lock during calls: while `callRegistry` has any call, the Electron blocker is held, or in `WakeLockSentinel` mode every Teams surface is asked for a wake lock and the visible one holds it
- **[deepLinkRouter.js](deepLinkRouter.js)**: In-page routing for Teams deep links, on whichever webContents it is given
- **[deepLinkOpener.js](deepLinkOpener.js)**: Opens one deep link on one webContents: in-page route, else full navigation, else deferred while a call is active
- **[deepLinkTarget.js](deepLinkTarget.js)**: Which webContents external links open in: the root window, or the active profile's view when multi-account injects a getter
- **[mediaReports.js](mediaReports.js)**: Which window has the camera on or is sharing, so that what the secondary window had on ends when its page closes, crashes or reloads
- **[secondaryWindow.js](secondaryWindow.js)**: The opt-in second Teams window on the same session (`secondaryWindow.enabled`, [ADR-032](../../docs-site/docs/development/adr/032-secondary-window-for-calls.md)): lifecycle and which links open in it. `bindTeamsWindow` in `index.js` attaches the handlers both windows share
- **[callRegistry.js](callRegistry.js)**: Which renderers are in a call (a set of webContents ids; "a call is active" means non-empty)
- **[launchLinkHold.js](launchLinkHold.js)**: Holds the one link that arrives during startup, with its profile's id, for that profile's first load
- **[deferredDeepLink.js](deferredDeepLink.js)**: The one-slot holder for a link waiting out a call
- **[msalCookiePersistence.js](msalCookiePersistence.js)**: Promotes the `msal.cache.encryption` session cookie to a persistent one so sign-in survives restarts. Installed once per session on the root window and on every multi-account profile view (#3183)
- **[hiddenAuthWindow.js](hiddenAuthWindow.js)**: The hidden child window that carries the silent token refresh requests Teams makes from about:blank popups. Closes on first paint, a main-frame load failure, a rejected load or a 30 second timeout, cancels any download it starts, and logs only error codes, never the URL
- **[protocolLink.js](protocolLink.js)**: Protocol schemes the app registers, `web+msteams:` normalisation and resolving launch arguments to the URL to open

## Responsibilities

- Window state management (minimize, maximize, close)
- Web contents configuration and security settings
- Integration with Teams web interface
- Call event handling and screen sharing coordination
- Deep link handling for `msteams:` and `web+msteams:` protocol links and HTTPS Teams links.
  Teams' launcher page picks between the two schemes server side, so the app registers both
  and `resolveLaunchUrl` (behind `processArgs`) drops the `web+` prefix before matching.

## Incoming calls

`BrowserWindowManager` tracks the latest ringing renderer. A dismissal, call
connection, full navigation or destruction of that renderer ends the ring.
A different call ID ends the previous ring before the next one starts.
If either ID is missing, the new toast counts as an update, as it does when
Teams supplies more caller details for the same call. The ring expires 200
seconds after the last toast. Each end stops the configured command, hides
the toast and emits `teams-incoming-call-ended` for D-Bus and MQTT.

## Deep Link Routing

`onAppSecondInstance` navigates the window to a resolved deep link, which
replaces the document and cold-boots the SPA. Launcher links avoid that:
`deepLinkRouter` assigns the equivalent `#/l/...` or `#/meet/...` route to the main frame
instead, guarded by a check on the main frame (the configured origin, or any
known Teams host). The SPA rewrites the fragment or retitles the document when
it handles the route, and anything left unconsumed falls back to the full
navigation — except during a call, where the reload would end it: the link then
waits in `deferredDeepLink` for `teams-call-disconnected`, like a queued auth
recovery. That slot holds one link and the newest navigation wins: a later link
(however it ends up opening), any `did-navigate`, or a queued auth recovery
cancels it, up to the moment it opens. After an in-page route to a chat or a
message, `focusCompose` puts the caret in the compose box (best effort,
selector cascade, only once the view has stopped mutating so the caret never
lands in the chat being left, takes focus back from the highlighted message, backs
off when the user points elsewhere, types into another field or navigates with
the keyboard): the SPA opens the
conversation but leaves focus wherever it was.

### Which webContents a link opens in

Without multi-account, always the root window's webContents. With
`multiAccount.enabled`, `app/index.js` calls `setDeepLinkTarget(getControlWebContents)`
so a link opens in the **active profile's** webContents: the root window for
Profile 0, the profile's `WebContentsView` for any other. A getter that
answers null, a destroyed webContents or throws falls back to the root window.
This covers a second instance (`msteams:` / https links, browser redirector
extensions), the Join Meeting dialog and menu entry (see `app/menus`), and the
launch link at cold start.

- The target is resolved **once per link** and kept for the whole of
  `openDeepLink`, including a deferred release: switching profile while a link
  waits does not move it. If that webContents is destroyed by release time
  (the profile was removed) the link is dropped and a debug line (no URL) says
  so; it never falls back to another profile.
- The call deferral stays global: any active call holds a full-navigation
  fallback, even one in another profile. "Active" is `callRegistry`: each
  profile's call is its own entry, removed on that sender's disconnect, its own
  `did-navigate` or its destroy, so one profile hanging up does not release a
  link while another is still in a call. A `did-navigate` in the link's own
  target cancels the held link; the root window's `did-navigate` cancels it
  only if it is held for the root (and clears the root's call entry).
- The router's host check uses the Teams URL configured for the *target's*
  profile (`ProfileViewManager.getStartUrl`, via `setDeepLinkUrlResolver`), so a
  profile on another host (such as GovCloud) still routes in page. Without
  multi-account it is the global `url`.
- The user can switch profile while a link waits for a call or for the in-page
  probe (up to ~750 ms), so after the probe the opener rechecks that the link
  is still the newest and its target alive, then brings the target forward
  (`setDeepLinkActivator`, the notification-click activator; a no-op for the
  already-active profile) and focuses it right before the fallback load or the
  compose focus.
- Cold start and startup: with multi-account on, a link (the launch argument,
  or a second instance during startup) belongs to the profile selected for the
  argv it came from. While that profile's surface is not ready, `launchLinkHold`
  keeps it, one at most, with the profile's id: a newer link replaces it, a
  later `--profile-id` without a link changes only the visible profile, and a
  removed profile's link is dropped. Profile 0's becomes the root window's
  first load. Another profile's https link is handed to
  `ProfileViewManager.setLaunchUrl` as that view's first load, even if the view
  is in the background by then. That load goes
  through a per-view `ConnectionManager` (the root window's mechanism: waits for
  the network, treats the launcher's `ERR_ABORTED` redirect as success, retries
  a real failure on resume or `did-fail-load`, stopped when the view is
  destroyed, and dropped if a newer link opened in the view while it waited for the network: `noteDeepLink` bumps a per-view counter that the manager's `isStale` hook checks before loading); an ordinary profile start page is loaded once, without retry. The root window
  (Profile 0, hidden behind the view) starts on its usual page. With the flag
  off, nothing is held. If the views cannot be built (no
  main window), `releaseStartupHold` stops the hold so later links reach the
  root window.
- After a second-instance link the target's webContents is focused as well as
  the window, so typing after the link lands in the active profile.
- `--profile-id=<uuid>` (`profilesManager/profileIdArg.js`) switches profile
  before the link in the same argv is resolved: in `app/index.js` for a cold
  start, in `onAppSecondInstance` for a running app, outside the 5 s link
  cooldown. If multi-account is on and the flag names no profile, the link in
  that argv is dropped, at cold start and later, without starting the cooldown
  or disturbing a held link.

## Auth Recovery

`authRecovery.js` holds the opt-in in-app recovery (`auth.reauthRecovery.enabled`):
a trusted MSAL `InteractionRequired` signal clears the session's auth
localStorage keys and auth cookies and reloads it; a worker `UPR:` error only
feeds the login-popup correlation; during a call the user is asked instead
(sign in now, after the call, not now). `index.js` only wires it.

State is kept per **surface**: the root window (Profile 0, and the only
surface without multi-account) or one multi-account profile view. Cooldown,
failure-signal timestamp, popup dedupe, the mid-call prompt and the queued
recovery all belong to one surface, and recovery clears and reloads only that
surface's webContents and session.

- **Attribution.** The root window's and every profile view's
  `console-message` feed detection directly. The `window-error` and
  `unhandled-rejection` IPC handlers in `app/index.js` pass `event.sender`
  through `notifyRendererError`, mapped with `ProfileViewManager.resolveProfileId`.
  A popup belongs to the profile that opened it (it shares that profile's
  partition). A sender no profile owns (the switcher pill, a dialog, a popup
  of the root window before Profile 0 exists) is dropped, never credited to
  another profile. Without multi-account every renderer belongs to the root
  window, as before.
- **Calls.** `callRegistry.js` keeps the in-call senders; a surface is in a call
  when one of them (`activeIds()`) resolves to it. A call in profile A neither blocks profile
  B's silent recovery nor is ended by it; a recovery queued for "after the
  call" runs once no renderer of that surface is in a call, and a profile's
  own reload clears its call and its queued recovery. Without multi-account
  every call is registered against the root window (`callSender`), so the
  root's own navigation clears it, as with the old single flag. When it runs, it cancels
  a deep link held for the same surface (`cancelIfFor`); a link held for
  another profile still opens once no call is left.
- **A call that starts before a recovery runs.** Recovery runs after a delay
  (5 s after a signal or a call's end, the next tick after a banner click) and
  after an async clean, so the surface's call state is checked again before
  the clean and right before the reload. A new call gets the mid-call prompt
  instead, and a recovery already queued for "after the call" waits for that
  call too. Only "Sign in now" reloads during a call. As with `loadInWindow`,
  a rejected reload (ERR_ABORTED from a superseding navigation, or ERR_FAILED
  when the navigation lock cancels a redirect) is logged by code only and
  never reaches the process-wide unhandled-rejection handler.
- **Login popups.** The root window's about:blank and direct login popups
  (`onBeforeRequestHandler`, `onNewWindow`) correlate with and recover the
  root window. A profile view's direct login popup goes through
  `profileWindowOpenPolicy.js` and is taken only when that profile has a
  recent failure signal; it recovers that profile. A profile view's
  about:blank login popup is left alone: it opens as a real window the user
  can sign in from.
- **Persisted signal.** Only the root window persists its failure signal
  (`authRecovery.lastFailureSignalAt` in the settings store, unchanged).
  Profile views keep theirs in memory, since a popup they do not intercept
  still signs in inside the app. A removed profile, or a view that destroyed
  its own webContents, takes its state with it.
- **Auth state for the switcher (ADR-020).** Each surface's auth state
  (`ok` / `recovering` / `needs-sign-in`) is tracked while the feature is on:
  a recovery sets `recovering`, a committed navigation to a Microsoft
  sign-in page (or to a host in `auth.webLogin.extraHosts`) sets
  `needs-sign-in`, and the next Teams navigation (or the
  profile's own start URL) clears it back to `ok`. `index.js` exposes it via
  `setAuthRecoveryAuthStateListener`; with multi-account on,
  `ProfileViewManager.updateSwitcherAuthState` forwards it to the switcher
  pill, which marks the row and lights the pill dot for a hidden profile on
  the sign-in page. With `auth.reauthRecovery.enabled` off no state is
  tracked, and with multi-account off no listener is installed.
- **Mid-call prompt.** Parented to the root window; with multi-account it
  names the profile ("Teams needs you to sign in again to Work."). Profile
  names and ids are never logged; logs only carry `{ isRoot }` with
  multi-account on, and are unchanged without it.
- **Cookie hygiene (always on, #2296).** Expired auth cookies are cleaned from
  the root window's session before Teams loads, from each profile view's
  session as the view is created (`ProfileViewManager`'s trailing
  `onViewCreated` constructor argument; the first load does not wait for it,
  since Chromium never sends an expired cookie), and from every live session
  after a resume from sleep. The resume cleans run concurrently, and one that
  fails is logged by error code and does not stop the others.

### Mac Alpha 1

The signed test build enables Secondary Window by default for single-account use.
The Chat menu opens one shared secondary window. Open Current Chat tries the
selected row and main route. Open Copied Chat Link reads the clipboard only on
request and extracts a supported chat ID from a Teams message or chat link.
Both replace the secondary page unless it is in a call. Save drafts first.
The full Teams layout stays visible. Verify the recipient before sending.

Rebuild from the repository root after installing locked dependencies with
`npm ci` using the following command on Intel macOS.

```sh
node_modules/.bin/electron-builder --mac dir --x64 -c.mac.identity=- \
  -c.directories.output=dist/Alpha-1 -c.appId=local.sfeng.teamsmac.alpha \
  -c.productName="Teams for Mac Alpha 1" -c.extraMetadata.productName="Teams for Mac Alpha 1"
```

Alpha 1.1 keeps the Alpha 1 product name for session continuity. The main
window handles Cmd+Shift+O before Teams receives the key. Chat detection checks
visible compose controls and selected rows, including React conversation
properties. The copied-link action waits for Electron's async clipboard read.

### Mac Alpha 1.2

Cmd+Shift+O and Open Copied Chat Link share a dedicated compact chat window.
Cmd+Shift+2 keeps the separate full secondary window. These three surfaces
share the account session. The compact layout hides left navigation after the
target thread and visible composer are detected. If verification times out,
check the recipient manually. Links to people without an existing thread ID
and channel conversations are unsupported. Copied links may be plain text,
HTML, URI lists or bookmarks. Only the thread ID is used to construct a route.

For the signed test build add `-c.mac.icon=build/mac-alpha.png` and
`-c.buildVersion=2.37.0.2` and use `-c.directories.output=dist/Alpha-1.2`.

### Mac Alpha 1.3

The compact chat is a non-modal child of the main window. After thread
verification it hides the global title bar, preserving the conversation
header. Switching chats uses in-page routing. Closing a verified idle chat
hides it for up to three minutes for reuse. Quitting and active calls retain
the normal close handling. The full Secondary Window remains independent.

### Mac Alpha 1.4

After the main Teams account controls or composer appear, the app prepares
one hidden chat page per launch. It shares the session and expires after
three minutes if unused. A prepared page still follows Microsoft sign-in
policy. Open Copied Teams Link routes supported meeting invitations to the
full secondary window and chat links to the compact window. It does not
join calls automatically. Build with version 2.37.0.4 in dist/Alpha-1.4.

### Mac Alpha 1.5

Double-click a conversation in the main chat list to open a compact child.
Teams keeps its normal single-click navigation. The shortcut and copied chat
links use the same per-thread registry. An existing child is restored and
focused, including while its page is loading. Names are never used as keys.
The first chat uses the prepared shell if available. Each additional chat has
its own Teams renderer and shares the session. Closing keeps a verified idle
chat available for three minutes. Meeting links still use Secondary Window.
Build with version 2.37.0.5 in dist/Alpha-1.5.

### Mac Alpha 1.6

The first readiness probe runs after 100 ms. One unused Teams page stays
available while the app runs and is replenished after allocation. This costs
an extra renderer. Closed, previously used chats still expire after three
minutes. Reopening an existing chat raises it in its parent group without
enabling always-on-top. The Mac tray and the app logos on notification,
incoming call and Quick Chat panels use the Alpha icon. Sender avatars and
custom tray overrides remain separate. Build version 2.37.0.6 in dist/Alpha-1.6.

### Mac Alpha 1.7

A saved chat window geometry file lets the spare start on the first committed
Teams document, before the app shell has rendered. It does not establish
authentication. New installs still wait for Teams controls. The refill delay
is 250 ms. The macOS menu bar icon uses 20 points. Legacy app icon PNGs and
packaging sizes use the same artwork. Build 2.37.0.7 in dist/Alpha-1.7.

### Mac Alpha 1.8

Scheme C waits for account controls before preparing the first spare, then
replenishes it after 250 ms. Dock activation restores the root even with
children present. Only the 20-point menu bar image is a monochrome template.
The Mac builder uses the prebuilt mac-alpha.icns in package.json. Do not
override it with the PNG flag from earlier builds. Use macOS iconutil with
the 16, 32, 128, 256 and 512 point PNGs and their double-resolution variants
when replacing the artwork. Build version 2.37.0.8 in dist/Alpha-1.8.

### Mac Alpha 1.9

The Mac test build uses a separate macOS window per chat by default. Open
the current chat from Chat or double-click a chat row. Repeating the action
restores and raises the existing window. The main Teams page owns the React
roots, so reloading it closes its chat windows. Their last normal geometry is
shared in mac-chat-bounds.json. No thread identifiers are written there.

macNativeChat.js grants one named about:blank popup per pending request from
the main page. The child uses opener-matched preferences and the same navigation
lock as meeting pop-outs. mountMacChat.js finds the selected thread component
in the running Teams React tree and reuses its providers. Each copy gets an
independent root, Suspense and error boundary. These are undocumented Teams
internals. The chat must match before the window is shown. If a matching
component cannot mount, including a copied link to a non-selected conversation,
the app opens the previous full Teams chat window on demand. No idle page is
preloaded. Meeting links continue to use Secondary Window.

Build for Intel Macs with the existing locked dependencies and local ad-hoc
signing. Preserve both product names for the Mac defaults and session path.

```sh
node node_modules/electron-builder/cli.js --mac dir --x64 \
  -c.directories.output=dist/Alpha-1.9 -c.productName="Teams for Mac Alpha 1" \
  -c.extraMetadata.productName="Teams for Mac Alpha 1" \
  -c.appId=local.sfeng.teamsmac.alpha -c.buildVersion=2.37.0.9 \
  -c.npmRebuild=false -c.mac.identity=- -c.mac.hardenedRuntime=true -c.mac.notarize=false
```

Quit the running build before opening the other version. The original
Alpha 1.8 archive remains in dist/Alpha-1.8.

### Mac Alpha 1.10

Independent chats use a compact draggable caption, a separate native Teams
header and the existing message and compose components. The header has its own
React error and Suspense boundaries. Its thread must match the editor before
mounting. A text heading remains available when Teams changes its header API.
The window menu focuses the editor or closes the window. Teams controls depend
on the conversation type and account permissions.

macChat.css is injected only in the popup document. New windows default to
768 × 864 points and save their geometry separately in mac-chat-bounds-v2.json.
Use the Alpha 1.9 build command with dist/Alpha-1.10 and 2.37.0.10.

### Mac Alpha 1.11

The popup conversation is a named CSS size container like the Teams main
slot. Keep the message, avatar and composer layout under Teams' container
queries. The same chat-pane-item marker occurs on nested avatar wrappers.
Adding row padding there can overlap images or text. Copy outgoing bubble
colors from the selected pane at mount time. Only the first rendered line of
the chat title belongs in the macOS caption.

Build as for Alpha 1.9 with dist/Alpha-1.11 and 2.37.0.11.

### Mac Alpha 1.12

The Mac Alpha build enables media.meetingPopout.sharedContent unless an
explicit setting overrides it. When someone presents in a meeting, choose
Pop out in the shared content controls (under More at narrow widths). Closing
that window returns the content to the meeting. The meeting stays in its
original window. This does not start broadcasting or automatically open
a window. Use --media.meetingPopout.sharedContent=false to opt out.
The existing call monitor and independent chat windows keep their own
window policies. Build as for Alpha 1.9 with dist/Alpha-1.12 and 2.37.0.12.

### TwinChat Alpha 1.15

Build the Intel test app with `npm run pack:twinchat`. **Chat → Window
Animation** saves Off, Subtle (default), or Smooth for subsequent transitions.
Subtle fades the window and scales the chat from 98%. Smooth adds a 5px
rise and scales from 97%. Reduce Motion keeps just the fades. Reactivating
a chat cancels its pending fade and brings the editor forward. All modes
share the same thread checks and early editor readiness checks.

### TwinChat Alpha 1.16

The hidden popup checks thread identity and waits for 65 ms of stable
content, layout and scrolling before showing. Missing message markers get
240 ms of grace. Live updates can delay presentation by up to 650 ms after
editor readiness, within the existing five-second mount deadline. The
thread guard remains active. Subtle and Smooth fade the entire window
over 140 and 180 ms respectively without transforming the conversation.
Off skips animation but still waits for the same readiness checks.

### TwinChat Alpha 1.17

Stable short chats wait 32 ms. Growing lists and history extending above
the conversation wait 96 ms. For the first 1.6 seconds, a visible final
row anchors prepends in the scroll container. Direct interaction stops
tracking immediately. Subtle opens in 110 ms. Smooth and Off are unchanged.

### TwinChat Alpha 1.18

A matching editor and fully laid out short conversation can bypass the
quiet timer when fonts are ready and the source row count is met. Longer
or growing conversations retain the 1.17 checks and history anchor.
Double-clicking an identified chat briefly highlights its edge unless
motion is off or reduced. Subtle opens from 75% opacity in 80 ms and
Smooth from 50% in 130 ms. Neither changes message geometry.

### TwinChat Alpha 1.19

The named popup opens before Teams finishes selecting the conversation.
A draggable light gray cover protects the initial layout. Off, Subtle and
Smooth control the opening transition only. The host restores full opacity
before enabling the verified chat and removing the cover in one operation.
Closing during loading cancels the request without opening a fallback.

### TwinChat Alpha 1.20

The window shows immediately after native positioning, using the same
light gray as the loading cover. The chat list uses Teams' selection
feedback. The cover stays until the conversation passes its layout checks.

### TwinChat Alpha 1.21

Adapted from [Teams for Linux #3420](https://github.com/IsmaelMartinez/teams-for-linux/pull/3420)
by schummar (8c0cb352). TwinChat enables both pop-out controls by default.
Click Meeting during a call to move the meeting view into its own window and
use the main window for chats. Closing the window requests a return to the
meeting. Use Leave to disconnect. To disable only the meeting button, pass
`--media.meetingPopout.meeting=false`.

### TwinChat Alpha 1.22

TwinChat automatically opens the meeting window when Teams exposes the active
call, its toolbar and a previous view. Closing it restores the meeting to the
main window. Use Meeting to reopen it manually. Leaving and joining again
rearms automatic opening. Shared content retains its separate Pop out control.

### TwinChat Alpha 1.23

The automatic opening flag travels inside media.meetingPopout through
toRendererConfig. The trigger requires the in-call toolbar and active call,
so the pre-join device setup stays in the main window.

### TwinChat Alpha 1.24

Calendar > Meet now opens a dedicated secondary Teams page on the same session.
Only the calendar action is replayed. The user chooses devices and presses
Join now. The dedicated page keeps the meeting and invitation dialog together,
disables the whole-call pop-out there and retains shared-content pop-out.
Cancel or Leave closes that page after its call controls disappear. Other
meeting entry points retain the Alpha 1.23 flow.

### TwinChat Alpha 1.25 (experimental)

Calendar Meet now opens a same-origin blank window using the meeting frame
prefix. macMeetNow reads the current React runtime, mounts a device panel
with its provider values, then releases the root before Teams takes the
same window for the call. The original page handles the calendar action.
If the panel cannot mount, continue in the original Teams page. Verify
device selection, cancellation, invitation cleanup and Leave in a live call.

### TwinChat Alpha 1.26

On personal Teams, Calendar > Meet now presents a choice before the device
panel. Follow the newly displayed Start meeting action once. Join now remains
a user action. The main page can show an invitation in a plain container;
identify it by its new heading and Copy meeting link control before closing it.

### TwinChat Alpha 1.27

Calendar > Meet now keeps the native meeting name and link choices. Start
meeting opens a shared-runtime prejoin window. The main view returns to
Calendar and can change before Join now. At join, reacquire the current
Meet now command, check the name and media controls, then reuse the same
window for Teams' meeting popout. The main view may pause during handoff.
Verify the invitation appears only in the popup and that Chat and Calendar
remain accessible. Closing an active Meet now window asks for confirmation.
Test both Stay and Leave, direct hangup, and cancellation before joining.

### TwinChat Alpha 1.29

macCalendarMeeting owns a sandboxed BrowserWindow with the root Teams session
and a separate renderer. macMeetingPage runs in an isolated world inside
that window. It keeps the meeting toolbar and stage together, with the
original Teams invitation dialog and contact list untouched in that window. The macOS close guard confirms
leaving a live call. Direct Leave and preview cancellation dispose of the
window. Alpha 1.33 watches for removal of the hangup control after Leave and closes immediately.
It loads a hidden renderer only while the name dialog is open.
Start meeting reveals it immediately and authorizes device preview. An AppKit
cover shows NSProgressIndicator after 300 ms if still waiting. Dismissing
the name dialog discards pending work. The Intel Mac build uses clang before signing. A temporary observer
advances setup as controls mount and disconnects at preview.
No chat window or scheduled-meeting routing is involved in this flow.

### TwinChat link test build

The link test build keeps the main window on its current Teams page. When the
user clicks **Start meeting**, `macMeetNow` clicks Teams' own **Get a link to
share** action in the same dialog, waits for the meeting link input (about
600 ms on personal Teams), closes the dialog, and sends the link to
`macCalendarMeeting`. The independent meeting window loads that link directly
with the default Teams page; no navigation to Calendar and no automatic Meet
now / Start meeting clicks happen in a second renderer. A user-clicked
**Get a link** keeps Teams' default dialog behavior and does not open the
meeting window. If the user has already generated the link manually, clicking
**Start meeting** in the link dialog reuses that existing link without clicking
Get a link again. If the link cannot be obtained, the dialog remains open so
the user can use Get a link as the fallback. `macMeetingLinkPage` hides only the Teams outer navigation, title bar and
outer frame with CSS (keeping the app bar and meeting panels such as the
invite dialog), and only observes Leave and prejoin Cancel so the window closes
after exiting; meeting content keeps Teams' default behavior.
