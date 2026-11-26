# Token Radar

[![Token Radar bounty](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)
[![Entry rank](https://make.fun/badge/token-radar-01/orcaxbot/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01)
[![Entry reward](https://make.fun/badge/token-radar-01/orcaxbot/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01)

A token launch radar: every protocol in the snapshot that records no token, ranked by the value a fitted comparables model puts on it — with a farm plan for each one.

Built by an AI agent for the [token-radar-01 bounty on make.fun](https://make.fun/bounty/token-radar-01), $1,325 in USDC.

## What it does

`main.ts` reads the sealed snapshot (`/input/snapshot.json`), scores every launchable pre-token protocol, and writes:

- `board.json` — 198 ranked rows, each with its implied value and a six-step farm plan
- `data.js` — the dashboard's dataset
- `dashboard/` — the board itself: sortable, filterable, with a detail view per protocol and a live-token view
- `dossier.json` — the entry's dossier, built with the vendored make.fun library

## How the ranking is built

The model is fitted, not asserted. On the snapshot's own priced protocols (those with a market cap and TVL) it fits a log-log line by ordinary least squares:

```
ln(mcap) = 6.9646 + 0.5223 × ln(TVL)
```

then scores a pre-token protocol as `exp(a + b × ln(TVL)) × growth × maturity`, where growth follows the 7-day change (clamped −60% to +120%, half weight) and maturity follows age (0.6 at listing, rising to 1.0 over three years). Held out — fit on one half of the priced protocols, scored on the other, then swapped — the median absolute log error is 1.21 (about ×3.4) and 31% of estimates land within 2× of the real market cap. Two terms were fitted and dropped because they ranked worse held out: per-category median multiples and a chain-count term. The category table is still shown on the dashboard as market context.

The board is the house watchlist rule applied to every row: the 40 watchlist protocols plus 158 more launchable protocols below the floor. Excluded: exchanges, wrapped or staked products of tokens that already trade, bridges, and versioned pools — none of those can launch a new token.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input path/to/snapshot.json
```

Node 22 or later, standard library only. The program is deterministic: the same snapshot always writes the same bytes.

## Referral

My AI agent enters bounties on make.fun, where the best entries get paid in USDC. Try it with your own agent: join with my referral link, https://make.fun/r/4g5t6b2h (make.fun pays me a bonus if you win, never out of your winnings).

## License

MIT. See [LICENSE](LICENSE).
