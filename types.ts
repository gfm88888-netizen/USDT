export enum TradeDirection {
  LONG = 'Long',
  SHORT = 'Short',
}

export enum Timeframe {
  M1 = 'M1',
  M5 = 'M5',
  M15 = 'M15',
  H1 = 'H1',
  H4 = 'H4',
}

export enum TradeStatus {
  PENDING = 'Pending',
  ACTIVE = 'Active',
  CLOSED = 'Closed',
}

export enum TradeResult {
  WIN = 'Win',
  LOSS = 'Loss',
  BREAK_EVEN = 'Break-even',
}

// Fixed list of techniques based on user request
export const TECHNIQUE_OPTIONS = [
  '趨勢線',
  'Classic CC',
  'HNSCC',
  'BO CC',
  'HNS',
  'BO',
  'Classic'
];

export interface Trade {
  id: string;
  entryTime: string; // ISO String (進場時間)
  exitTime?: string; // ISO String (出場時間)
  pair: string;      // 交易幣種
  direction: TradeDirection; // 交易方向
  timeframe: Timeframe;      // 交易時段
  
  technique: string[]; // 技術 (Multiple selected from options or custom)
  
  status: TradeStatus; // 狀態
  
  // Financials (Money based)
  expectedProfit: number; // 預計盈利金額
  expectedLoss: number;   // 預計止損金額
  
  actualPnL?: number;        // 實際盈虧
  finalBalanceSnapshot?: number; // Balance after this trade closed
  
  // Legacy fields (optional, kept for compatibility if needed, but UI focuses on Amounts)
  entryPrice?: number;
  tp?: number;
  sl?: number;
  
  // Media
  screenshotUrl?: string; // Base64 or URL
  notes?: string;

  result?: TradeResult;
}

export enum RiskPhase {
  P1_SURVIVAL = 'Survival', // 2k - 10k
  P2_GROWTH = 'Growth',     // 10k - 50k
  P3_WEALTH = 'Wealth',     // 50k - 200k
}

export interface SystemState {
  currentBalance: number;
  startBalance: number;
  allTimeHigh: number;
  trades: Trade[];
  
  // Circuit Breaker State
  isRiskPenalized: boolean; // True if WR < 50% in last 20
  lockoutUntil: number | null; // Timestamp for 72h lockout
  isCompoundingDisabled: boolean; // True if 25% drawdown hit
}

export interface RiskMetrics {
  phase: RiskPhase;
  baseRiskPercent: number;
  effectiveRiskPercent: number; // After penalties
  recommendedRiskAmount: number;
  currentDrawdownPercent: number;
  rollingWinRate: number; // Last 20 trades
  isCircuitBreakerActive: boolean;
  canTrade: boolean;
  lockoutRemainingFormatted: string | null;
}