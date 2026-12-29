# Audio Dial

A Stream Deck + dial for Windows audio output.

- Turn: volume
- Press: mute / unmute
- Tap the screen: switch the default output between two devices you pick

## Install from source

Needs Windows 10 or later, Stream Deck 7.1 or later, Node.js, pnpm and the .NET 9 SDK.

```sh
pnpm install
pnpm run build
pnpm run link
```

Restart the Stream Deck app, drag **Audio Dial > Output Switch** onto a dial, and pick device A and device B.

## License

MIT, see [LICENSE](LICENSE). The exceptions are `speaker.svg` and `speaker_muted.svg` in
`com.shibiko.audiodial.sdPlugin/imgs/`: they come from Elgato's Volume Controller plugin, belong to Elgato and are
not covered by the MIT license. This project is not affiliated with Elgato.
