# LyricWall

Animated lyrics on your Windows desktop. Play a song in Spotify, a browser or any media app, and the lyrics appear behind your desktop icons as kinetic typography, word by word, in time with the music.

![All 28 styles](docs/styles.png)

## Features

- **Live wallpaper.** Lyrics play behind your desktop icons and fade out when you pause, so your normal wallpaper comes back.
- **Works with any player.** It reads Windows' media controls, so Spotify, Brave/Chrome/Edge (YouTube, YouTube Music, Spotify Web), Apple Music, foobar2000 and others all work.
- **Free synced lyrics.** Lyrics come from [LRCLIB](https://lrclib.net), using real per-word timing when it exists and line timing otherwise. They're cached after the first lookup.
- **28 styles,** including word stacks, a book page with a highlighter, chat bubbles, a watching eye, orbit, giant serif, full-screen mega words, an arc, a polaroid stack with the album art, and a city map.
- **A different style on each monitor,** with favourites and automatic cycling every song, 30 seconds or minute.
- **Screen glow:** optional soft light around the screen edges in each style's colours (brightness, width, speed, blur, colour balance, particles).
- **Beat-aware:** it listens to system audio for beats; nothing is recorded or sent anywhere.
- **Sync nudge per song:** if a song's lyrics run early or late, shift them in 50–100 ms steps and the app remembers it for that song.

## Requirements

- Windows 10 1809 or later (tested on Windows 11)
- [Node.js](https://nodejs.org) 20 or later

## Install

```powershell
git clone https://github.com/SourWIndow246/lyricwall.git
cd lyricwall
npm install
node node_modules/electron/install.js   # only if npm skipped Electron's download
npm start
```

A red tray icon appears. Play a song and show your desktop (<kbd>Win</kbd>+<kbd>D</kbd>).

## Using it

Click the tray icon (or press <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>K</kbd>) to open the control panel. It has live previews of every style; click one to put it on the selected display.

| Shortcut | Action |
| --- | --- |
| <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>L</kbd> | Show / hide lyrics |
| <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>]</kbd> / <kbd>[</kbd> | Next / previous style on the screen under the mouse |
| <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>=</kbd> / <kbd>-</kbd> | Lyrics later / earlier (saved per song) |
| <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>K</kbd> | Open the control panel |

Settings in the control panel:

- **Show lyrics as:** *Wallpaper* (behind icons) or *Window* (borderless full-screen windows; <kbd>Esc</kbd> hides them).
- **Timing source:** *Word* uses LRCLIB's per-word timing, which for some songs is in the original script (for example Devanagari). *Line* uses line timing, usually romanized, with words spread by syllables.
- **Early start:** shows each word a few milliseconds early so the motion lands on the beat.

Settings and the lyrics cache are stored in `%APPDATA%\lyricwall`.

## How it works

```
media-worker.js (utility process)  ──►  main.js  ──►  one window per display (renderer/)
  Windows media sessions (SMTC)          LRCLIB lookup + cache     engine.js: clock, word timeline
  title, artist, position, art           tray, hotkeys, config     templates/*: the styles (GSAP)
                                         wallpaper.js: Win32       audio.js: loopback beat detection
```

- `src/media-worker.js` polls the Windows media sessions in a separate process, because the blocking WinRT calls can freeze Electron's main thread.
- `src/wallpaper.js` uses [koffi](https://koffi.dev) to parent each window into the desktop (Progman/WorkerW), handling both the classic layout and the Windows 11 24H2+ one.
- `renderer/engine.js` extrapolates playback position between updates, finds the current word and drives the active style.
- Each style is a small module in `renderer/templates/` with `word()`, `line()`, `clear()` and optional `frame()` hooks.

## Development

```powershell
npm run debug      # logs to lyricwall.log
npm run control    # opens the control panel on start
npx electron scripts/capture.js captures all 5.2   # screenshot every style in demo mode
```

To add a style, write a module in `renderer/templates/`, register it in `templates/index.js`, and add its id and name to `templates/list.json`.

## Credits

Lyrics by [LRCLIB](https://lrclib.net). Animation by [GSAP](https://gsap.com). Media sessions via [windows-smtc-monitor](https://github.com/LeagueTavern/node-windows-smtc-monitor). Fonts from [Fontsource](https://fontsource.org) (Google Fonts, SIL Open Font License). The demo lyrics and the book-page prose are original text written for this app.
