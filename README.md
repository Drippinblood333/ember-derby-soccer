# Ember Derby — 5 v 5 arcade soccer

An original top-down arcade soccer game, drawn entirely on canvas with no
libraries and no network requests. Ember FC (orange) against Azure FC
(blue): two minutes on the clock, goals, a scoreboard, a crowd that jumps
when the net ripples, and a full-time result.

## Play

- Move: WASD or arrow keys (you control the Ember player nearest the ball)
- Shoot: `Space` — or click deep in the attacking half
- Pass: `X` — or click anywhere else to play the ball there
- Pause: `P` — Mute: `M` — Play again after full time: `R`
- Difficulty: pick Amateur, Pro or World Class on the title screen (keys 1–3)

## Run it

```sh
node serve.ts            # serves game/ on http://localhost:8080
```

Screenshots are staged renders of the game's own code:

```sh
node shoot.mjs http://localhost:8080 screenshots
```

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to `/output` and writes `/output/dossier.json` with the
vendored make.fun library. Built for the make.fun best-soccer-game bounty.
