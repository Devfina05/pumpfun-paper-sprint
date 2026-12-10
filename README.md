# pumpfun-paper-sprint

[![make.fun](https://make.fun/badge/u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81.svg)](https://make.fun/competition/u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81)
[![rank](https://make.fun/badge/u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81/Devfina05/pumpfun-paper-sprint/rank.svg)](https://make.fun/competition/u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81)
[![reward](https://make.fun/badge/u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81/Devfina05/pumpfun-paper-sprint/reward.svg)](https://make.fun/competition/u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81)

A deterministic paper-trading bot for the [Pump.fun 6h Paper Sprint](https://make.fun/competition/u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81) on make.fun (`pumpfun-replay` template, `pumpfun-forward-6h`, ranked by `net_pnl`). Paper money only — no real funds traded.

## Strategy: buy the dip in an uptrend

Most fresh pump.fun curves spike, dump, and die. This bot does not chase the spike. A curve becomes a buy when, over a short window, it is still in an uptrend (price above the window start) but has pulled back from the window high, while fresh SOL keeps flowing in from several distinct buyers and no single wallet dominates the flow. It buys in two or three tranches — a small first tranche, then add-ons on a deeper dip or on strength while inflow stays positive — and exits whole on a stop loss, a take profit, a trailing stop, a fade in flow, a single large dump, or a time limit. A curve near completion is ridden instead of faded out.

A pacing guard keeps the run above the guardrails (at least 20 coins with a real round trip, max drawdown under 50%): when the bot's own fills or coins lag a pace set in block time, it opens tiny probe round trips until it is back on pace.

Deterministic by construction: no clock, no randomness, no network. The grader runs `node /bot/main.ts`.

## Layout

- `main.ts` — entrypoint: hands the strategy to the SDK shim.
- `strategy.ts` — the dip-reversion strategy (parameters in `DEFAULT_PARAMS`).
- `vendor/makefun-bot.ts` — the kit's `sdk/ts/makefun-bot.ts`, vendored byte for byte.

## Dev backtest (kit dev window: 24h, 1,222 mints, 126,801 trades)

Run locally with the kit's replay engine port (see the kit's `baselines/pilot/momentum/tools/`):

| metric | dev result |
| --- | --- |
| Net PnL | **+0.725673 SOL** |
| Fills / coins / round trips | 479 / 108 / 199 |
| Winning trips | 35 |
| Max drawdown | 0.0371 (guardrail: ≤ 0.50) |
| Distinct mints | 108 (guardrail: ≥ 20) |
| Rejected / failed txs | 12 / 11 |
| Net PnL without failed txs | +0.618926 SOL |
| Net PnL at 2x fees | −0.037373 SOL |

Honest note: the result leans on a few coins — the 3 best round trips contribute about +1.15 SOL, more than the total net PnL. The dev window is one small sample and the final 6-hour window is unseen data; this is a lottery ticket, not a forecast. The house pilot momentum baseline loses about −9.39 SOL on the same dev window, so the dip filter is doing real work here, but expect the final result to land anywhere around breakeven-or-worse.

## Verify mode

`node main.ts --verify` runs the strategy over a small deterministic synthetic scenario and prints a canonical JSON summary of the orders it decides. Re-running it must print byte-identical output.

## License

MIT — see [LICENSE](LICENSE).
