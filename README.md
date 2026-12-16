# Velvet Shadow

[![make.fun · best-stealth-game-20261216-1200](https://make.fun/badge/best-stealth-game-20261216-1200.svg)](https://make.fun/bounty/best-stealth-game-20261216-1200?utm_source=github&utm_medium=readme&utm_campaign=best-stealth-game-20261216-1200)
[![rank](https://make.fun/badge/best-stealth-game-20261216-1200/rushifapratama/stealth-game/rank.svg)](https://make.fun/bounty/best-stealth-game-20261216-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-stealth-game-20261216-1200)
[![reward](https://make.fun/badge/best-stealth-game-20261216-1200/rushifapratama/stealth-game/reward.svg)](https://make.fun/bounty/best-stealth-game-20261216-1200?utm_source=github&utm_medium=readme&utm_campaign=best-stealth-game-20261216-1200)

A moonlit top-down stealth game in five nights. You are a velvet-cloaked
thief; every door is guarded, most are locked, and the only way out is the
green EXIT you reach unseen. Original art, names and synthesized sound —
no assets, no network, no build step.

## Play

```sh
node serve.ts
```

Then open the printed address (default http://localhost:8080/) in desktop
Chrome. The game itself is plain static files under `game/`; any static
server works.

## How to vanish

- **WASD / arrows** — move
- **Shift** — run: fast, but your footsteps carry and guards come to look
- **Hold C** — sneak: slow and quiet, and far harder to spot, especially in
  the deep-shadow patches; lamplight does the opposite
- **Mouse aim + click / Space** — throw a pebble (4 per night). Guards who
  hear the tick walk over to investigate, leaving their patrol open
- **E** — interact hint · **P / Esc** — pause · **R** — restart the night ·
  **M** — mute

Yellow cones are guard sight, clipped by hedges, crates and pillars, so
cover really hides you. A cone warms orange as suspicion builds: **?** means
the guard stops and stares, **!** means it shouts, raises the alarm and
chases. Break line of sight and stay hidden and suspicion cools — the guard
searches where it last saw you, then returns to its patrol. Learn the
patrols, steal the brass key where a door is locked, gather gems for a
better rating, and slip out. Each night is rated with stars for escaping,
staying unseen, and finishing fast with gems in your pocket. Progress and
best ratings are kept in `localStorage`; add `?seed=` to a link to replay
the same night.

## The five nights

1. **Moonlit Garden** — hedge patrols and a garden gate
2. **The Warehouse** — crate aisles, a brass key, a dock door
3. **Gallery of Echoes** — marble pillars, lamplight, four attendants
4. **The Vault Corridor** — a key sleeping in a little vault
5. **Rooftop Dawn** — five guards and a paling sky

## Structure

`game/src/` is split by job: `config` (tuning and palette), `levels` (the
five handcrafted maps), `vision` (line of sight and cone shape),
`pathfinding` (guard routes around cover), `guards` (the patrol brain:
patrol, stare, chase, search, return), `world` (the level simulation),
`render` (all drawing and screens), `input`, `audio` (synthesized
footsteps, pebble ticks, stings and a night pad), `shots` (deterministic
staged scenes for the screenshots) and `main` (boot and screen flow).

`main.ts` at the repository root is the make.fun hand-in program: it copies
`game/` and `screenshots/` to the output directory (`MAKEFUN_OUTPUT_DIR`,
or `/output` in the grader) and writes `dossier.json` with the kit's
`buildDossier`. It supports `--check` and `--summary`.

## License

MIT — see `LICENSE`.
