# Audio Dial (Stream Deck plugin)

Stream Deck + dial action "Output Switch" (plugin UUID `com.shibiko.audiodial`, action
`com.shibiko.audiodial.output-switch`). Turn = volume of the current default device (3% per tick, turning up
unmutes), press = toggle mute, tap the screen = switch the Windows default playback device between A and B (all
roles). The dial matches Elgato's Volume Controller "Output Device Control": built-in layout `$B1` (full device
name, icon, volume percent, bar). `imgs/speaker*.svg` are Elgato's icons, not MIT (see README).

## Layout

- `helper/` C# (.NET 9, framework-dependent single file) `audio_helper.exe`: Core Audio COM. JSON lines over
  stdin/stdout. Requests `{"id":1,"cmd":"list"|"get"|"toggleMute"}`, `{"id":2,"cmd":"setDefault","deviceId":"..."}`,
  `{"id":3,"cmd":"adjustVolume","delta":3}`. Events `defaultChanged` / `volumeChanged` (level or mute; IMMNotificationClient + endpoint volume callback, 1 s poll fallback).
  Warnings go to stderr.
- `src/plugin/` Node plugin (Elgato SDK v3). `audio_helper.ts` runs the helper (3 s request timeout, bounded
  restart backoff), `output_switch_controller.ts` holds the dial logic, `switch_plan.ts` the A/B rule.
- `src/inspector/` property inspector (React + Zustand + SCSS), built as an IIFE into
  `com.shibiko.audiodial.sdPlugin/ui/` (the html there is hand-written; js/css are build output).
- `com.shibiko.audiodial.sdPlugin/` manifest and icons. `bin/` is build output.
- `tests/` vitest unit tests with a fake backend. `scripts/helper_live_check.ts` drives the real helper.

## Commands (pnpm only, Git Bash)

- `pnpm install`
- `pnpm run build` (helper via `dotnet publish`, plugin + inspector via Vite). Needs the .NET 9 SDK.
- `pnpm run typecheck`, `pnpm run lint` (eslint + jscpd + knip), `pnpm test`
- `pnpm run check:helper` switches the real default device away and back, toggles mute twice and nudges the
  volume, restoring the original state. It touches live audio.
- `pnpm run validate` (manifest), `pnpm run link` (symlinks the .sdPlugin into Stream Deck's Plugins folder;
  already done), `pnpm run restart` (restart the plugin after a rebuild).
- A brand new plugin only appears after the Stream Deck app restarts.
- `streamdeck stop` / `restart` report success but do nothing while Stream Deck's developer mode is off (it is), and
  the running helper locks `audio_helper.exe`. To deploy: `StreamDeck.exe --quit`, build, start the app again.

## Logs

- Plugin log: `com.shibiko.audiodial.sdPlugin/logs/` (helper stderr and warnings, scope `audio-dial`).
- Stream Deck app log: `%APPDATA%/Elgato/StreamDeck/logs/StreamDeck.log` (grep `com.shibiko.audiodial`).

## Ports

None of our own. The inspector talks to the port Stream Deck hands it.
