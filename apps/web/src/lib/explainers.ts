export type ExplainerId =
  | "stage2"
  | "distribution"
  | "rs"
  | "aaa"
  | "vcp"
  | "trendTemplate"
  | "followThrough"
  | "paper"
  | "heat";

export const EXPLAINERS: Record<ExplainerId, { title: string; body: string }> = {
  stage2: {
    title: "What is Stage 2?",
    body: "Stage 2 means the index or stock is in an uptrend: price is above rising 50- and 200-day averages. RupeeRisk prefers Stage 2 setups, not declines (Stage 4).",
  },
  distribution: {
    title: "What is a distribution day?",
    body: "A session where the index falls on heavier volume than the previous day — a sign institutions are selling. Several of these in a few weeks is a warning to raise cash.",
  },
  rs: {
    title: "What is relative strength?",
    body: "A 1–99 score of how this stock moved versus the rest of the list lately. 87 means it was stronger than about 87% of stocks. Leaders usually sit at 80+.",
  },
  aaa: {
    title: "What is an AAA setup?",
    body: "Our strictest filter: all 8 trend-template rules pass, strength 80+, and the stock is close to its 52-week high. Still not a 'buy now' tip — you still wait for a proper pivot.",
  },
  vcp: {
    title: "What is a VCP / pivot?",
    body: "Volatility Contraction Pattern: each pullback gets tighter, then a clear buy point (the pivot) forms at the top of the last tight base. Buy only as price clears that pivot — never chase after it has already run.",
  },
  trendTemplate: {
    title: "What is the Trend Template?",
    body: "Eight price-and-moving-average rules RupeeRisk uses to spot leaders. A stock that fails them is usually not a leader, no matter how exciting the story sounds.",
  },
  followThrough: {
    title: "What is a follow-through day?",
    body: "After a correction, a strong up day (about 1.5%+) on better volume — a classic signal that a new uptrend may be starting. One day is not a green light to go all-in.",
  },
  paper: {
    title: "Why paper trade first?",
    body: "You practice the exact rules with pretend rupees. The scorecard (win rate, biggest loss) tells you if the method fits you before real money is at risk.",
  },
  heat: {
    title: "What is portfolio heat?",
    body: "How much you would lose if every open stop-loss hit on the same day. Keep this small so one bad day cannot wreck the account.",
  },
};
