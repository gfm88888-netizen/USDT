import React, { useState, useEffect, useMemo } from 'react';
import { 
  Trade, SystemState, RiskMetrics, TradeStatus, RiskPhase, TradeResult 
} from './types';
import { 
  calculatePhase, calculateBaseRisk, calculateDrawdown, 
  calculateRollingWinRate, formatCurrency, formatPercent, getLockoutRemaining 
} from './utils/calculations';
import { INITIAL_BALANCE, CIRCUIT_BREAKER, GOAL_BALANCE } from './constants';
import MetricsCard from './components/MetricsCard';
import TradeChart from './components/TradeChart';
import TradeList from './components/TradeList';
import TradeForm from './components/TradeForm';
import { 
  ShieldAlert, TrendingUp, Activity, 
  PlusCircle, Download, Upload, X, AlertOctagon, ChevronRight,
  FileSpreadsheet, Hash
} from 'lucide-react';

function App() {
  // --- State Management ---
  const [state, setState] = useState<SystemState>(() => {
    try {
      const saved = localStorage.getItem('tradeAuditPro_v3');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error("Failed to load state", e);
    }
    return {
      currentBalance: INITIAL_BALANCE,
      startBalance: INITIAL_BALANCE,
      allTimeHigh: INITIAL_BALANCE,
      trades: [],
      isRiskPenalized: false,
      lockoutUntil: null,
      isCompoundingDisabled: false,
    };
  });

  const [showForm, setShowForm] = useState(false);
  const [editingTrade, setEditingTrade] = useState<Trade | null>(null);
  const [showRiskWarning, setShowRiskWarning] = useState(false);
  const [now, setNow] = useState(Date.now()); 
  
  const [showBalanceModal, setShowBalanceModal] = useState(false);
  const [tempBalance, setTempBalance] = useState('');

  // --- Derived State: Current Balance Calculation ---
  const currentBalance = useMemo(() => {
    const totalPnL = state.trades.reduce((sum, trade) => {
      if (trade.status === TradeStatus.CLOSED && trade.actualPnL) {
        return sum + trade.actualPnL;
      }
      return sum;
    }, 0);
    return state.startBalance + totalPnL;
  }, [state.startBalance, state.trades]);

  // --- Effects ---
  useEffect(() => {
    localStorage.setItem('tradeAuditPro_v3', JSON.stringify({
      ...state,
      currentBalance 
    }));
  }, [state, currentBalance]);

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  // --- Risk Engine ---
  const metrics: RiskMetrics = useMemo(() => {
    const phase = calculatePhase(currentBalance);
    const baseRisk = calculateBaseRisk(phase);
    const drawdown = calculateDrawdown(currentBalance, state.allTimeHigh);
    const rollingWR = calculateRollingWinRate(state.trades);
    
    const effectiveRisk = state.isRiskPenalized 
      ? baseRisk / 2 
      : (state.isCompoundingDisabled ? 0 : baseRisk);

    const lockoutRemaining = getLockoutRemaining(state.lockoutUntil);
    const isLocked = lockoutRemaining !== null;

    return {
      phase,
      baseRiskPercent: baseRisk,
      effectiveRiskPercent: effectiveRisk,
      recommendedRiskAmount: currentBalance * effectiveRisk,
      currentDrawdownPercent: drawdown,
      rollingWinRate: rollingWR,
      isCircuitBreakerActive: state.isRiskPenalized || isLocked || state.isCompoundingDisabled,
      canTrade: !isLocked,
      lockoutRemainingFormatted: lockoutRemaining
    };
  }, [state, currentBalance, now]);

  useEffect(() => {
    let newState = { ...state };
    let changed = false;

    // Track All-Time High
    if (currentBalance > state.allTimeHigh) {
      newState.allTimeHigh = currentBalance;
      changed = true;
    }

    const rollingWR = calculateRollingWinRate(state.trades);
    
    // Low Win Rate Penalty
    if (state.isRiskPenalized) {
      if (rollingWR >= CIRCUIT_BREAKER.RECOVERY_THRESHOLD) {
        newState.isRiskPenalized = false;
        changed = true;
      }
    } else {
      const closedCount = state.trades.filter(t => t.status === TradeStatus.CLOSED).length;
      if (closedCount >= 5 && rollingWR < CIRCUIT_BREAKER.PENALTY_THRESHOLD) {
        newState.isRiskPenalized = true;
        changed = true;
      }
    }

    // Drawdown Protections
    const dd = calculateDrawdown(currentBalance, state.allTimeHigh);
    
    // fatal drawdown (25%+)
    if (dd >= CIRCUIT_BREAKER.DRAWDOWN_FATAL && !state.isCompoundingDisabled) {
      newState.isCompoundingDisabled = true;
      changed = true;
    }

    // lockout drawdown (15%+)
    if (dd >= CIRCUIT_BREAKER.DRAWDOWN_LOCKOUT && dd < CIRCUIT_BREAKER.DRAWDOWN_FATAL) {
      const isCurrentlyLocked = state.lockoutUntil && state.lockoutUntil > Date.now();
      if (!isCurrentlyLocked && state.lockoutUntil === null) {
          newState.lockoutUntil = Date.now() + CIRCUIT_BREAKER.LOCKOUT_DURATION_MS;
          changed = true;
      }
    } else if (dd < CIRCUIT_BREAKER.DRAWDOWN_LOCKOUT && state.lockoutUntil && state.lockoutUntil < Date.now()) {
        newState.lockoutUntil = null;
        changed = true;
    }

    if (changed) {
      setState(newState);
    }
  }, [currentBalance, state.trades.length]);

  // --- Handlers ---
  const handleLogTradeClick = () => {
      setEditingTrade(null);
      if (!metrics.canTrade) {
          setShowRiskWarning(true);
      } else {
          setShowForm(true);
      }
  };

  const recalculateAllSnapshots = (start: number, trades: Trade[]) => {
      const sorted = [...trades].sort((a, b) => new Date(a.entryTime).getTime() - new Date(b.entryTime).getTime());
      let running = start;
      sorted.forEach(t => {
          if (t.status === TradeStatus.CLOSED && t.actualPnL !== undefined) {
              running += t.actualPnL;
              t.finalBalanceSnapshot = running;
          } else {
              t.finalBalanceSnapshot = undefined;
          }
      });
      return sorted.sort((a, b) => new Date(b.entryTime).getTime() - new Date(a.entryTime).getTime());
  };

  const handleSaveTrade = (tradeData: any) => {
    let updatedTrades;
    if (editingTrade) {
        updatedTrades = state.trades.map(t => t.id === editingTrade.id ? { ...t, ...tradeData } : t);
        setEditingTrade(null);
    } else {
        const newTrade: Trade = { ...tradeData, id: crypto.randomUUID() };
        updatedTrades = [newTrade, ...state.trades];
    }
    
    // Always recalculate snapshots to keep chart in sync
    const syncedTrades = recalculateAllSnapshots(state.startBalance, updatedTrades);
    setState(prev => ({ ...prev, trades: syncedTrades }));
    setShowForm(false);
  };

  const handleExportCSV = () => {
    if (state.trades.length === 0) {
      alert("沒有交易紀錄可供導出。");
      return;
    }

    const headers = ["ID", "進場時間", "出場時間", "幣種", "方向", "時段", "技術策略", "狀態", "結果", "預計獲利", "預計止損", "實際盈虧", "備註"];
    const rows = state.trades.map(t => [
      t.id,
      new Date(t.entryTime).toLocaleString(),
      t.exitTime ? new Date(t.exitTime).toLocaleString() : '--',
      t.pair,
      t.direction,
      t.timeframe,
      `"${(Array.isArray(t.technique) ? t.technique.join('; ') : t.technique).replace(/"/g, '""')}"`,
      t.status,
      t.result || '--',
      t.expectedProfit,
      t.expectedLoss,
      t.actualPnL || 0,
      `"${(t.notes || '').replace(/"/g, '""')}"`
    ]);

    const csvContent = "\uFEFF" + [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `trade_audit_${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleEditClick = (trade: Trade) => {
      setEditingTrade(trade);
      setShowForm(true);
  };

  const openBalanceModal = () => {
      setTempBalance(state.startBalance.toString());
      setShowBalanceModal(true);
  };

  const handleUpdateBalance = (e: React.FormEvent) => {
      e.preventDefault();
      const val = parseFloat(tempBalance);
      if (!isNaN(val)) {
          setState(prev => {
            const syncedTrades = recalculateAllSnapshots(val, prev.trades);
            const totalPnL = syncedTrades.reduce((sum, t) => (t.status === TradeStatus.CLOSED && t.actualPnL) ? sum + t.actualPnL : sum, 0);
            const newCurrentBalance = val + totalPnL;
            
            // To prevent triggering the risk protocol (drawdown) when manually adjusting balance:
            // We set allTimeHigh to the new currentBalance.
            return { 
                ...prev, 
                startBalance: val, 
                trades: syncedTrades,
                allTimeHigh: newCurrentBalance // Sync ATH to new balance to reset drawdown calculation
            };
          });
      }
      setShowBalanceModal(false);
  };

  const getProgressWidth = () => {
      const progress = ((currentBalance - INITIAL_BALANCE) / (GOAL_BALANCE - INITIAL_BALANCE)) * 100;
      return Math.min(Math.max(progress, 0), 100);
  };

  const PHASE_DISPLAY = {
      [RiskPhase.P1_SURVIVAL]: '生存期 (Survival)',
      [RiskPhase.P2_GROWTH]: '成長期 (Growth)',
      [RiskPhase.P3_WEALTH]: '財富期 (Wealth)'
  };

  return (
    <div className={`min-h-screen bg-black text-gray-200 font-sans pb-10 ${metrics.isCircuitBreakerActive ? 'shadow-[inset_0_0_50px_rgba(220,38,38,0.2)]' : ''}`}>
      
      <header className="border-b border-bloomberg-border bg-bloomberg-dark sticky top-0 z-30 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="bg-emerald-600 p-1.5 rounded"><TrendingUp size={20} className="text-white" /></div>
            <div>
                <h1 className="font-bold text-lg tracking-tight text-white leading-none">Trade Audit Pro</h1>
                <div className="text-[10px] text-bloomberg-muted uppercase tracking-widest">交易決策審計系統</div>
            </div>
          </div>

          <div className="flex-1 w-full md:max-w-md mx-4">
             <div className="flex justify-between text-[10px] text-bloomberg-muted mb-1 font-mono uppercase tracking-tighter">
                <span>P1: 生存</span><span>P2: 成長</span><span>P3: 財富</span>
             </div>
             <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden relative">
                 <div className="absolute left-[5%] w-0.5 h-full bg-slate-600 z-10"></div>
                 <div className="absolute left-[25%] w-0.5 h-full bg-slate-600 z-10"></div>
                 <div className="h-full bg-gradient-to-r from-emerald-800 to-emerald-500 transition-all duration-1000" style={{ width: `${getProgressWidth()}%` }} />
             </div>
          </div>

          <div className="flex items-center gap-3">
            <button onClick={handleLogTradeClick} className="flex items-center gap-2 px-4 py-1.5 rounded-full font-bold bg-emerald-600 hover:bg-emerald-500 text-white text-sm active:scale-95 transition-all">
                <PlusCircle size={16} /> 紀錄交易
            </button>
            <div className="h-6 w-px bg-bloomberg-border mx-1 hidden md:block"></div>
            <div className="flex items-center gap-1">
                <button onClick={handleExportCSV} className="p-2 hover:bg-slate-800 rounded text-emerald-400" title="導出 Excel"><FileSpreadsheet size={18} /></button>
                <label className="cursor-pointer p-2 hover:bg-slate-800 rounded text-gray-400" title="匯入"><Upload size={18} /><input type="file" className="hidden" accept=".json" onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = (re) => {
                        try {
                            const json = JSON.parse(re.target?.result as string);
                            if (json.startBalance !== undefined) setState(json);
                        } catch (err) { alert("Format Error"); }
                    };
                    reader.readAsText(file);
                }} /></label>
                <button onClick={() => {
                    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify({...state, currentBalance}));
                    const downloadAnchorNode = document.createElement('a');
                    downloadAnchorNode.setAttribute("href", dataStr);
                    downloadAnchorNode.setAttribute("download", `audit_backup_${new Date().toISOString().slice(0,10)}.json`);
                    downloadAnchorNode.click();
                }} className="p-2 hover:bg-slate-800 rounded text-gray-400" title="導出"><Download size={18} /></button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        {metrics.isCircuitBreakerActive && (
            <div className="bg-red-900/20 border border-red-500/50 p-4 rounded-lg flex items-start gap-4 animate-alarm">
                <ShieldAlert className="text-red-500 shrink-0" size={32} />
                <div>
                    <h3 className="text-red-400 font-bold uppercase tracking-wider text-sm">風控協議已啟動</h3>
                    <ul className="text-xs text-red-200/80 list-disc list-inside mt-1 space-y-1">
                        {state.isRiskPenalized && <li>勝率偏低。單筆風險已減半。</li>}
                        {metrics.lockoutRemainingFormatted && <li>回撤保護中。剩餘時間: <span className="font-mono text-white">{metrics.lockoutRemainingFormatted}</span></li>}
                        {state.isCompoundingDisabled && <li>致命回撤。已停止複利模式。</li>}
                    </ul>
                </div>
            </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
            <MetricsCard title="帳戶餘額 (Balance)" value={formatCurrency(currentBalance)} subValue={`本金: ${formatCurrency(state.startBalance)}`} icon={<Activity size={20} />} onEdit={openBalanceModal} />
            <MetricsCard title="目前交易次數" value={state.trades.length.toString()} subValue={`已平倉: ${state.trades.filter(t => t.status === TradeStatus.CLOSED).length}`} icon={<Hash size={20} />} />
            <MetricsCard title="風險階段" value={PHASE_DISPLAY[metrics.phase]} subValue={`基礎: ${formatPercent(metrics.baseRiskPercent)}`} icon={<TrendingUp size={20} />} />
            <MetricsCard title="建議風險金額" value={formatCurrency(metrics.recommendedRiskAmount)} subValue={`實際: ${formatPercent(metrics.effectiveRiskPercent)}`} alert={state.isRiskPenalized} />
            <MetricsCard title="績效表現" value={`勝率: ${formatPercent(metrics.rollingWinRate)}`} subValue={`回撤: ${formatPercent(metrics.currentDrawdownPercent)}`} alert={metrics.currentDrawdownPercent > 0.10} />
            <div className="md:col-span-3 lg:col-span-5">
                <TradeChart trades={state.trades} currentBalance={currentBalance} startBalance={state.startBalance} />
            </div>
        </div>

        <div className="border-t border-bloomberg-border pt-6">
            <TradeList trades={state.trades} onEdit={handleEditClick} />
        </div>
      </main>

      {showRiskWarning && (
          <div className="fixed inset-0 bg-black/90 flex items-center justify-center z-[100] p-4 backdrop-blur-md">
              <div className="bg-bloomberg-dark border border-red-500/50 rounded-2xl w-full max-w-md p-6 text-center space-y-4">
                  <div className="w-20 h-20 bg-red-500/20 rounded-full flex items-center justify-center mx-auto animate-pulse"><AlertOctagon size={48} className="text-red-500" /></div>
                  <h3 className="text-2xl font-bold text-white">風控鎖定中</h3>
                  <p className="text-gray-400 text-sm">回撤保護期建議冷靜：<span className="text-white font-mono">{metrics.lockoutRemainingFormatted}</span></p>
                  <div className="flex flex-col gap-2 pt-2">
                      <button onClick={() => { setShowRiskWarning(false); setShowForm(true); }} className="w-full py-3 bg-red-600 hover:bg-red-500 text-white rounded-xl font-bold">強制記錄</button>
                      <button onClick={() => setShowRiskWarning(false)} className="w-full py-3 text-gray-400">遵循建議暫停</button>
                  </div>
              </div>
          </div>
      )}

      {showForm && <TradeForm balance={currentBalance} recommendedRisk={metrics.recommendedRiskAmount} rollingWinRate={metrics.rollingWinRate} onClose={() => { setShowForm(false); setEditingTrade(null); }} onSave={handleSaveTrade} initialData={editingTrade} />}

      {showBalanceModal && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
              <div className="bg-bloomberg-dark border border-bloomberg-border rounded-xl w-full max-w-sm p-6 space-y-6">
                  <h3 className="text-lg font-bold text-white">調整起始本金</h3>
                  <form onSubmit={handleUpdateBalance} className="space-y-4">
                      <div className="relative">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 font-mono">$</span>
                          <input type="number" step="0.01" required className="w-full bg-slate-900 border border-slate-700 rounded p-3 pl-7 text-white font-mono text-xl" value={tempBalance} onChange={e => setTempBalance(e.target.value)} autoFocus />
                      </div>
                      <div className="flex justify-end gap-3">
                          <button type="button" onClick={() => setShowBalanceModal(false)} className="px-4 py-2 text-gray-400">取消</button>
                          <button type="submit" className="px-4 py-2 bg-emerald-600 text-white rounded font-bold">確認</button>
                      </div>
                  </form>
              </div>
          </div>
      )}
    </div>
  );
}

export default App;