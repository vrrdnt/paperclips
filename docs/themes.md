# Appearance themes

Choose **Theme** in the header's vertical three-dot menu. Selection applies
immediately and leaves the menu open. Escape closes it and restores focus to the
menu button. Density and language remain independent preferences.

| Theme | Treatment |
| --- | --- |
| Graphite (default) | Charcoal steel, orange controls, Plex Mono headings and readouts. |
| Paper | Warm paper surfaces, dark ink, blue accents, serif headings, flat controls. |
| Phosphor | Green terminal palette, IBM Plex Mono, square controls, subtle heading glow. |
| Amber | Warm instrument palette, IBM Plex Mono, inset controls, amber highlights. |
| Blueprint | Navy surfaces, cyan rules, monospace headings, outlined controls, static drafting grid. |

Background decoration is static. It does not cover controls or text. The quantum
instruments use a dark face in every theme. Needle colors match the sample
markers on the shared trace. Channel labels stay readable at both ends of the
scale. Reduced motion switches the gauges to signed readings and removes the
moving trace. The orbit chart and radio relay use the current theme's inks.
Combat uses the same colors and drifter outlines in the animation and its
key. Reduced motion keeps the battle report alongside the stationary relay.

## Preference boundary

`src/browser/theme.ts` owns the stable `Theme` IDs, an external-store subscription,
and the `paperclips.theme` localStorage preference. Initialization happens before
React mounts; unknown values and unavailable storage fall back to Graphite.
Selection works in memory even if storage writes fail. Theme changes update
`data-theme`, native control color scheme, and supported browser toolbar metadata.

Themes never enter GameState, snapshots, exported saves, or prestige data. Import,
reset, and prestige keep the browser preference. Switching updates CSS and the
combat renderer's cached palette, without remounting panels or changing battles.
There is no automatic system-theme selection or cross-device theme synchronization.

## Styling and maintenance

`src/styles/themes.css` defines palette, typography, and decoration tokens.
`src/styles/index.css` lists the component styles in cascade order. Keep shared
controls in `controls.css`, layout in `shell.css`, and mobile overrides in
`responsive.css`.

The workshop stays in Production until the end of the human phase. Its
magnifier opens a larger drawing with four detail views. Each view uses the
same live inventory, upgrades and production actions as the main controls.
The last winding and feed are a single path, drawn from the press back to
the hub so shortening the path pulls the tail into the press.

When the tablet layout has room, two circular details link directly to
Wire and Drive. Each is a crop of the live assembly. The reel percentage
describes the visible spool, so spare wire keeps it at 100%. The drive
shows output per stroke until a motor replaces the hand crank.

Three clips fill the single belt. The first MegaClipper adds a second lane.
New output advances the belt and a clip past the lip finishes falling even
if the press stops. Reduced motion leaves the stock and equipment visible
without turning the shaft, moving the belt or animating a fall. The space
chart keeps its illustrated orbit separate from the linear exploration gauge.
The adjacent controls provide live readings for both drawings.

The fleet receiver uses crosses for probes and diamonds for drifters.
The simulation draws at most 200 markers on each side. Each bar tracks
the share of that side’s markers still fighting. The last loss empties
the bar, even while the flash is visible. The report counts units in
this battle. Losing one marker costs up to the amount shown beside
**Loss per marker**. With reduced motion, the stationary relay replaces
the moving contacts and the report continues to update.

| [Graphite](../tests/browser/appearance.spec.ts-snapshots/receiver-graphite-win32.png) | [Paper](../tests/browser/appearance.spec.ts-snapshots/receiver-paper-win32.png) |
| --- | --- |
| ![White crosses and outlined diamonds on the phone receiver](../tests/browser/appearance.spec.ts-snapshots/receiver-graphite-win32.png) | ![Blue crosses and red diamonds in the same battle on desktop](../tests/browser/appearance.spec.ts-snapshots/receiver-paper-win32.png) |

The Marketing receiver's aerial goes quiet when a whole clip is too expensive
to sell. Its needle shows the order probability. The single and twin presses
light up and show a finished clip when the player owns a machine and has wire.
All three drawings use the theme inks and update without animation timers.

The power illustration shows the live difference between solar generation and
factory and drone demand. The battery gauge reserves the first and last marks
for empty and full. The arrow points into storage while charging and toward the
factory while drawing from storage. A text label and signed MW value accompany it.

The wire mill reads from left to right. Rocks on the belt indicate harvesting,
a solid wire over the drum shows winding, and a finished clip marks a running
press. The readings below give the corresponding rates and the percentage of
factory wire demand met. No motion or color discrimination is needed.

The artifact map marks your current square with a diamond. A check marks a
completed square. The compass needle points from your square to the selection.
Press the compass to center on your square again. Use the arrow keys to explore,
Home or End to cross a row, and Control or Command with Home or End to reach
the first or last square. The dashed route visits unfinished artifact locations.
Inspecting a square is safe. Warp asks for confirmation before restarting the run.

Use semantic tokens for new UI surfaces, text, states, and charts. Fixed channel
colors belong only to illustrations/instrument data with an appropriate contrast
background. The combat canvas reads its CSS palette on mount and theme changes.
Use opaque `#rrggbb` for its background, marker, outline and explosion colors.
Fonts come from the system or the bundled copy of IBM Plex Mono.

## Verification

- `npm run check`: locale catalog checks, TypeScript, unit tests, production build.
- `npm run test:browser`: existing Graphite screenshots, theme switching and game
  isolation, persistence/fallback, keyboard focus, combat recoloring, artifacts,
  contrast, density/layout coverage across phases, and new theme screenshots.
- `npm run test:production`: switching/reloading every theme offline and loading
  the bundled terminal font from the app cache.

Only regenerate theme screenshots after inspecting the intended visual changes.
Do not replace Graphite baselines to hide a theme refactor regression.
