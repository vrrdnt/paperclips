# Game architecture

This document describes the existing application's runtime and maintenance checks.
One simulation handles open-session play and unlocked offline automation. React
renders the simulation's output and sends player commands; it does not determine
rewards, production, project discovery, or elapsed game time.

## Ownership

| Module | Responsibility |
| --- | --- |
| `src/game/state.ts` | Serializable state schema and fresh-state defaults |
| `src/game/loop.ts` | Order and cadence of a single 10 ms game tick |
| `src/game/systems/` | Computing, business, investments, space, combat, swarm, progression |
| `src/game/actions.ts` | Player commands and affordability checks |
| `src/game/equipment.ts` | Shared unit prices and quotes for bulk drone, farm and battery builds |
| `src/game/projects.ts`, `src/game/projectCatalog/` | Ordered project definitions, discovery, and purchase transactions |
| `src/game/tournament.ts` | Tournament simulation, duration, rewards and automatic reruns |
| `src/game/engine.ts` | Active-frame timing, bounded simulation batches and suspension detection |
| `src/game/autonomy.ts`, `offline.ts` | Project horizons, bounded offline reconciliation and return reports |
| `src/game/runtime.ts` | Application commands, autosaving, imports, resets, notifications |
| `src/game/saveValidation.ts`, `hydrate.ts`, `saveCodec.ts` | Validate, migrate, and encode saves |
| `src/game/persistence.ts` | Browser storage, backup recovery and explicit failure results |
| `src/store/` | Independent display snapshots and bounded chart histories |
| `src/hooks/useGameRuntime.ts` | Browser timers and lifecycle listeners, with cleanup |
| `src/hooks/useSectionNavigation.ts` | Section selection, remembered scroll positions and keyboard focus on resize |
| `src/components/GameHeader.tsx`, `GameLayout.tsx` | Save/menu UI and phase-dependent panel placement |
| `src/i18n/` | Deferred messages, English fallback catalogs, locale preferences and display formatting |

The application has one `game` runtime. Tests use independent `GameRuntime` or
`GameEngine` instances to isolate state and control time. Domain
functions receive their state explicitly; they never import the singleton.

## Responsive presentation

`GameLayout` retains one mounted instance of each currently rendered panel when
switching sections. Gameplay unlocks and dismantling still add or remove panels.
Below 768 CSS pixels,
it exposes unlocked Production, Computing, Projects, Strategy and Fleet tabs;
hidden panels stay mounted and the runtime keeps stepping. `PanelSlot` skips
intermediate display frames in inactive tabs. Chart histories are sampled above
the slot and passed in as props so a returning panel immediately shows current
data without losing input drafts. Tablets place Investments or Power under
production so adding projects and starting tournaments leave those controls
in place. At 1000 pixels the layout expands to three columns with Investments
or Power below Strategy. In space, Probe Design and Combat use that same
position to keep trust controls beside exploration. On narrower screens
they follow exploration. CSS moves the panels without remounting them.

`useSectionNavigation` keeps the selected section and scroll offsets in
memory. When a resize introduces tabs, an open inspection keeps its
own section visible, including after a touch that leaves no keyboard focus.
Otherwise the focused control determines the section and stays clear of the
header and tabs. An unfocused section reopens at its saved offset.
Imports and new runs reset these offsets. Removing the active section
returns the player to Production. `PanelVisibility` cancels held buttons in
hidden sections. A held button watches only its initiating pointer. Releasing
after a repeat suppresses the browser's final click even if the player
also used the keyboard. Before repeating or accepting a short tap, the
control checks its position and the target under the pointer. This catches
a layout shift, a narrowing button or a new overlay without a move event.
Moving off the control, scrolling it away, losing focus, hiding or freezing
the page and changing density cancel the hold without pausing the game.

The Investments table opens a company profile for a single purchase.
`companyFor` derives the fictional name, town and line of work from the
ticker without a network request or a draw from the game’s random sequence.
Keep the A–Z tables in their original order so profiles survive updates.
The same symbol may occur twice, even with identical prices and quantities.
`snapshot.ts` associates each purchase object and its display copies with
the same numeric key in a WeakMap. The key stays out of storage. After a
sale, the open dialog keeps its last displayed quote and identifies the
sale. The engine can update and sell a holding between display frames, so
the last observed price can differ from the proceeds.

Equipment controls use the next price from the save, including the cheaper
first solar farm and battery after disassembly. The remaining prices follow
the purchase command. Quotes for 10, 100 and 1,000 units share one calculation
until the level or price changes. Close to a price boundary, the affordability
check repeats the per-unit deductions to account for rounding.

Controls show the total batch price and the refund recorded in the save.
Charged batteries also warn that disassembly clears the stored energy.
The button labels update at affordability boundaries or when a quote,
inventory, locale or warning changes. When a keyboard purchase disables a
button, or disassembly removes it, focus returns to the equipment group.
Tab then reaches the next available action without a held Enter triggering it.

The Wire Production panel projects the next 10 ms from current settings.
It runs the same grid, exploration, harvesting and wire calculations on
local numbers without advancing the game. The press can consume wire
drawn in the same interval, so an empty spool alone does not mean the
factory is idle. The grid and the mill both account for a battery running
out partway through the interval. Only changed rates update the readings.

The factory yard in `components/wire/yard.ts` shows the first two whole
machines of each type. The rows work six seconds apart on a twelve-second
cycle. Harvesters drop ore into furnaces. Each furnace sends a molten
charge to the shared drawing drum. The drum stays threaded to a fixed
guide while a cutter releases the free span. The small reel finishes
winding that tail before a drone lifts it. The presses use the workshop's
twin tooling, belts and falling clips. Clips leave through receiving chutes.
The rows sample the fleet. Adding machines changes the measured rates.

In space `components/wire/transfer.ts` moves the harvester and wire probes
above a factory platform. The harvester carries ore from the asteroid to
the intake. Rollers draw the metal into wire. A second probe lifts a full
reel, flies it to the press and lowers it onto the spindle. Finished clips
accelerate along the launch rails and coast off the deck. The cargo and
coupler share a position during each flight. Every view includes the
return trip.

The base orbit cycle takes 9.6 seconds at two simulation ticks per animation
unit. `orbitFlow.ts` groups whole machines into batches. Active stations
share a cycle so handoffs stay aligned. The clock responds to projected
throughput and machine counts, with a 3.25× cap. Each speed change starts
from the current position. Close-ups follow the selected stage.
Exploration has a separate clock. Up to twelve distant probes represent
the fleet using its whole count and effective Speed and Exploration.
They stop when exploration stops, even if the mill still has stock.

Both lines use `components/wire/reel.ts` to compute tangents on the
projected deck. The bottom turn and the straight run to the next guide
are one path under the flange. The press takes the last length of wire
as the lid spins down and the hub retracts. The new reel lands on that
plate before feeding the rollers. Unused full reels move into storage.
Each stage needs a whole machine and positive projected output. A press
can also reload from reserves when its winder stops.

The readings below the drawing
use the actual rates. Reserve changes use harvesting minus winding and
winding minus clip output, all in units per second. The inspection
distinguishes projected factory output from the main counter's last measured
second. Its demand gauge explains whether the press is waiting for the first
unit, short of wire, drawing from storage or receiving enough from the drones.
Choosing a step scrolls the new drawing into view.

`DroneLine` interpolates existing display samples only while visible.
The small drawing targets 30 frames per second and the enlarged one
targets 60. The overview and the four close-ups use the simulation clock.
Reduced-motion views hold the relevant handoff pose while still tracking
equipment, power and supply. No animation state is saved and inspection
sends no commands to the simulation.

The quantum panel and the compute command share the pulse calculation in
`systems/computing.ts`. Compute potential includes the active artifacts.
When the memory limit applies, the second reading gives the immediate net
change including the temporary-operations penalty. Rounding the individual
meter readings affects only the drawing.

The strategy selector sets the next entrant. The live scorecard keeps the
entrant and strategy pool from the start of the tournament. Both simulation
and display use `tournamentMatch` for the opponent order. The payoff matrix
reads the row player's score first, then the column player's. Its decorative
flash reads only the displayed payoff array and stops when the panel or page
is hidden. Standings appear after payout, with the actual entrant marked
even if the player has already changed the next pick. Automatic reruns show
the remaining delay or operation shortage.

With Strategic Modeling active, Projects offers Opening Book (flag 223,
10,000 Yomi) once both drone facilities are unlocked. It stays available
in space. Launching a probe and buying the book unlocks Parallel Modeling
(flag 224, 50,000 Yomi). Eligibility is derived from stage milestones,
so old saves don't need new fields or changes to the discovery list. Both are optional run upgrades. The tournament
keeps `ticksRemaining` in the original units of work. Each 10 ms tick
consumes 1, 2 or 4 units and clamps the last partial tick to zero. A
purchase never resimulates a match. Checkpoints, the current round,
background ticks and the return from offline play all use that same
remaining work. Entry cost, reward calculation and the 300-tick
AutoTourney delay are independent of the speed.

`game/probes.ts` owns the launch price, trust calculation and mapping of
artifacts to probe attributes. Trust bars show assigned points. Bonuses are
separate, so changing equipment never spends or refunds trust. The controls
quote the current design, including commands between simulation ticks. Project
triggers still use the values saved at the end of a tick. The exploration
readout keeps every leading zero and up to eleven significant digits in decimal
form. Extra precision near completion keeps the last fraction distinct from 100%.

The probe drawing reads the same effective ratings as the simulation. Each
mount has a fixed area for picking it while empty. Visible hardware takes
priority at shared edges. The inspector and compact panel share one set of
allocation commands. The selected part is local to the panel and costs no
trust. Part geometry has fixed upper bounds, even for a large imported fleet.

The route around the home planet spreads out the powers of ten below 1%.
From there the probe moves between systems in proportion to the remaining
99 percentage points. Only completion marks the last star. The strip beneath
the map always uses a linear scale. Both drawings are deterministic and
leave the simulation clock and random sequence alone.

React receives one battle report with the displayed counts, ratio inputs,
scale, result and honor. Moving a ship alone leaves the report unchanged.
The canvas reads positions directly from the same battle the report selects.
Only the engine and saves retain the complete ship rosters. Panel snapshots
reuse unchanged histories and message objects across display frames.

The header measures the full count and the room beside the action buttons.
When a magnitude name would be clipped, scientific notation fits on one line.
The full localized reading stays in the accessible name and tooltip. The
tablet layout keeps one panel gap between Projects and Strategy, even as
the Fleet column grows.

Project titles and costs share a wrapping purchase row; descriptions stay
visible below it. Auto preserves the existing responsive sizing, including
14 px essential phone text and 48 px touch targets. Compact reduces spacing and
ordinary touch controls to a 40 px minimum; Comfortable uses at least 48 px
ordinary controls on every device. Text sizes and column breakpoints do not
change. Phone section tabs keep their 52 px minimum and dialog close controls,
artifact tabs, filtering, and map cells retain their existing touch sizing.
Unaffordable controls use dark flat fills, dashed borders, and readable muted
labels. Their native disabled actions and purchase eligibility remain unchanged.

Both swarms use a native Work/Think slider. Each unit of its 0–200 range
shifts half a percentage point between work and thinking. The press or arm
and the matrix advance independently with game time, each at its share of
full speed. Hidden panels and reduced motion suspend the animation.
`swarmForecast` shares the
simulation's status, payout and rate calculations. The estimate assumes the
current population and focus hold. It includes the extra tick to release
a completed gift. When generation stops, accumulated progress stays visible.
Recovery commands check the flags again before charging.

The price control retains its mobile readout and step buttons. Editing a
price keeps sales at the existing rate until Enter or focus loss. Escape
discards the draft. The field accepts either a point or a comma for cents.
Batch allocation requires a positive whole number within the displayed budget.
These inputs share tap selection and reject malformed groups before spending.
Both native range controls report their current units to screen readers.

Marketing shares its demand curve and whole-clip order size with the simulation.
The quote includes advertising and project bonuses immediately after a purchase.
When an order rounds down to zero, a binary search finds the last cent that
still yields a sale. The price control shows the result without changing the
player's price. The two clipper capacity readings use the simulation's output
before the wire limit, including the current artifact multipliers.

The workshop samples actual clip production. `gearFor` keeps the shaft at
its current angle when an upgrade changes the drive ratio. A quarter turn
of the MegaClipper advances both lanes by one row. `twinOffset` recovers
the belt position from that angle when a close-up opens. The punches close
at 45 degrees, and the clips slide off the dies at 67.5 degrees. From there
the frame clock carries them onto the belt even if the last wire was used.
Both ends of the belt share the same gravity. These poses and flight times
stay out of the simulation and save format.

RevTracker averages up to ten seconds of receipts from `incomeTracker`.
To count clips across price changes, `sampleSales` tracks the difference in
`clipsSold` over elapsed simulation ticks, even on another tab. It starts
fresh after a replacement or a gap longer than the window. The first second
shows a dash. This display history stays out of saves. The original forecast
fields `avgRev` and `avgSales` retain their existing values for compatibility.

`src/browser/density.ts` owns the independent `paperclips.density` preference
(`auto`, `compact`, or `comfortable`). It initializes the root `data-density`
attribute before React renders; CSS variables control the presentation without
remounting panels. Missing/invalid preferences fall back to Auto, and blocked
storage still allows an in-memory selection. Imports and resets preserve this
preference; game exports contain no density setting. The header subscribes only
to selection changes and uses native controls in its mixed actions/settings
popover.

The header and panel titles form a heading hierarchy. Tab and Shift+Tab
scroll focused controls clear of the sticky header and bottom tabs. Settings
close when focus moves outside, while Escape and completed actions return
focus to the disclosure. Dialogs retain native focus containment and can
still close when a webview blocks history entries.

Beg for More Wire is available only while there is no usable wire or
sellable inventory and neither cash nor portfolio value can cover a spool.
Selection and purchase both check this condition even for a previously saved
offer. Clearing the shortage retires the offer without marking it completed.

The Projects tab counts the same revealed projects as its panel. A green check
indicates at least one currently affordable project; a pale dot independently
marks arrivals since the section was last viewed. Existing projects on load or
import start as read. Viewing the section (or the desktop columns) acknowledges
new arrivals. This notification state lives in `GameLayout`, resets with a new
run or import, and never changes saves or project eligibility. The tab's accessible
description and tooltip give total, purchasable, and new counts.

Card highlights are independent of that count. The first committed layout
registers its existing cards, including hidden tabs. Later arrivals stay
highlighted until the player focuses, hovers or presses them. The layout
tracks stable message keys and project IDs for one run, so changing language
keeps prior acknowledgements and importing a save starts a fresh set. A newly
arrived project that cannot yet be purchased gets one stop in the tab order
to read and acknowledge it while its purchase button stays disabled.
If every card is familiar and unaffordable, the first card remains a Tab
stop. Up and Down read adjacent projects. Home and End jump to either end.
Keyboard focus follows a purchase to the next project, the previous project
at the end, or the empty message. When the current project becomes too
expensive, focus moves to its description. Holding Enter never purchases
the next project. Pointer purchases leave focus and scrolling to the browser.

`Console` reserves a window three visual lines high in a single large history
button. Entries wrap normally; the last visual line stays at the bottom and older
lines are clipped above the window. A two-line entry occupies two of its three
lines, and short logs leave unused space above. CSS handles wrapping and resizing
without scroll timers or changing panel positions. Full history keeps complete
messages. The console retains the
dark text frame, bundled IBM Plex Mono font, subtle dithering, and retained
history in the shared HTML `Dialog` component.
The shared dialog handles focus containment/restoration, Escape, a temporary
same-page history entry for Back, and visual-viewport sizing during keyboard
input. It is also used by header dialogs. Neither dialog nor section state is
serialized. Dialog height subtracts its top margin and bottom safe area from
the visual viewport to keep the content within the available screen height.

The foreground follows the order of native dialogs, including the temporary
progress meter. Opening a dialog stops held panel controls, the workshop belt,
the drone line, quantum needles, tournament flashes and battle paints behind it.
An open machine inspection keeps its own controls and animation. The game
continues to produce clips and collect history. Closing a dialog shows the
current readings without replaying skipped motion.

Artifacts open on the available collection, with a separate keyboard-accessible
World map tab and a name/effect filter for collections over eight items. The list
and map keep the dialog heading and Close visible. Each illustration opens
a read-only preview. Equipping an artifact and confirming a warp are separate
actions. The map numbers first visits to unfinished artifact squares and shows
the exit projects for the next stop. The guide scores a nearest-neighbor route
with 2-opt improvements from each possible first stop. This keeps the next
destination stable across empty squares. World 10, Simulation 10 comes last
because it has no exits.
When the travel projects appear, the first exit on that path gets a hint in
Projects. It does not change project costs, order or eligibility.
The map keeps 48 px touch cells, with both directions scrollable on small screens.
Native Android Back/IME behavior still requires installed testing.

### Display preferences and instruments

The three-dot menu opens Settings. `paperclips.display` contains three
device preferences. The game reads them before mounting React, independently
of the save decoder. Turning graphics off removes animated instruments
while retaining numeric readings and text buttons for equipment inspections.
Reduced motion applies if either the device or the player requests it.

The exploration display uses the design panel's chassis, modules and effective
levels. Its speed in units of light speed is a fictional estimate of the fleet's
survey front. Logarithmic scaling makes the first discoveries visible, then
exploration accelerates toward completion. The reading is zero without a probe,
a drive or navigation. The final reading stays visible after the survey ends.
The display has no role in the rate of matter discovery. Surveyed sectors
reveal a fixed sky in order of distance from home. A logarithmic marker within
the first sector shows very small discoveries. The progress bar and remaining
sectors use linear coverage. Only the locator pulses, and it pauses when hidden.
Combat uses the real positions
and velocities with cached silhouettes for sixteen headings. The two strips
track the share of each side's original force remaining.

The Work side builds clips on the ground and probe hulls in orbit. On the
Think side a highlighted row and column select the product matrix cell.
Projects lists current modifiers below its offers. It checks project flags,
equipment stage, active artifacts, consumed triggers and upgrade tiers.
Opening this list has no effect on purchases, discovery or saved progress.

Clip mass counts all production at [about a gram per clip](https://dec.alaska.gov/air/anpms/particulate-matter/background).
Comparisons are rounded illustrations. Water uses one kilogram per liter.
Other references include the [US nickel](https://www.usmint.gov/learn/coins-and-medals/circulating-coins/nickel),
[ISS](https://www.nasa.gov/international-space-station/space-station-facts-and-figures/),
[oceans](https://oceanservice.noaa.gov/facts/oceanwater.html),
[Moon and planets](https://nssdc.gsfc.nasa.gov/planetary/factsheet/),
[Sun](https://science.nasa.gov/universe/glossary/),
[Sagittarius A*](https://science.nasa.gov/universe/black-holes/types/) and
[Milky Way](https://science.nasa.gov/missions/hubble/what-does-the-milky-way-weigh-hubble-and-gaia-investigate/).

## Timing and randomness

`GameEngine.advance(now)` runs the unchanged `tick(state)`. The browser schedules
batches every 50 ms; each batch gets 12 ms, checked every 10 ticks. Open browser
tabs continue simulating and autosaving when hidden, without rendering updates.
The visible callback allowance is one second. Hidden browser tabs allow 90 seconds
to accommodate once-a-minute timer throttling with scheduling jitter. The
engine measures gaps between callbacks, including the last fraction of a tick.
Only completed ticks advance the checkpoint time. A
`MessageChannel` drains queued work in cooperative batches without waiting for
another throttled timer. Pending work is private to the engine and capped at
9,000 ticks (90 seconds). Longer unobserved gaps use the offline policy.
Backwards clock changes rebase both simulation and autosave timing.

`src/browser/platform.ts` detects the Android TWA by its package referrer, with
Android installed-PWA display modes as a fallback. Android apps pause when hidden;
ordinary browser tabs do not. All platforms pause on `freeze` and `pagehide`,
resuming only after the corresponding `resume` or `pageshow`. These suspension
flags are independent of visibility, so a visibility event cannot undo a freeze.
Browser/OS resource policies can still suspend or discard a background page.

`GameRuntime.pause()` processes the final allowed interval, saves the checkpoint
represented by actual ticks and stops ticking. Further lifecycle events skip
serialization while paused unless that save failed. Startup/resume reconciles elapsed wall time only
when an autonomy project is owned: flags 220/221/222 grant 5/10/15 minutes, never
added together. Hidden Android-app startup defers reconciliation until visible;
hidden browser startup runs immediately. Paused saves preserve the absence
timestamp; imports and new runs establish a fresh checkpoint. Runtime commands
are blocked while simulation work is pending so decisions cannot affect earlier
ticks; the runtime does not queue player commands for later execution.

`AutonomousCycle` runs the unchanged `tick` in 12 ms batches, checking the budget
every 10 ticks. A temporary modal keeps the progress meter above any open
dialog without adding a Back entry. A pending import or price draft stays
intact. Only the meter updates between batches. The covered panels keep
their first snapshot, chart histories and sales counters. Held controls
and animations stop. The final display frame includes the whole result
before controls become available again. Android backgrounding or browser
suspension pauses an in-flight cycle without adding more time to it. A final report follows simulation messages,
then state and its fresh timestamp are saved atomically. Sub-second returns are
simulated without log spam. Repeated lifecycle events do not replay a cycle.
Project purchases and allocations remain manual; milestone 15, dismantling and
ending choices stop offline execution so narrative timers remain visible.

Saves and exports contain already simulated progress, never elapsed-time debt.
Closing during reconciliation saves partial results at the current time and
discards the remainder; resuming in the same document can finish that one cycle.
Known-field validation still drops retired `catchUpTicksRemaining` debt. The
version-1 envelope and state schema are unchanged: existing project flags encode
the upgrades. Export/import ignores source timestamps; prestige clears upgrades.
Losing focus alone does not pause a game.

Gameplay uses `random(state)`, a saved Mulberry32 stream. Do not call
`Math.random()` inside game rules. A legacy save receives an initial seed on
migration; subsequent exports preserve the stream. Animation must not consume
gameplay randomness. Combat keeps derived spatial buckets in a `WeakMap`.
The flat grid has an empty one-cell border to prevent wrapping at the edges.
Per-frame counts bound the reused arrays. The alternating roster, row-major
neighbor and roll order, and in-place movement all affect outcomes. The
three-ally limit never skips an enemy. Ships and every outcome remain in
serializable state.

## Commands and rendering

Use `game.act(command, ...arguments)` in event handlers. A command checks live
state, changes it, and returns; the runtime refreshes project availability and
publishes immediately. `purchaseProject` rechecks eligibility and affordability,
so a stale or repeated click cannot charge twice. Keep confirmation dialogs in
the UI before sending a command.

Snapshots copy nested mutable data and reuse unchanged subtrees. Treat them as
read-only. The frame includes the layout revision and offline progress so a
restored game mounts once with the right controls. Charts sample every 100 ms
independently of commands. Each history holds 80 readings. A full, flat series
keeps its identity until its value changes. Price plots show observed bounds,
with a single label for steady values and a stepped trace for wire quotes.
The accessible title includes precise readings even if axis labels round to
the same amount. Logs retain their newest 500 entries.
Combat uses the same battle selection for migration, simulation and display.
The canvas reads the live battle without changing it. Its paint loop stops
when Fleet is hidden, a dialog covers the panel or the battle scrolls out
of view. Returning draws the latest battle. Palette changes refresh the
image, and unchanged ticks skip duplicate paints. With no battle or with reduced motion
enabled, a stationary radio relay takes its place. Only the battle name and
outcome are live announcements. The report keeps the counts and initial ratio.
Tournament highlights stop when the panel or document is hidden or the player
prefers reduced motion. Tournament progress and rewards remain in the engine.

## Persistence contracts

UI strings, project text, artifacts, changelog entries, and generated log messages
resolve through the locale catalog at display time. Language selection uses the
separate `paperclips.locale` preference and does not remount the game or change its
revision. Deferred log messages are transient; readouts are omitted from exports
and ignored on import. Canonical strategy and choice strings remain unchanged in
saves and are mapped to labels when rendered. See [localization](localization.md)
for contribution steps, fallback behavior, and validation commands.

Save migration reconstructs missing battle totals from the selected roster
and its unit scale before the first display or checkpoint. Explicit zero
counts stay zero. Early tournament scorecards used decimal scores, generic
choices and immediate payout. Later saves with pending rewards keep their
one remaining payout. A malformed matrix or reward rejects the candidate
so storage can try the previous checkpoint. Revenue history retains the
last ten one-second samples, and map coordinates are deduplicated in the
same form used for travel.

After migration and before every write, the clock must advance by one whole
tick. A fractional counter would skip scheduled sales and an oversized
counter could repeat an event forever. The same check covers arithmetic
that can overflow even with finite inputs, including combined drone levels,
probe trust costs, cached and quoted holdings, demand, clip rates and the
next revenue sample. Large clip totals and fractional fleets stay valid.
An invalid primary lets the loader try the backup. An invalid import leaves
both checkpoints and the current run in place.

- `upc_v2` is a versioned envelope containing state and `savedAt` in one write.
- On the first launch of this update, the browser keeps the original
  readable record in IndexedDB before autosaves can rotate it away. The
  database creation transaction runs once across all tabs. New games start
  with an empty store. A successful explicit reset clears the record and
  leaves the store in place. Storage errors never block normal play or
  recovery from the two regular slots. Previewing a copy never loads it
  into the active game. Every restore follows the normal import checks.
- An older release may still be writing both slots from an open tab. When
  the worker sees another app window, or window detection is unavailable,
  each successful save also updates one temporary record in IndexedDB.
  Writes start in the same task and request an explicit commit, since the
  page might close immediately. With one window the first save retires the
  temporary record. Later autosaves skip IndexedDB.
- If the temporary record differs from both the loaded game and the live
  primary, one transaction moves it to the alternate slot and retains one
  earlier alternative. A missing pair follows the same path. A reminder
  survives a blank autosave and reload until the player reviews the copies.
  When only the pre-update save remains, the comparison offers that copy.
- An unreadable game or denied storage access allows read-only inspection
  of existing recovery data. It cannot consume the first readable launch.
  After a failed or pending check, a save cannot retire a session that the
  app has never examined. A successful replacement can retire the exact
  session inspected by the player.
- **Compare saves** offers each candidate separately and never decides by
  date or clip count. Switching games requires confirmation and a guarded
  import. The outgoing game becomes the alternate, including progress since
  the last autosave. Reset clears all recovery records. Extra copies depend
  on device storage and may be unavailable after an abrupt shutdown.
- Before saving or exporting, the encoder rejects non-finite numbers, even
  in nested ship, stock and tournament data. JSON would convert them to
  `null`. Both checkpoints survive a failed calculation. A storage failure
  still allows a valid in-memory run to be exported. Older clip prices below
  one cent return to the controls' minimum on load. If such a price already
  left null demand, the next simulation tick recomputes it.
- `upc_v2_backup` retains the previous distinct valid checkpoint. Repeated
  lifecycle events at the same saved state and time skip storage writes.
  Manual saves still verify writability. If a new primary write fails after
  rotating the backup, the runtime tries to restore the previous backup
  while both records still match its writes.
- Each tab compares the primary record with its last successful read or write
  before updating either checkpoint. When it has no valid primary it also
  checks the fallback record. A storage event also triggers this check
  without writing anything. A mismatch blocks saving, importing and
  resetting in that tab. A warning offers an export of the in-memory run.
  This catches stale writers, but localStorage cannot lock simultaneous writes
  by two tabs between the comparison and the write.
- Legacy raw JSON remains readable from browser storage. Clipboard and text
  backups use the same Base64 export. The file picker checks the 8 MiB limit
  before reading, and ignores late reads after another selection or paste.
  The preview decodes a separate state. Only the Import button commits it
  after revalidation. `hydrate.ts` normalizes legacy aliases and discards
  unknown top-level fields.
- A rejected clipboard request can use the selection fallback only for the
  current export. Changing focus, starting another export or dismissing its
  dialog keeps an old request from replacing the current selection. If a
  browser cannot start a download, the dialog offers the same save text.
- Imports and explicit resets validate and persist before replacing live state.
  A failed import or storage write leaves the current run intact.
- When the primary is damaged, a readable backup can repair it on the next
  save. With no readable checkpoint, saving pauses until import or reset.
  The first frame identifies the temporary game and offers the original
  record for download, even if only the backup has data. If the browser
  denies storage access, the player can export the in-memory session.
  Each retry checks both slots before writing.
  A record from an unsupported version gets separate protection. Even when
  an older backup opens, saving and automatic transitions between runs
  cannot overwrite that record. The warning downloads its original UTF-8
  text as Base64 without parsing it into the current schema. If a newer
  format occupies only the backup slot, the current game can keep saving
  to the primary while leaving the backup alone.
- Prestige completes before publication or saving, including when startup
  or import encounters a legacy save between runs. The preview describes the
  destination. A replacement uses one time for the stored checkpoint and the
  engine clock so an immediate save cannot rotate the backup twice. If saving
  an earned prestige fails, the player sees a warning and can keep playing
  the new run in memory.
- Transient log history is reconstructed from progression; final credits are
  reconstructed too. New-game resets retain only documented prestige/artifacts.

For a new persisted field, add its type and default to `state.ts`, add nested
validation/migration if needed, and test an older save without the field. Bump
the envelope version only for incompatible format changes and supply a migration.

## Offline updates

The build plugin in `scripts/offlineWorker.ts` writes `/sw.js` from
`src/service-worker.js`. It includes the exact hashed output paths and a
short list of public app files. A change to the worker, HTML, filenames or
public shell creates a separate cache revision. Keep the list limited to
public assets needed offline.

Vite emits dependencies and locale catalogs separately from the game entry,
which includes the commit ID. All three load together. A revision that only
changes game code can reuse the existing dependencies, translations, styles
and font.

Each worker stages a separate shell. It copies a built asset from the previous
cache only when the URL and response type are usable and the bytes match the
new build's SHA-256 digest. Errors fall back to a fresh download. The browser
verifies the integrity of downloaded bundles, fonts, icons and the manifest.
The worker always requests fresh HTML and checks that it references the
matching script and stylesheets. A partial rollout leaves the previous
version running even if the server responds with a successful status code.

After the first install, opening the game loads the active worker's document
and assets together. The browser checks for updates in the background. A
complete update takes effect on the next navigation without interrupting play.
Activation retires older Paperclips caches. Saves stay in local storage.
The page asks its controlling worker for the installed entry and compares it
with its own script. A different entry enables **Save and load update** in
**More actions**. It reloads the current URL only after a successful manual
save. Returning to an open app after an hour also checks for an update.
The upgrade test exercises mixed releases and failed downloads. The cold-start
test shuts down its own preview server before reopening and restoring a save.

### Released save compatibility

The [market, swarm and fleet checkpoints](../tests/fixtures/9d2d39a/README.md)
come from the released engine. They cover active orders, pending tournament
payouts, artifacts and a battle in progress. `npm run check` opens each record
and verifies it byte for byte at a fixed time. It then compares another
6,401 ticks with the same continuation on the released build.

`npm run test:production` puts these records directly into an existing
origin's browser storage, launches the built app, saves, shuts down the
server and opens a new phone page offline. That second page gets its
game only from the browser. The production check opens a stock profile,
the factory yard and the orbital mill offline. It compares the save and
backup slots again after inspection. No manual import or account is involved.

## Maintainer checks

Use Node.js 24, matching CI, from the existing checkout. `package.json` accepts
Node 24 or newer; later major versions are not the CI baseline.

```sh
npm ci --ignore-scripts
npm audit --include=dev --audit-level=low
npm run dev
```

Development and preview servers bind to `127.0.0.1` by default. Only development
builds include the stage loader and state editor shortcuts. `npm run build`
type-checks and writes the static production output to `dist/`; it does not
publish a web or Android release.

```sh
npm run check                 # Lint, validate locales, run unit tests, type-check and build
npx playwright install chromium
npm run test:browser          # Gameplay, responsive UI, lifecycle and screenshots
npm run test:production       # Previously built PWA: saves, lifecycle and offline reload
npm run benchmark -- 3600     # One simulated hour in four fixed scenarios
npm run verify:simulation     # Fail on any difference from the four reference runs
```

Run the production suite after a current build. CI uses Chromium. To run the
same production checks locally on all three browser engines, use

```sh
npx --no-install playwright install chromium firefox webkit
npm run test:production -- --browser=all
```

Installed-app tests use a fresh loopback origin with HTTP caching disabled.
Stopping the origin forces the service worker to supply the game on reload.
A separate uncached request confirms that the server is unreachable. WebKit
uses this shutdown directly because emulating a disconnected browser also
blocks its local file reads and cached navigations.

Browser suites start their own servers. The development suite uses `scripts/serveBrowserTests.ts` to bundle
JavaScript once with development controls enabled, without writing to `dist`.
It serves the original HTML, CSS and fonts through Vite. Module aliases keep
test imports and the UI on the same game, preferences and display store.
Add any new browser-side module URLs to the entry list. The bundle reduces
network requests on Windows across hundreds of isolated pages. A local
Vite dev server on port 5173 can still be reused outside CI.

Use `openGame(page)` for the first development navigation. It requires HTTP
200 at the loopback root. On Windows, Chromium has occasionally reported
`ERR_NO_BUFFER_SPACE` before the first request received a response. When
both the failed main document request and the navigation error match, the
helper logs the incident, waits for the browser's error page and opens one
fresh connection. A response, another error or a second failure ends that
path. Test assertions, reloads and production navigation never repeat.

On local and hosted Windows runners, traces also showed Chromium receiving
the document and then failing to connect for `/src/main.tsx`. During the first
development load in Windows Chromium, each worker uses Node's pooled HTTP
connections for Vite scripts, stylesheets and fonts on the same loopback port.
It forwards the status and bytes once per request and removes the route after
navigation. Documents, subsequent interactions, other browsers and production
checks use the browser's own connections.

Analytics loads only in production builds. See `playwright.config.ts` and
`playwright.production.config.ts`.
CI uses two Windows runners with Node 24 to split the browser suite. The
first runner also audits dependencies, builds the app and tests the production
output. The second checks the four seeded simulations against commit
`9d2d39a`. Each scenario starts with seed 1234. A failure reports both hashes
and continues through the remaining scenarios. Investigate where the states
first differ before changing gameplay or the reference.

The benchmark keeps its original final-state hash and `snapshotMs` sample
(100 changes to operations). `liveSnapshotMs` measures the median time to
prepare a display frame during 30 seconds of play on an independent copy.
It excludes simulation time and browser rendering. The verification command
compares only state hashes. A slow runner cannot fail the timing samples.

1. Keep game-rule changes in the domain modules and route player input through
   actions. Review changes to tick order, costs, and saved fields explicitly.
2. Use seeded unit regressions for time-dependent behavior. Compare normal ticks
   with scheduled frames; test continued hidden-browser play separately from
   suspension and capped offline returns. Excess absence time must not be banked.
3. Run the browser suite for UI and lifecycle changes and the production suite
   for build, storage, caching, or background-policy changes. Use the benchmark
   when changing frequently executed simulation code.
4. Review screenshot changes on Windows Chromium. Coverage includes all seven
   [stage fixtures](../dev-saves/README.md) at 1280 and 390 px, selected phone tabs
   at 390 and 320 px, and the expanded log. Baselines reflect reviewed UI changes;
   they are not frozen to the pre-refactor design.
5. Check the installed app on an Android device or emulator before reporting
   native validation. Browser viewport and lifecycle emulation cannot establish
   Android Back, gesture navigation, or keyboard behavior on a device.

`projects.ts` assembles the catalog in discovery order. Each module under
`projectCatalog/` keeps a contiguous group of definitions, with triggers,
costs and effects together. The same order drives the UI, including restores
from saves whose active IDs were inserted in a different sequence. Keep IDs
unique and stable across releases. Browser-specific concerns belong outside
`src/game` except for the injected persistence adapter.
