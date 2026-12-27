export interface NseChargeBreakdown {
  buy_turnover: number;
  sell_turnover: number;
  total_turnover: number;
  brokerage: number;
  stt: number;
  exchange_txn: number;
  sebi: number;
  stamp_duty: number;
  gst: number;
  regulatory_charges: number;
  slippage: number;
  total_charges: number;
  gross_pnl: number;
  net_pnl: number;
  breakeven_points: number;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export function computeNseIntradayCharges(
  entryPrice: number,
  exitPrice: number,
  qty: number,
  direction: 'BUY' | 'SHORT' = 'BUY',
  slippageBps = 5
): NseChargeBreakdown {
  if (qty <= 0 || entryPrice <= 0 || exitPrice <= 0) {
    return {
      buy_turnover: 0,
      sell_turnover: 0,
      total_turnover: 0,
      brokerage: 0,
      stt: 0,
      exchange_txn: 0,
      sebi: 0,
      stamp_duty: 0,
      gst: 0,
      regulatory_charges: 0,
      slippage: 0,
      total_charges: 0,
      gross_pnl: 0,
      net_pnl: 0,
      breakeven_points: 0,
    };
  }

  const isBuy = direction === 'BUY';
  const buyPrice = isBuy ? entryPrice : exitPrice;
  const sellPrice = isBuy ? exitPrice : entryPrice;

  const buyTurnover = buyPrice * qty;
  const sellTurnover = sellPrice * qty;
  const totalTurnover = buyTurnover + sellTurnover;

  const brokerage = Math.min(20, buyTurnover * 0.0003) + Math.min(20, sellTurnover * 0.0003);
  const stt = sellTurnover * 0.00025;
  const exchangeTxn = totalTurnover * 0.0000297;
  const sebi = totalTurnover * 0.000001;
  const stampDuty = buyTurnover * 0.00003;
  const gst = 0.18 * (brokerage + exchangeTxn + sebi);

  const regulatoryCharges = brokerage + stt + exchangeTxn + sebi + stampDuty + gst;
  const slippage = totalTurnover * (slippageBps / 10000);
  const totalCharges = regulatoryCharges + slippage;

  const grossPnl = isBuy ? (exitPrice - entryPrice) * qty : (entryPrice - exitPrice) * qty;
  const netPnl = grossPnl - totalCharges;

  return {
    buy_turnover: r2(buyTurnover),
    sell_turnover: r2(sellTurnover),
    total_turnover: r2(totalTurnover),
    brokerage: r2(brokerage),
    stt: r2(stt),
    exchange_txn: r2(exchangeTxn),
    sebi: r2(sebi),
    stamp_duty: r2(stampDuty),
    gst: r2(gst),
    regulatory_charges: r2(regulatoryCharges),
    slippage: r2(slippage),
    total_charges: r2(totalCharges),
    gross_pnl: r2(grossPnl),
    net_pnl: r2(netPnl),
    breakeven_points: r2(totalCharges / qty),
  };
}

export function solveTargetForNetProfit(
  entryPrice: number,
  qty: number,
  targetNetProfit: number,
  direction: 'BUY' | 'SHORT' = 'BUY',
  slippageBps = 5
) {
  if (qty <= 0 || entryPrice <= 0) {
    return {
      target_price: entryPrice,
      move_points: 0,
      move_pct: 0,
      gross_needed: 0,
      charges: computeNseIntradayCharges(0, 0, 0, direction, slippageBps),
    };
  }
  const isBuy = direction === 'BUY';
  const sign = isBuy ? 1 : -1;
  let exitPrice = entryPrice + sign * ((targetNetProfit + 15) / qty);

  for (let i = 0; i < 18; i++) {
    if (exitPrice <= 0.05) {
      exitPrice = 0.05;
      break;
    }
    const res = computeNseIntradayCharges(entryPrice, exitPrice, qty, direction, slippageBps);
    const diff = targetNetProfit - res.net_pnl;
    if (Math.abs(diff) < 0.02) break;
    exitPrice += sign * (diff / qty);
  }

  const tick = 0.05;
  exitPrice = isBuy ? Math.ceil(exitPrice / tick) * tick : Math.max(tick, Math.floor(exitPrice / tick) * tick);
  const charges = computeNseIntradayCharges(entryPrice, exitPrice, qty, direction, slippageBps);

  return {
    target_price: r2(exitPrice),
    move_points: r2(Math.abs(exitPrice - entryPrice)),
    move_pct: Math.round((Math.abs(exitPrice - entryPrice) / entryPrice) * 100000) / 1000,
    gross_needed: charges.gross_pnl,
    charges,
  };
}
