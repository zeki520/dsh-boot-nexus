<div align="center">

<img src="docs/screenshots/brand-icon.png" width="96" height="96" alt="dsh-boot-nexus">

<h1>dsh-boot-nexus</h1>

**One startup show for DeepSeek Harness: a video intro, the Suite cold-open, 550C / UEG, wallpapers and screensavers — one thing plays at a time.**

<sub>[中文](README.md) · [English](README.en.md)</sub>

[![version](https://img.shields.io/badge/version-0.9.1-7c8cff?style=flat-square)](package.json)
[![license](https://img.shields.io/badge/license-MIT-3fb950?style=flat-square)](LICENSE)
[![tests](https://img.shields.io/badge/tests-515%20local-3fb950?style=flat-square)](docs/TEST_MATRIX.md)
[![platform](https://img.shields.io/badge/DeepSeek%20Harness-plugin-8b5cf6?style=flat-square)](https://github.com/zeki520/dsh-boot-nexus)

[Install](#install) · [Screenshots](#screenshots) · [Features](#features) · [Settings card](#settings-card) · [Configuration](#configuration) · [Build and test](#build-and-test) · [Credits](#credits) · [Changelog](CHANGELOG.md)

<img src="docs/screenshots/settings-overview-090.png" width="880" alt="Nexus Studio settings card, overview">

</div>

---

## What this is

One plugin, three engines.

DeepSeek Harness can put something on screen at startup: a full-window video intro, the Suite six-act cold-open, or the 550C / UEG animated login. These started life as three separate plugins. Installed together they fight over the same layer — `#dsh-startup-root` and `.dshba` both claim the highest z-index, both write the `html` lock, both subscribe to `webserver/index-inject`, and both tear down (at 9 s and 15 s) so you see two exits.

nexus puts all three on one layer: one root node, one state machine, one clock, one config file, one settings card. At startup a policy picks a single engine to play; the others stand down. If an old injected row is still present, nexus yields instead of racing it.

## Screenshots

| Overview | Playback and timing |
|---|---|
| <img src="docs/screenshots/settings-overview-090.png" width="430" alt="Overview"> | <img src="docs/screenshots/settings-playback-090.png" width="430" alt="Playback and timing"> |

On desktop pointer devices the 0.9 settings card lays out on a 13px base with 44px hit targets; narrow panels fall back to a single column, and touch-first devices keep the larger scale.

## Install

```powershell
git clone https://github.com/zeki520/dsh-boot-nexus.git
cd dsh-boot-nexus
npm install
npm run build
$v = (Get-Content package.json -Raw | ConvertFrom-Json).version
npm pack --pack-destination "$env:USERPROFILE\dsh-plugins"

dsh plugin --profile desktop remove dsh-boot-nexus
dsh plugin --profile desktop add "file:$env:USERPROFILE\dsh-plugins\dsh-boot-nexus-$v.tgz"
```

Then **fully quit and reopen DSH**. The first run seeds media: the package ships 5 clips and 7 screensavers at source quality (720p–4K, about 197 MB) and copies them to `$DSH_HOME/boot-nexus/media`, so the first boot already has something to play.

`0.9.1` is the 0.9 line's release build, still labelled honestly: native desktop acceptance (N01–N21), the three performance arms, a full profile and browser-domain backup, and dual rollback are not finished. Read [the rollback gate](docs/ROLLBACK.md) before switching your primary profile.

## Features

- **One thing at a time.** Intro, Suite acts and screensaver share one root node, one state machine and one clock, so two plugins never fight over the same layer.
- **Three engines, one or random.** `random` splits between video and Suite; `random-all` picks evenly across video, Suite and 550C; or pin any one of them.
- **Preview before saving.** A draft preview writes no config and does not touch the frequency marker, then restores the resident service. Music library import, rename and remove are labelled as immediate actions.
- **Eight-section settings card.** Overview, playback and timing, visuals and motion, audio, identity and brand, media library, screensaver and wallpaper, advanced and diagnostics — with draft undo, reload, validation jump-to-field and import/export.
- **Self-contained.** The Suite engine, templates, voices, effects and the 550C upstream sources ship with the package; deleting the old plugins changes nothing.
- **Local media management.** Explicit import and rescan, thumbnails only for visible items, and codec names that report the container declaration only (not verified decode capability).

## Settings card

- A fixed toolbar shows the plugin version and save state; save, undo, reload, preview and collapse share one set.
- Eight independent sections keep the draft and located errors when you switch; narrow panels switch to a single column.
- Six 0–1 audio multipliers (master / video / suite / music / voice / effects) plus `audio.muted`; muting does not erase the multipliers, and the original fades and ducking still apply.
- The media library supports filter, sort, grid/list and batch draft enable; one import is capped at 512 MiB, the library at 4 GiB and one pool at 500 items.
- Every control has an accessible name and a visible focus ring; the 44px hit target is browser-tested at 1180 / 820 / 390 / 280px widths.

## Configuration

One file: `$DSH_HOME/dsh-boot-nexus.json`. The first start migrates legacy files read-only (`dsh-startup.json`, `chat-wallpaper.json`, the animation settings candidates); the old files are never rewritten and unknown keys are kept under `legacy.*`.

| Key | Meaning |
|---|---|
| `boot.choice` | `random` / `random-all` / `clip` / `suite` / `550c` |
| `boot.suiteAct1` / `boot.suiteAct2` | `auto` or a concrete suite template id |
| `boot.suiteAct2Ms` | Cap on act two length; `0` plays the template at full length |
| `boot.suiteHoldMs` / `boot.suitePopupMs` | Per-step hold / identity-card hold; `0` leaves the template alone |
| `audio.*` | Six 0–1 multipliers plus `audio.muted` (default false) |
| `identity.*` | Identity card and brand fields |

`cordis.patch.yml` carries only the two host paths `configFile` and `mediaDir`; behaviour fields never go into the patch, so there is no second source of truth.

## Layout

```text
src/index.js            Host composition root
src/host/               config, CSS, injected rows, assets, routes, media identity, codec probing
src/runtime/            state machine, clock, media, ambient, stage, orchestration
src/client/index.js     client-ready plus the eight-section settings card
assets/suite/           vendored Suite engine, templates, voices, effects
assets/550c-upstream/   86 tracked upstream files and the derivation manifest
scripts/                build-550c / build-runtime / verify-installed
test/                   behaviour regressions and browser tests
docs/                   design, test matrix, rollback, acceptance, reviews
```

## Build and test

```powershell
npm test            # node --test, the full regression set
npm run build       # produces lib/550c-engine.js and lib/runtime.js
npm run test:package
```

Current batch: `npm test` exit 0, 515 tests = 514 pass / 0 fail / 1 skip (Windows symlink privilege), 37.77 s; build produced engine 327059 B / 13 parts / 86 verifiedFiles and runtime 87401 B (warning over the 65536 B soft budget, inside the 98304 B hard budget). Judge results by the exit code and full output of the run in front of you — the historical 76 tests are not this candidate's total.

## Diagnostics

```js
__BOOT_NEXUS__.state      // arming / playing / handoff / revealed / saver
__BOOT_NEXUS__.phase
__BOOT_NEXUS__.failed
__BOOT_NEXUS__.plan
__BOOT_NEXUS__.on(e => console.log(e))
__BOOT_NEXUS__.skip()     // preview() / dispose()
```

| URL parameter | Effect |
|---|---|
| `?dbn=off` | Do not take over; use the native startup |
| `?dbn=preview` | Bypass session/daily and always play |
| `?dbn=diag` | Turn on runtime diagnostics (`__BOOT_NEXUS__.logs`) |

## Verification status

Done: full source regression, build, packaging, isolated profile install with `verify:installed` (synthetic Cordis), on-disk install into the desktop profile, and a loaded-identity check after a real restart (`apply …@0.9.0-rc.x`, `planVersion`, `hasApi:true`, `mediaClips:5`).

Not done: native desktop N01–N21, the three performance arms (n=0), the full profile and browser-domain backup (6 of 14 tarballs), two link snapshots, offline replay and dual rollback; the cross-tab music write race `Q-MUSIC-CAS-RESIDUAL-01` is still P2 open. See [test matrix](docs/TEST_MATRIX.md), [real-environment acceptance](docs/REAL_ENV_ACCEPTANCE.md) and [performance record](docs/PERFORMANCE_BENCHMARK.md).

## Docs

| Document | Contents |
|---|---|
| [docs/DESIGN.md](docs/DESIGN.md) | Conflict analysis of the two original plugins, the merged state machine and field design, migration rules |
| [docs/TEST_MATRIX.md](docs/TEST_MATRIX.md) | Test matrix, findings and gaps for this candidate |
| [docs/ROLLBACK.md](docs/ROLLBACK.md) | Isolated rehearsal, the real switch and rollback steps R01–R10 |
| [docs/REAL_ENV_ACCEPTANCE.md](docs/REAL_ENV_ACCEPTANCE.md) | Acceptance layers: what ran, what did not |
| [docs/ARCHITECTURE_REVIEW.md](docs/ARCHITECTURE_REVIEW.md) | Architecture review |
| [docs/SECURITY_REVIEW.md](docs/SECURITY_REVIEW.md) | Security review |
| [docs/SUITE-ENGINE.md](docs/SUITE-ENGINE.md) | Vendored Suite engine and token routing |
| [CREDITS.md](CREDITS.md) | Full attribution and licences |

## Credits

Every frame in nexus traces back to three upstream repositories. **The engines, assets and design ideas come from these three authors:**

| Project | Author | What nexus uses |
|---|---|---|
| [lxj5820/dsh-boot-animation](https://github.com/lxj5820/dsh-boot-animation) | **lxj5820** | Full-window video intro, fade-out handoff back to the app, media pool and random picking |
| [LeeRolling/dsh-boot-suite](https://github.com/LeeRolling/dsh-boot-suite) | **LeeRolling** | Six-act cold-open engine, templates, voices and effects, settings card and identity card |
| [yannicksong0106/dsh-550c-boot](https://github.com/yannicksong0106/dsh-550c-boot) | **Ziyang Song** | The complete 550C / UEG engine, startup music, identity card and QR code (0.5.2, `df7d202f`) |

If playback misbehaves, read the upstream docs and issues first. If this plugin saves you time, give the stars to the sources:

- ⭐ [lxj5820/dsh-boot-animation](https://github.com/lxj5820/dsh-boot-animation)
- ⭐ [LeeRolling/dsh-boot-suite](https://github.com/LeeRolling/dsh-boot-suite)
- ⭐ [yannicksong0106/dsh-550c-boot](https://github.com/yannicksong0106/dsh-550c-boot)

Full attribution — including Voidpocket for the original 550C artwork, Eilenese's upstream music PR, the 6shenhonghong9/dsh-startup-screen authorisation idea, and the qrcode-generator / jsQR licences — is in [CREDITS.md](CREDITS.md).

## License

[MIT](LICENSE) © 2026 zeki520
