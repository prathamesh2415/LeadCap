/**
 * RupeeRisk trading principles — short lines shown on Mausam (educational, no third-party branding).
 */
export type TraderQuote = {
  id: string;
  text: string;
  theme: "risk" | "trend" | "selection" | "patience" | "process" | "mindset";
};

export const TRADER_QUOTES: TraderQuote[] = [
  {
    id: "risk-1",
    theme: "risk",
    text: "The most important thing is to protect your capital. Losses are part of the game — big losses are optional.",
  },
  {
    id: "risk-2",
    theme: "risk",
    text: "Always know your risk before you enter. If you don’t know where you’ll get out, you don’t have a trade.",
  },
  {
    id: "risk-3",
    theme: "risk",
    text: "Cut your losers short and let your winners run — that is how you stay in the game long enough to win.",
  },
  {
    id: "trend-1",
    theme: "trend",
    text: "Trade with the trend. The Trend Template keeps you on the right side of Stage 2 leadership.",
  },
  {
    id: "trend-2",
    theme: "trend",
    text: "Buy stocks that are already acting right — strong relative strength, above key moving averages, near highs.",
  },
  {
    id: "trend-3",
    theme: "trend",
    text: "Stage 2 is where the real money is made. Don’t force buys in a Stage 4 decline.",
  },
  {
    id: "selection-1",
    theme: "selection",
    text: "Focus on the leadership — the strongest names in the strongest groups, not the laggards hoping for a bounce.",
  },
  {
    id: "selection-2",
    theme: "selection",
    text: "A stock near its high with institutional demand beats a cheap stock that keeps making new lows.",
  },
  {
    id: "selection-3",
    theme: "selection",
    text: "Relative strength matters. You want names that are outperforming the market, not dragging behind it.",
  },
  {
    id: "patience-1",
    theme: "patience",
    text: "Wait for the setup. Forcing trades when conditions are wrong is how accounts die.",
  },
  {
    id: "patience-2",
    theme: "patience",
    text: "When the market is under pressure, cash is a position. Protecting capital is progress.",
  },
  {
    id: "patience-3",
    theme: "patience",
    text: "Missed opportunities hurt pride. Large losses hurt your account. Choose wisely.",
  },
  {
    id: "process-1",
    theme: "process",
    text: "Have a plan before the open: market health, a short list, entry, stop, and size — then execute without drama.",
  },
  {
    id: "process-2",
    theme: "process",
    text: "Specific entry points beat guessing. Checklist first, emotion second.",
  },
  {
    id: "process-3",
    theme: "process",
    text: "Volume confirms demand. Price alone can lie; price with volume tells a clearer story.",
  },
  {
    id: "mindset-1",
    theme: "mindset",
    text: "Consistency beats brilliance. Follow the same rules every day — especially on the days you feel lucky.",
  },
  {
    id: "mindset-2",
    theme: "mindset",
    text: "The market doesn’t care what you paid. It only cares what you do next.",
  },
  {
    id: "mindset-3",
    theme: "mindset",
    text: "Great traders are made in drawdowns — by sticking to risk rules when it feels hardest.",
  },
  {
    id: "mindset-4",
    theme: "mindset",
    text: "You don’t need to catch every move. You need to catch the right moves with controlled risk.",
  },
  {
    id: "selection-4",
    theme: "selection",
    text: "Leaders often lead the advance. Study strength where institutional money is rotating.",
  },
];

/** Stable daily quote (calendar day). */
export function quoteOfDay(date = new Date()): TraderQuote {
  const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return TRADER_QUOTES[hash % TRADER_QUOTES.length]!;
}

export function quoteByTheme(theme: TraderQuote["theme"]): TraderQuote {
  const pool = TRADER_QUOTES.filter((q) => q.theme === theme);
  return pool[Math.floor(Math.random() * pool.length)] ?? TRADER_QUOTES[0]!;
}
