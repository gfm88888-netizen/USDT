import { Trade, TradeResult, RiskPhase, SystemState, RiskMetrics, TradeStatus } from '../types';
import { PHASE_THRESHOLDS, RISK_PARAMS, CIRCUIT_BREAKER } from '../constants';

export const calculatePhase = (balance: number): RiskPhase => {
  if (balance < PHASE_THRESHOLDS.P1_LIMIT) return RiskPhase.P1_SURVIVAL;
  if (balance < PHASE_THRESHOLDS.P2_LIMIT) return RiskPhase.P2_GROWTH;
  return RiskPhase.P3_WEALTH;
};

export const calculateBaseRisk = (phase: RiskPhase): number => {
  switch (phase) {
    case RiskPhase.P1_SURVIVAL: return RISK_PARAMS.P1_RISK;
    case RiskPhase.P2_GROWTH: return RISK_PARAMS.P2_RISK;
    case RiskPhase.P3_WEALTH: return RISK_PARAMS.P3_RISK;
    default: return RISK_PARAMS.P3_RISK;
  }
};

export const calculateDrawdown = (currentBalance: number, allTimeHigh: number): number => {
  if (allTimeHigh === 0) return 0;
  return (allTimeHigh - currentBalance) / allTimeHigh;
};

export const calculateRollingWinRate = (trades: Trade[]): number => {
  const closedTrades = trades
    .filter(t => t.status === TradeStatus.CLOSED)
    .sort((a, b) => new Date(b.entryTime).getTime() - new Date(a.entryTime).getTime()) // Newest first
    .slice(0, CIRCUIT_BREAKER.WINRATE_LOOKBACK);

  if (closedTrades.length === 0) return 0;

  const wins = closedTrades.filter(t => t.result === TradeResult.WIN).length;
  // Break-even is neutral, not a loss, but usually WinRate = Wins / Total.
  // We'll treat BE as neutral (not adding to numerator, adding to denominator).
  return wins / closedTrades.length;
};

export const formatCurrency = (val: number) => {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val);
};

export const formatPercent = (val: number) => {
  return `${(val * 100).toFixed(2)}%`;
};

// Returns formatted string HH:MM:SS remaining
export const getLockoutRemaining = (lockoutUntil: number | null): string | null => {
  if (!lockoutUntil) return null;
  const now = Date.now();
  const diff = lockoutUntil - now;
  if (diff <= 0) return null;

  const hours = Math.floor(diff / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((diff % (1000 * 60)) / 1000);

  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
};