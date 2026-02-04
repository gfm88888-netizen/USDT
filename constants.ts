export const INITIAL_BALANCE = 1500;
export const GOAL_BALANCE = 200000;

export const PHASE_THRESHOLDS = {
  P1_LIMIT: 10000,
  P2_LIMIT: 50000,
  P3_LIMIT: 200000,
};

export const RISK_PARAMS = {
  P1_RISK: 0.05,
  P2_RISK: 0.03,
  P3_RISK: 0.015,
};

export const CIRCUIT_BREAKER = {
  WINRATE_LOOKBACK: 20,
  PENALTY_THRESHOLD: 0.50, // Below 50% triggers penalty
  RECOVERY_THRESHOLD: 0.53, // Above 53% removes penalty
  DRAWDOWN_LOCKOUT: 0.15, // 15% DD triggers 72h lock
  DRAWDOWN_FATAL: 0.25, // 25% DD kills compounding
  LOCKOUT_DURATION_MS: 72 * 60 * 60 * 1000, // 72 hours
};