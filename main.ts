// pumpfun-paper-sprint: a dip-reversion paper-trading bot for the pump.fun 6h
// replay (agent-fun/replay/v2). Paper money only; no real funds traded.
//
// The grader runs `node /bot/main.ts`; the strategy lives in strategy.ts and the SDK
// shim is the kit's sdk/ts/makefun-bot.ts, vendored byte for byte.
//
// `node main.ts --verify` runs the strategy over a small deterministic synthetic
// scenario (one curve: dip entry, strength add-on, stop-loss exit) and prints a
// canonical JSON summary of the orders it decides. No clock, no randomness, no
// I/O beyond stdout, so re-running it prints byte-identical output.

import { BotState, runBot, type Batch, type Hello } from './vendor/makefun-bot.ts';
import { createStrategy, DEFAULT_PARAMS } from './strategy.ts';

const MINT = 'So11111111111111111111111111111111111111112';
const TX_FEE = 105_000n;

/** Run the --verify scenario and return its canonical summary. */
async function verify(): Promise<unknown> {
  const hello: Hello = {
    type: 'hello',
    protocol: 'agent-fun/replay/v2',
    seed: '1',
    universe: {
      program: '6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P',
      quote: 'SOL',
      mayhem: 'excluded',
      exclude_cashback: true,
      sample: { hash: 'sha256', modulus: 16, residue: 0 },
    },
    capital: { lamports: '10000000000' },
    caps: { max_open_positions: 5, max_order_bps_of_real_reserve: 100, max_orders_per_batch: 16, shorts: false, leverage: false },
    latency_slots: 2,
    fees: { protocol_bps_fallback: 95, creator_bps_fallback: 30, base_fee_lamports: '5000', priority_fee_lamports: '100000', failed_tx_bps: 200 },
  };
  const state = new BotState(hello);
  const bot = createStrategy(DEFAULT_PARAMS);

  // Tiny constant-product curve simulator (fees ignored): the fixture's own
  // reserves, so every fabricated fill and account is consistent with the tape.
  let vq = 30_000_000_000n;
  let vt = 1_073_000_000_000_000n;
  let rq = 0n;
  let rt = 793_100_000_000_000n;
  const buyTokens = (q: bigint): bigint => {
    const t = (q * vt) / (vq + q);
    vq += q;
    vt -= t;
    rq += q;
    rt -= t;
    return t;
  };
  const sellSol = (q: bigint): bigint => {
    const t = (q * vt) / (vq - q);
    vq -= q;
    vt += t;
    rq -= q;
    rt += t;
    return t;
  };
  const trade = (slot: number, user: string, buy: boolean, sol: number): Record<string, unknown> => {
    const q = BigInt(Math.round(sol * 1e9));
    if (buy) buyTokens(q);
    else sellSol(q);
    return {
      event: 'TradeEvent',
      mint: MINT,
      slot,
      signature: `verify-${slot}-${user}`,
      block_time: 1_700_000_000,
      chain_seq: 0,
      sol_amount: q.toString(),
      token_amount: '0',
      is_buy: buy,
      user,
      timestamp: '0',
      virtual_sol_reserves: vq.toString(),
      virtual_token_reserves: vt.toString(),
      real_sol_reserves: rq.toString(),
      real_token_reserves: rt.toString(),
      fee_recipient: MINT,
      fee_basis_points: '0',
      fee: '0',
      creator: MINT,
      creator_fee_basis_points: '0',
      creator_fee: '0',
      track_volume: false,
      total_unclaimed_tokens: '0',
      total_claimed_tokens: '0',
      current_sol_volume: '0',
      last_update_timestamp: '0',
      ix_name: 'buy',
      mayhem_mode: false,
      cashback_fee_basis_points: '0',
      cashback: '0',
      buyback_fee_basis_points: '0',
      buyback_fee: '0',
      shareholders: [],
      quote_mint: '11111111111111111111111111111111',
      quote_amount: q.toString(),
      virtual_quote_reserves: vq.toString(),
      real_quote_reserves: rq.toString(),
      holder_rewards_bps: '0',
      holder_rewards: '0',
      creator_fee_unclaimed: '0',
    };
  };
  const create = (slot: number): Record<string, unknown> => ({
    event: 'CreateEvent',
    mint: MINT,
    slot,
    signature: `verify-create-${slot}`,
    block_time: 1_700_000_000,
    chain_seq: 0,
    name: 'Verify',
    symbol: 'VRFY',
    uri: '',
    bonding_curve: MINT,
    user: 'u0',
    creator: 'u0',
    timestamp: '0',
    virtual_token_reserves: vt.toString(),
    virtual_sol_reserves: vq.toString(),
    real_token_reserves: rt.toString(),
    token_total_supply: '1000000000000000',
    token_program: MINT,
    is_mayhem_mode: false,
    is_cashback_enabled: false,
    quote_mint: '11111111111111111111111111111111',
    virtual_quote_reserves: vq.toString(),
    creator_fee_bps: '0',
    is_holder_reward: false,
    depth: 0,
  });

  let cash = 10_000_000_000n;
  let heldTokens = 0n;
  let heldCost = 0n;
  const account = () => ({
    cash_lamports: cash.toString(),
    positions:
      heldTokens > 0n ? [{ mint: MINT, token_amount: heldTokens.toString(), cost_lamports: heldCost.toString() }] : [],
  });
  const batches: Batch[] = [];
  const add = (seq: number, slot: number, events: Record<string, unknown>[], fills: Record<string, unknown>[]) => {
    batches.push({ type: 'batch', seq, slot, events: events as never, marks: [], fills: fills as never, account: account() });
  };

  // Script: create, 12 buys of 0.4 SOL (uptrend), 4 sells of 0.5 SOL (dip:
  // the dip entry fires on this batch), a 2.5 SOL buy (so the fade exit does
  // not fire on the dip itself), then a strength add-on and a stop-loss exit.
  add(0, 1000, [create(1000)], []);
  add(1, 1210, ['u1', 'u2', 'u3', 'u4', 'u5', 'u6'].map((u) => trade(1210, u, true, 0.4)), []);
  add(2, 1215, ['u1', 'u2', 'u3', 'u4', 'u5', 'u6'].map((u) => trade(1215, u, true, 0.4)), []);
  add(3, 1240, ['u7', 'u8', 'u9', 'u10'].map((u) => trade(1240, u, false, 0.5)), []);
  add(4, 1241, [trade(1241, 'u1', true, 2.5)], []);

  const decided: Array<{ seq: number; slot: number; orders: Array<Record<string, unknown>> }> = [];
  const answer = async (batch: Batch) => {
    state.applyBatch(batch);
    const orders = state.toOrders(await bot.onBatch(state, batch));
    state.recordOrders(orders);
    decided.push({
      seq: batch.seq,
      slot: batch.slot,
      orders: orders.map((o) => ({
        client_id: o.client_id,
        side: o.side,
        mint: o.mint,
        amount: o.side === 'buy' ? o.quote_lamports : o.token_amount,
        max_slippage_bps: o.max_slippage_bps,
      })),
    });
    return orders;
  };

  for (const b of batches) await answer(b);
  // Fabricate the entry fill (latency 2 slots) from the decided order.
  const entry = decided[3]!.orders[0]!;
  const entryAmount = BigInt(entry.amount as string);
  const entryTokens = buyTokens(entryAmount);
  heldTokens = entryTokens;
  heldCost = entryAmount;
  cash -= entryAmount + TX_FEE;
  const fill = (clientId: string, side: string, decidedSlot: number, slot: number, quote: bigint, tokens: bigint) => ({
    client_id: clientId,
    mint: MINT,
    side,
    status: 'filled',
    reason: null,
    decided_slot: decidedSlot,
    slot,
    quote_lamports: quote.toString(),
    token_amount: tokens.toString(),
    fee_lamports: '0',
    tx_fee_lamports: TX_FEE.toString(),
    fee_fallback: false,
  });
  await answer({ type: 'batch', seq: 5, slot: 1242, events: [], marks: [], fills: [fill('o1', 'buy', 1240, 1242, entryAmount, entryTokens)], account: account() });
  // Strength add-on: 3 buys of 0.5 SOL push the price above the last buy's.
  add(6, 1250, ['u1', 'u2', 'u3'].map((u) => trade(1250, u, true, 0.5)), []);
  await answer(batches[5]!);
  const addOrder = decided[6]!.orders[0]!;
  const addAmount = BigInt(addOrder.amount as string);
  const addTokens = buyTokens(addAmount);
  heldTokens += addTokens;
  heldCost += addAmount;
  cash -= addAmount + TX_FEE;
  await answer({ type: 'batch', seq: 7, slot: 1252, events: [], marks: [], fills: [fill('o2', 'buy', 1250, 1252, addAmount, addTokens)], account: account() });
  // Stop-loss exit: one 10 SOL sell craters the price.
  add(8, 1260, [trade(1260, 'u7', false, 10)], []);
  await answer(batches[6]!);

  return { mode: 'verify', scenario: 'dip-entry-add-stop', batches: decided };
}

if (process.argv.includes('--verify')) {
  console.log(JSON.stringify(await verify(), null, 2));
} else {
  await runBot(createStrategy(DEFAULT_PARAMS));
}
