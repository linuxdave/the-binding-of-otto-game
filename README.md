<div align="center">

# The Binding of Otto

### A little adventurer. A big stomachache.

<img src="docs/media/binding-title-robot.png" alt="The Binding of Otto title screen with its unlockable robot hero" width="900">

**A wonderfully disgusting, original top-down roguelite adventure.**  
Explore three worlds, discover ridiculous snacks, unlock new characters and outfits, and battle strange monsters on a quest to get home.

[**Download for Windows**](https://github.com/linuxdave/the-binding-of-otto-game/releases/latest/download/Binding-Of-Otto-Setup.exe) · [All releases & portable version](https://github.com/linuxdave/the-binding-of-otto-game/releases/latest) · [Gameplay](#gameplay)

</div>

## Gameplay

A strange cactus, a questionable snack and an unexpected journey. Every run mixes the layout, enemies and collectible upgrades, so your next trip through the cave won't be exactly like the last.

<table>
<tr><td width="50%"><img src="docs/media/binding-cave-combat.png" alt="Robot hero fighting cave creatures"><br><b> The Cave</b> — eerie rooms, hidden snacks and strange creatures.</td><td width="50%"><img src="docs/media/binding-desert-combat.png" alt="Robot hero exploring a desert combat room"><br><b> The Desert</b> — open sands, new dangers and snack machines.</td></tr>
<tr><td colspan="2"><img src="docs/media/binding-tucson-boss.png" alt="Robot hero facing a city boss"><br><b> Tucson</b> — the last stretch of a journey home.</td></tr>
</table>

*Actual game renderer captures from deterministic gameplay showcase scenes, using the unlockable robot hero.*

- Three procedurally arranged worlds with branching rooms, treasure, nine boss variants and a final illustrated arrival home.
- Distinct playable characters, collectible cosmetics and wardrobe options.
- Stack unusual snack upgrades and discover their combinations in a safe practice lab.
- Original themed music for exploration and boss encounters, plus synthesized sound effects.
- Keyboard/mouse and standard Xbox-mapped gamepad controls.
- Local browser save data, settings and progression. No account or telemetry required.

## Install and play

### Windows 10/11

1. Download [Binding-Of-Otto-Setup.exe](https://github.com/linuxdave/the-binding-of-otto-game/releases/latest/download/Binding-Of-Otto-Setup.exe).
2. Run the installer and follow the prompts. It installs for your Windows user, with no admin access or bundled browser.
3. Open **The Binding of Otto → Play The Binding of Otto** from the Start menu.

The game is an offline HTML application opened in your default desktop browser, **not** a native engine application. The installer is currently unsigned; verify the SHA-256 checksum available with the release. Windows may display its usual publisher warning.

### Portable

Download the portable ZIP from [the latest release](https://github.com/linuxdave/the-binding-of-otto-game/releases/latest), extract it and open `The-Binding-of-Otto.html`. The self-contained HTML includes all the game's active art and soundtrack, and it works without an internet connection.

Use a current desktop Chrome, Edge or Firefox browser. The release was tested in Chrome offline; other browsers may handle local-file saves differently. Progress is stored locally in the browser. Keep the same browser and installed file location between sessions, and avoid clearing its site data.

## Controls

| Action | Keyboard / mouse | Xbox controller |
|---|---|---|
| Move | WASD | Left stick |
| Aim and attack | Mouse + hold left click, or arrow keys | Right stick; RT attacks in last direction |
| Dash | Space | LT / LB |
| Interact | E / Enter | A |
| Pause | Esc / P | Menu |
| Restart | R | View |
| Menus | Tab / arrows / Enter | D-pad / left stick; A confirm, B back |

## Build and develop

Install Node.js 20 or newer and clone this repository. No npm dependencies are required to run the source.

```sh
npm start
npm test
```

Open the local address printed by the server (normally `http://127.0.0.1:4187`). The server listens only on loopback. Tests cover the game simulation, progression, menus, rendering logic and persistence.

The standalone offline HTML can be rebuilt with Python 3 and a trusted esbuild binary:

```sh
python3 tools/build_offline.py --esbuild /path/to/esbuild --output release/The-Binding-of-Otto.html
```

Windows installer source is in `packaging/windows/`, using NSIS. This package does not install or contact any online update service.

## Credits

Made with ❤️ by LinuxDave and family. An original family game inspired by the top-down roguelite genre, with its own art, characters, gameplay code and soundtrack. See [asset and music notes](docs/ASSET-NOTICE.md). This is not affiliated with or endorsed by other game creators.

Source and artwork rights remain with their respective creators. Downloads are offered for play; this repository does not assert a broader redistribution license.

