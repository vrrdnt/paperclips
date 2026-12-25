# Paperclips

**[Play at papercli.ps](https://papercli.ps/)**

Paperclips is a non-commercial fan project based on
[Universal Paperclips](https://www.decisionproblem.com/paperclips/) by Frank Lantz
and the NYU Game Center. This repository contains the existing app and its
maintenance documentation. Original game design, writing, and content are
credited to their creators below.

## The workshop in 2.0

| Hand crank | Powered drive | MegaClipper |
| --- | --- | --- |
| ![Crank, full wire reel and one conveyor](tests/browser/workshop.spec.ts-snapshots/machine-crank-win32.png) | ![Motor, belt tensioner and AutoClipper counter](tests/browser/workshop.spec.ts-snapshots/machine-motor-win32.png) | ![WireBuyer arm, annealed wire, hydraulic press and two conveyor lanes](tests/browser/workshop.spec.ts-snapshots/machine-press-win32.png) |

The first AutoClipper replaces the crank with a motor. Research fits the
mounting rail. Buying the [first MegaClipper](tests/browser/workshop.spec.ts-snapshots/machine-first-mega-win32.png)
replaces the whole press. Saved games with a MegaClipper open with it
already installed. Two rollers pull wire into the cabinet. The twin dies stamp a clip for each
conveyor lane. Later upgrades add collars, hydraulic lines and braces.
The counters on the base track both kinds of clipper.

Select the machine to inspect **Wire**, **Drive**, **Press** or **Belt**.
On a tall [tablet drawing](tests/browser/workshop.spec.ts-snapshots/workshop-800-win32.png),
tap either circle to go straight to the reel or drive.
The controls in these views operate your current game. Escape, Close and
the browser's Back button all return to the workshop.

| Last turn of wire | Fourth stroke of the crank |
| --- | --- |
| ![One strand unwinding from the bottom of the reel and around the guide roller](tests/browser/workshop.spec.ts-snapshots/detail-wire-win32.png) | ![A raised clip tipping off the conveyor with three clips behind it](tests/browser/workshop.spec.ts-snapshots/detail-belt-win32.png) |

The reel holds one spool's worth of wire. Extra stock keeps it full. The last
turn unwinds across the base, then the tail passes around the roller and into
the press. Buy wire in the **Wire** view to refill it. Switching off WireBuyer
parks its loading arm.

In a new game, select **Belt** and press **Make Paperclip** four times. The
first three clips fill the belt. The fourth pushes one over the end. Powered
machines show a sample of production at high speeds. With reduced motion
enabled the equipment stays still while inventory and upgrades keep updating.

### Inside the MegaClipper

Tap the machine and select **Press**. The two cylinders sit behind the
striped beam. Follow each one down to the paperclip-shaped groove in its
die, then out to the matching lane on the belt. The hydraulic upgrade
connects the caps on the roof to a shared pump with two orange hoses.

| Press raised | Dies closed | Clips emerging |
| --- | --- | --- |
| ![Two punches raised above the grooves in the bed](tests/browser/workshop.spec.ts-snapshots/press-open-win32.png) | ![Both rods extended and the punches touching the bed](tests/browser/workshop.spec.ts-snapshots/press-closed-win32.png) | ![A pair of clips sliding out as the punches rise](tests/browser/workshop.spec.ts-snapshots/press-opening-win32.png) |

Switch to **Belt** to follow the pair down the two lanes. If the wire
runs out, the drive stops. Clips already in the air finish falling.

### On a phone

The machine starts above **Make Paperclip**. Once tabs unlock, scroll to the
bottom of **Production**, below the clipper purchases. Tap the drawing to
inspect it or make clips without scrolling back up.

| Production | Computing |
| --- | --- |
| ![Twin press below the AutoClipper and MegaClipper buttons](tests/browser/appearance.spec.ts-snapshots/phone-production-375-win32.png) | ![Two active qubits on the same signed meters as the desktop](tests/browser/appearance.spec.ts-snapshots/phone-computing-375-win32.png) |

On **Computing**, each active qubit has a needle. Left of center subtracts
from the total and right of center adds to it. With reduced motion enabled,
signed numbers replace the needles.

The Android app opens the live site. A branch preview has its own save.
Use **Download backup** on the original site before trying **Import save**
in a preview.

### Optional cloud saves

On builds with **More actions → Cloud saves**, sign in to compare the game
on this device with your latest backup. Choose **Back up this game** on the
first device, then **Load on this device** on the second. Automatic backups
are optional. If two devices make progress, compare the saves before choosing
which one to keep. You can still play offline, download a backup, or restore
the previous device save. See [cloud setup and capacity](docs/cloud-saves.md).

### From matter to clips

Tap the [drawing in Wire Production](tests/browser/wire-mill.spec.ts-snapshots/drone-line-win32.png) to follow one batch.
**Live** shows each stage that can run right now. Pick a close-up to
see a particular step while the game keeps running. In the yard,
harvesters drop ore into furnaces. The drawing drum feeds wire through
a guide. When the cutter closes, the loaded reel winds in the last
length of wire before a drone lifts it to the press.

On the [orbital platform](tests/browser/wire-mill.spec.ts-snapshots/orbital-line-win32.png),
one probe ferries ore from an asteroid and another delivers reels to the
factory. Finished clips leave on launch rails. Larger fleets move bigger
batches. The machines speed up as production rises. The distant probes
show exploration activity.

| Pass | Wind |
| --- | --- |
| ![A harvester lowers ore into a furnace](tests/browser/wire-mill.spec.ts-snapshots/drone-pass-win32.png) | ![A fresh reel winds wire from the shared drawing drum](tests/browser/wire-mill.spec.ts-snapshots/drone-wind-win32.png) |
| **Load** | **Press** |
| ![A drone carries a full reel to the press](tests/browser/wire-mill.spec.ts-snapshots/drone-load-win32.png) | ![Two rows of clips ride the conveyor to the chute](tests/browser/wire-mill.spec.ts-snapshots/drone-press-win32.png) |

Set the swarm all the way to **Think** and the drones stop. A powered factory can still
make clips until the spare wire runs out. The numbers in the close-up show
how fast each reserve is filling or draining at the current settings.
On **Computing**, the workshop and matrix keep moving after you release
the slider. At 75% Work and 25% Think, the workshop runs at three quarters
of its full speed and the matrix at one quarter of its own.

### Probe design

Open **Fleet** and tap a part of the Von Neumann probe. The brackets show
which part the **−** and **+** buttons adjust. Pick another part on the
drawing or use the subsystem list. You can inspect an empty mount without
spending trust. Artifacts can fit hardware even with zero assigned points.

| Flight and replication | Production and combat |
| --- | --- |
| ![Probe with engines, a dish, shielding and an assembly frame](tests/browser/fleet.spec.ts-snapshots/probe-survey-win32.png) | ![Equipped probe with a press, reel, grabber and turret](tests/browser/fleet.spec.ts-snapshots/probe-fitted-win32.png) |

**Universe explored** shows the full decimal percentage, including all
leading zeros. The flight display follows your fitted probe. **Effective
speed** estimates how fast the exploration front advances. Discovery
depends on fleet size, Speed and Exploration. Both attributes need at least
one point. If progress slows, check whether your probe count is falling.

### Faster Strategic Modeling

Open **Projects** after unlocking Strategic Modeling and both drone
facilities. **Opening Book** costs 10,000 Yomi and caches opening moves in
drone memory. A 64-round tournament takes 32 seconds instead of 64.
After your first probe launch, **Parallel Modeling** distributes matchups
across the fleet for another 50,000 Yomi and cuts that time to 16 seconds.
You can still buy the book in space. **Strategy** shows your current speed
and the time left in the tournament.

Buying either upgrade speeds up the **remaining** rounds immediately.
Your pick, score, entry cost and AutoTourney’s three-second pause stay
the same. The upgrades last until the next run.

### Company profiles

Open **Strategy → Investments** on a phone. Tap anywhere on a
[stock row](tests/browser/appearance.spec.ts-snapshots/stock-holdings-390-win32.png)
to see the fictional company behind that ticker. With a keyboard, focus
the ticker and press Enter. Profiles work offline.

| Wire mill on a phone | Electrical works on a desktop |
| --- | --- |
| ![Fenwick and Ellis Wire, with a drawing of its spool and the last 16 quotes](tests/browser/appearance.spec.ts-snapshots/company-FENW-390-win32.png) | ![Darrow and Bly Electric, with its transformer and a falling price](tests/browser/appearance.spec.ts-snapshots/company-DBCE-1280-win32.png) |

Each purchase has its own chart of up to 20 quotes. The change beside the
share price is per share since the last quote. The profit or loss below the
chart covers the whole purchase. Trading continues while you read. If the
engine sells that holding, the window keeps its last displayed figures.

## Using the app

- Phones below 768 CSS px show one unlocked section at a time: Production,
  Computing, Projects, Strategy, and eventually Fleet. Tabs appear as content
  unlocks and remember each section's scroll position during the session.
  Production, tournaments, and combat keep running when you switch tabs.
- At 768–999 px, Investments or Power sit below production, beside the research
  and strategy panels. From 1000 px, the game uses three columns. When the
  window narrows to tabs, the section with keyboard focus stays open.
- The Marketing dial shows the chance of an order every tenth of a second
  while clips are in stock. If nobody will buy a whole clip, look under the
  price control for the highest price that still sells. RevTracker compares
  recent averages with an estimate that updates as you change the price.
  The estimate uses current order odds and sizes, capped by stock and automatic
  production over the next 10 seconds. A dash in the recent column means
  the tracker is waiting for a full second of data.
- The framed terminal log shows the latest three lines. Select it to open
  retained history (up to 500 entries). Artifacts open as a scrollable collection
  with a separate World map tab and a name/effect filter when more than eight
  items are available.
- Open **More actions** for backups, the changelog and display preferences.
  **Language** switches between English and 简体中文, including offline.
  In **Settings**, hide the graphics, reduce motion or increase contrast.
  The credits, repository and privacy policy appear below **Theme**.
  **Interface density** defaults to Auto. Compact uses tighter spacing and
  40 px touch controls. Comfortable gives regular controls at least 48 px.
  Text sizes stay the same. The preference survives imports and new runs.

### Saves and recovery

- Progress stays in this browser. Choose **Download backup** to keep a local
  text file or **Export save** to copy the same save string. In **Import save**,
  paste that string or choose the file. Check the world, simulation and clip
  count before pressing **Import**, which replaces the current run. A backup
  made between runs starts the next run at zero clips and keeps your map and
  artifacts. Choosing a file alone is safe.
- On first launch after the update, browsers with available IndexedDB
  storage keep one separate copy of the existing game. In **Import save**,
  choose **Preview pre-update save** to check it, or the download icon to
  keep a file. Only **Import** replaces your current progress. A reset
  removes the local copy. Download a file before clearing site data.
- If **Saving paused** appears, the open game may be temporary. **Download
  original save** keeps the exact stored record when this version can’t
  read it. **Download backup** in the menu keeps the game on screen.
  Neither download replaces any progress. If the save came from a newer
  version, reopen that version to continue.
- If saving pauses after opening another tab, export the progress you want
  to keep before reloading. Reloading opens the latest browser save. You can
  import the export if you prefer the other run.
- If a game opens with missing progress, close other game windows. Look for
  **Compare saves** in the notice or under **More actions**. Use the copy
  selector when several games are available. Check the clip totals, worlds
  and simulations, and download any saves you want to keep. **Keep current
  game** leaves your progress alone. Confirm **Import other save** to switch.
  Reset clears all recovery copies.

### Installed app updates

The web app can reopen offline once the browser caches its files. The Android
app opens the same hosted game through its Bubblewrap wrapper. A dot on
**More actions** means an update is ready. Choose **Save and load update**
to use it now. If saving fails, the game stays open. You can also keep
playing until you next open the app.

## AFK and background behavior

Open browser tabs continue at normal speed when another tab or window has focus,
as long as the browser continues scheduling the page.
The Android app saves and pauses when backgrounded. Closing the game, backgrounding
the Android app, or a browser freezing/discarding the page uses offline progression
on return. Before Autonomous Routines is purchased, these absences earn no progress.
Three projects unlock normal-rate offline automation with a per-absence execution horizon:

| Project | Unlock | Cost | Maximum offline time |
| --- | --- | --- | --- |
| Autonomous Routines | Computing | 1,000 ops | 5 minutes |
| Distributed Scheduling | Routines + swarm computing | 50,000 ops | 10 minutes |
| Persistent Directives | Scheduling + space exploration | 100,000 ops, 5,000 Yomi | 15 minutes |

Each upgrade replaces the previous limit. Existing automation consumes resources
and faces the same hazards as active play; projects and allocations remain manual.
Returns of at least one second with an unlocked allowance add a log report of
actual clips produced and time simulated. Ending sequences
wait for central coordination. There is no banked time or speed boost, and old
uncapped catch-up debt is still discarded. If reconciliation is interrupted by
closing the game, only progress already processed and saved is retained.

## Maintenance notes

To contribute a translation, see the [localization guide](docs/localization.md).
Choose English or 简体中文 under **More actions → Language**. Gameplay and
saves keep their existing identifiers. The Simplified Chinese catalog adapts
[CLOT-LIU’s translation](https://github.com/CLOT-LIU/paperclips/commit/22de9bb8b467b85f19451a51870e86cec9917146)
for the 2.0 interface.

The [Dependabot configuration](.github/dependabot.yml) schedules Monday checks
for npm, GitHub Actions and Android Gradle. It groups minor and patch updates
by ecosystem and leaves major upgrades for separate review. GitHub reads
[the configuration on the default branch](https://docs.github.com/en/code-security/dependabot/dependabot-version-updates/configuring-dependabot-version-updates).

The app uses React 18, TypeScript, Vite, and Zustand display snapshots over an
independent simulation. Maintenance checks use Node.js 24 and Windows Chromium
in CI. The notes below describe this app's behavior and the evidence behind it;
they do not establish identical behavior to the official web or mobile games.

- [Architecture and maintainer checks](docs/architecture.md): state ownership,
  timing, save handling, local review commands, and browser coverage.
- [Historical refactor notes](docs/refactor.md): simulation and persistence fixes.
- [Gameplay comparison notes](docs/parity.md): historical reference checks and
  their current limitations.
- [Artifact behavior notes](docs/mobile-artifacts.md): implemented effects,
  supporting observations, and unresolved differences.
- [Version history](CHANGELOG.md): changes to the app over time.

## Android releases

The existing Bubblewrap wrapper is tracked in `android/`. Android release tags
build signed app bundles and submit them to Google Play production after the
game checks pass; manual runs default to building without publishing and offer an
explicit production submission option on the default branch. See the
[Android maintenance and release guide](android/README.md) for the existing
release environment, version codes, and wrapper checks. The game itself continues
to load from `papercli.ps`.

## Attribution & Copyright

**Universal Paperclips** is copyright © Frank Lantz / NYU Game Center (2017).
Play the original at [decisionproblem.com/paperclips](https://www.decisionproblem.com/paperclips/).

This repository is a non-commercial fan project. It is not affiliated with, endorsed by, or sponsored by Frank Lantz or NYU Game Center. No claim is made over the game's design, mechanics, writing, or any other creative content — those belong entirely to the original creators.

No license for the original game's content is included in this repository.
Third-party notices for the [Android wrapper](android/LICENSE) and
[IBM Plex Mono font](public/licenses/ibm-plex-mono.txt) remain with those components.
If you are Frank Lantz or a representative and would like this repository taken
down, please open an issue or contact the repo owner directly.
