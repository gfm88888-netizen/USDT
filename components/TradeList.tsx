import React, { useState, useMemo } from 'react';
import { Trade, TradeResult, TradeStatus, TradeDirection, TECHNIQUE_OPTIONS } from '../types';
import { formatCurrency } from '../utils/calculations';
import { 
  ArrowUpRight, ArrowDownRight, Eye, Edit2, 
  Search, Filter, Settings, Check, ChevronDown, 
  X, Trash2, ListFilter, SlidersHorizontal
} from 'lucide-react';

interface TradeListProps {
  trades: Trade[];
  onEdit: (trade: Trade) => void;
}

type ColumnKey = 'time' | 'pair' | 'direction' | 'technique' | 'expected' | 'status' | 'pnl' | 'actions';

const TradeList: React.FC<TradeListProps> = ({ trades, onEdit }) => {
  // --- Filtering State ---
  const [filterText, setFilterText] = useState('');
  const [filterDirection, setFilterDirection] = useState<string>('all');
  const [filterResult, setFilterResult] = useState<string>('all');
  const [filterTechnique, setFilterTechnique] = useState<string>('all');
  
  // --- UI State ---
  const [showMobileOverlay, setShowMobileOverlay] = useState(false);
  const [showColumnSettings, setShowColumnSettings] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<ColumnKey>>(new Set([
    'time', 'pair', 'direction', 'technique', 'expected', 'status', 'pnl', 'actions'
  ]));

  // --- Processed Trades (Filter + Sort) ---
  const filteredTrades = useMemo(() => {
    return trades.filter(trade => {
      const matchText = trade.pair.toLowerCase().includes(filterText.toLowerCase()) ||
                        (trade.notes || '').toLowerCase().includes(filterText.toLowerCase());
      const matchDir = filterDirection === 'all' || trade.direction === filterDirection;
      const matchResult = filterResult === 'all' || trade.result === filterResult || (filterResult === 'Active' && trade.status === TradeStatus.ACTIVE);
      const matchTech = filterTechnique === 'all' || (Array.isArray(trade.technique) ? trade.technique.includes(filterTechnique) : trade.technique === filterTechnique);
      
      return matchText && matchDir && matchResult && matchTech;
    }).sort((a, b) => new Date(b.entryTime).getTime() - new Date(a.entryTime).getTime());
  }, [trades, filterText, filterDirection, filterResult, filterTechnique]);

  const toggleColumn = (key: ColumnKey) => {
    const next = new Set(visibleColumns);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setVisibleColumns(next);
  };

  const getStatusDisplay = (trade: Trade) => {
    if (trade.status === TradeStatus.ACTIVE) return <span className="text-yellow-400 animate-pulse">進行中</span>;
    if (trade.result === TradeResult.WIN) return <span className="text-emerald-500 font-bold">止盈 (Win)</span>;
    if (trade.result === TradeResult.LOSS) return <span className="text-rose-500 font-bold">止損 (Loss)</span>;
    if (trade.result === TradeResult.BREAK_EVEN) return <span className="text-gray-400 font-bold">保本 (BE)</span>;
    return <span className="text-gray-500">已平倉</span>;
  };

  const columns: { key: ColumnKey; label: string; align?: 'left' | 'center' | 'right' }[] = [
    { key: 'time', label: '時間' },
    { key: 'pair', label: '幣種' },
    { key: 'direction', label: '方向/時段' },
    { key: 'technique', label: '策略技術' },
    { key: 'expected', label: '預計盈虧', align: 'right' },
    { key: 'status', label: '狀態結果', align: 'center' },
    { key: 'pnl', label: '實際盈虧', align: 'right' },
    { key: 'actions', label: '操作', align: 'center' },
  ];

  const clearFilters = () => {
    setFilterText('');
    setFilterDirection('all');
    setFilterResult('all');
    setFilterTechnique('all');
  };

  const hasActiveFilters = filterText !== '' || filterDirection !== 'all' || filterResult !== 'all' || filterTechnique !== 'all';

  return (
    <div className="space-y-4">
      {/* --- Desktop & Mobile Header Bar --- */}
      <div className="bg-bloomberg-dark/50 border border-bloomberg-border p-3 rounded-lg flex gap-3 items-center">
        {/* Search Input (Visible on all) */}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-bloomberg-muted" size={16} />
          <input 
            type="text"
            placeholder="搜尋幣種或備註..."
            className="w-full bg-black/40 border border-bloomberg-border rounded-full py-2 pl-10 pr-4 text-xs text-white outline-none focus:border-emerald-500 transition-all"
            value={filterText}
            onChange={e => setFilterText(e.target.value)}
          />
        </div>

        {/* Desktop Filter Selects (Hidden on small screens) */}
        <div className="hidden lg:flex gap-2">
          <select 
            className="bg-black/40 border border-bloomberg-border rounded-md px-3 py-1.5 text-xs text-gray-300 outline-none hover:border-gray-500 cursor-pointer"
            value={filterDirection}
            onChange={e => setFilterDirection(e.target.value)}
          >
            <option value="all">所有方向</option>
            <option value={TradeDirection.LONG}>做多 (Long)</option>
            <option value={TradeDirection.SHORT}>做空 (Short)</option>
          </select>

          <select 
            className="bg-black/40 border border-bloomberg-border rounded-md px-3 py-1.5 text-xs text-gray-300 outline-none hover:border-gray-500 cursor-pointer"
            value={filterResult}
            onChange={e => setFilterResult(e.target.value)}
          >
            <option value="all">所有結果</option>
            <option value="Active">進行中</option>
            <option value={TradeResult.WIN}>止盈 (Win)</option>
            <option value={TradeResult.LOSS}>止損 (Loss)</option>
            <option value={TradeResult.BREAK_EVEN}>保本 (BE)</option>
          </select>

          <select 
            className="bg-black/40 border border-bloomberg-border rounded-md px-3 py-1.5 text-xs text-gray-300 outline-none hover:border-gray-500 cursor-pointer"
            value={filterTechnique}
            onChange={e => setFilterTechnique(e.target.value)}
          >
            <option value="all">所有策略</option>
            {TECHNIQUE_OPTIONS.map(tech => <option key={tech} value={tech}>{tech}</option>)}
          </select>
        </div>

        {/* Toggle Button for Mobile Adjustments */}
        <button 
          onClick={() => setShowMobileOverlay(true)}
          className={`lg:hidden p-2 rounded-md border flex items-center gap-2 text-xs transition-all ${hasActiveFilters ? 'bg-emerald-600/20 border-emerald-500 text-emerald-400' : 'bg-black/40 border-bloomberg-border text-gray-400'}`}
        >
          <SlidersHorizontal size={16} />
          <span>調整</span>
        </button>

        {/* Desktop Column Settings Toggle */}
        <div className="hidden lg:block relative">
          <button 
            onClick={() => setShowColumnSettings(!showColumnSettings)}
            className={`p-2 rounded-md border transition-all ${showColumnSettings ? 'bg-emerald-600/20 border-emerald-500 text-emerald-400' : 'bg-black/40 border-bloomberg-border text-gray-400 hover:text-white'}`}
          >
            <Settings size={16} />
          </button>
          
          {showColumnSettings && (
            <div className="absolute right-0 top-full mt-2 w-48 bg-bloomberg-dark border border-bloomberg-border rounded-lg shadow-2xl z-40 p-2">
              <div className="text-[10px] text-bloomberg-muted uppercase px-2 py-1 border-b border-bloomberg-border mb-1">顯示欄位</div>
              {columns.map(col => (
                <button
                  key={col.key}
                  onClick={() => toggleColumn(col.key)}
                  className="w-full flex items-center justify-between px-2 py-1.5 rounded hover:bg-white/5 text-xs transition-colors"
                >
                  <span className={visibleColumns.has(col.key) ? 'text-white' : 'text-gray-500'}>{col.label}</span>
                  {visibleColumns.has(col.key) && <Check size={14} className="text-emerald-500" />}
                </button>
              ))}
            </div>
          )}
        </div>

        {hasActiveFilters && (
          <button 
            onClick={clearFilters}
            className="p-2 text-rose-500 hover:bg-rose-500/10 rounded-md transition-all"
            title="清除篩選"
          >
            <Trash2 size={16} />
          </button>
        )}
      </div>

      {/* --- Mobile Adjustment Overlay (Modal) --- */}
      {showMobileOverlay && (
        <div className="fixed inset-0 z-[100] bg-black flex flex-col">
          <div className="p-4 border-b border-bloomberg-border flex justify-between items-center bg-bloomberg-dark">
            <h3 className="font-bold text-white flex items-center gap-2">
              <SlidersHorizontal size={18} /> 篩選與顯示設置
            </h3>
            <button onClick={() => setShowMobileOverlay(false)} className="text-gray-400 hover:text-white"><X size={24} /></button>
          </div>
          
          <div className="flex-1 overflow-y-auto p-4 space-y-8">
            {/* Filter Section */}
            <section className="space-y-4">
              <h4 className="text-[10px] uppercase tracking-widest text-emerald-500 font-bold">數據篩選</h4>
              
              <div className="space-y-3">
                <div>
                  <label className="block text-xs text-bloomberg-muted mb-1.5">交易方向</label>
                  <div className="grid grid-cols-3 gap-2">
                    {['all', TradeDirection.LONG, TradeDirection.SHORT].map(dir => (
                      <button 
                        key={dir}
                        onClick={() => setFilterDirection(dir)}
                        className={`py-2 rounded border text-xs font-medium transition-all ${filterDirection === dir ? 'bg-emerald-600 border-emerald-500 text-white' : 'bg-slate-900 border-slate-700 text-gray-400'}`}
                      >
                        {dir === 'all' ? '全部' : dir === 'Long' ? '做多' : '做空'}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-bloomberg-muted mb-1.5">交易結果</label>
                  <div className="grid grid-cols-2 gap-2">
                    {['all', 'Active', TradeResult.WIN, TradeResult.LOSS].map(res => (
                      <button 
                        key={res}
                        onClick={() => setFilterResult(res)}
                        className={`py-2 rounded border text-xs font-medium transition-all ${filterResult === res ? 'bg-emerald-600 border-emerald-500 text-white' : 'bg-slate-900 border-slate-700 text-gray-400'}`}
                      >
                        {res === 'all' ? '全部結果' : res === 'Active' ? '進行中' : res === 'Win' ? '獲利止盈' : '虧損止損'}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-bloomberg-muted mb-1.5">策略技術</label>
                  <select 
                    className="w-full bg-slate-900 border border-slate-700 rounded p-3 text-white outline-none"
                    value={filterTechnique}
                    onChange={e => setFilterTechnique(e.target.value)}
                  >
                    <option value="all">所有策略</option>
                    {TECHNIQUE_OPTIONS.map(tech => <option key={tech} value={tech}>{tech}</option>)}
                  </select>
                </div>
              </div>
            </section>

            {/* Column Section */}
            <section className="space-y-4">
              <h4 className="text-[10px] uppercase tracking-widest text-emerald-500 font-bold">欄位顯示 (優先調整自訂顯示)</h4>
              <div className="grid grid-cols-2 gap-2">
                {columns.map(col => (
                  <button
                    key={col.key}
                    onClick={() => toggleColumn(col.key)}
                    className={`flex items-center justify-between p-3 rounded border text-xs transition-all ${visibleColumns.has(col.key) ? 'bg-slate-800 border-emerald-500 text-white' : 'bg-slate-900 border-slate-800 text-gray-600'}`}
                  >
                    <span>{col.label}</span>
                    {visibleColumns.has(col.key) && <Check size={14} className="text-emerald-500" />}
                  </button>
                ))}
              </div>
            </section>
          </div>

          <div className="p-4 border-t border-bloomberg-border bg-bloomberg-dark flex gap-3">
            <button 
              onClick={() => { clearFilters(); setShowMobileOverlay(false); }}
              className="flex-1 py-3 text-gray-400 text-sm font-bold border border-slate-800 rounded-lg"
            >
              重置
            </button>
            <button 
              onClick={() => setShowMobileOverlay(false)}
              className="flex-2 w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold rounded-lg shadow-lg"
            >
              套用設定 (顯示 {filteredTrades.length} 筆)
            </button>
          </div>
        </div>
      )}

      {/* --- Table Container --- */}
      <div className="overflow-x-auto bg-bloomberg-dark border border-bloomberg-border rounded-lg shadow-xl scrollbar-thin">
        <table className="w-full text-left text-sm text-bloomberg-text font-mono min-w-[700px]">
          <thead className="bg-black/50 text-[10px] uppercase text-bloomberg-muted border-b border-bloomberg-border">
            <tr>
              {columns.map(col => visibleColumns.has(col.key) && (
                <th key={col.key} className={`p-3 font-medium ${col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'}`}>
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-bloomberg-border">
            {filteredTrades.map((trade) => (
              <tr key={trade.id} className="hover:bg-white/5 transition-colors group">
                {visibleColumns.has('time') && (
                  <td className="p-3 text-xs text-bloomberg-muted">
                    {new Date(trade.entryTime).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute:'2-digit'})}
                  </td>
                )}
                {visibleColumns.has('pair') && (
                  <td className="p-3">
                    <div className="font-bold text-white whitespace-nowrap">{trade.pair}</div>
                  </td>
                )}
                {visibleColumns.has('direction') && (
                  <td className="p-3">
                    <div className={`flex items-center gap-1 text-xs whitespace-nowrap ${trade.direction === 'Long' ? 'text-bloomberg-green' : 'text-bloomberg-red'}`}>
                      {trade.direction === 'Long' ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
                      {trade.direction === 'Long' ? '做多' : '做空'}
                    </div>
                    <div className="text-[10px] text-bloomberg-muted mt-0.5">{trade.timeframe}</div>
                  </td>
                )}
                {visibleColumns.has('technique') && (
                  <td className="p-3">
                    <div className="flex flex-wrap gap-1 max-w-[180px]">
                      {Array.isArray(trade.technique) ? (
                        trade.technique.map((tech, idx) => (
                          <span key={idx} className="bg-slate-800/80 px-1.5 py-0.5 rounded text-[9px] text-emerald-400 border border-emerald-900/30 whitespace-nowrap">
                            {tech}
                          </span>
                        ))
                      ) : (
                        <span className="bg-slate-800/80 px-1.5 py-0.5 rounded text-[9px] text-emerald-400 border border-emerald-900/30 whitespace-nowrap">
                          {trade.technique}
                        </span>
                      )}
                    </div>
                  </td>
                )}
                {visibleColumns.has('expected') && (
                  <td className="p-3 text-right text-[10px]">
                    <div className="text-emerald-400/80 whitespace-nowrap">TP: {formatCurrency(trade.expectedProfit || 0)}</div>
                    <div className="text-rose-400/80 whitespace-nowrap">SL: {formatCurrency(trade.expectedLoss || 0)}</div>
                  </td>
                )}
                {visibleColumns.has('status') && (
                  <td className="p-3 text-center text-[11px] whitespace-nowrap">
                    {getStatusDisplay(trade)}
                  </td>
                )}
                {visibleColumns.has('pnl') && (
                  <td className="p-3 text-right whitespace-nowrap">
                    {trade.status === TradeStatus.CLOSED ? (
                      <span className={`font-bold ${
                        (trade.actualPnL || 0) > 0 ? 'text-bloomberg-green' : 
                        (trade.actualPnL || 0) < 0 ? 'text-bloomberg-red' : 'text-gray-400'
                      }`}>
                        {(trade.actualPnL || 0) > 0 ? '+' : ''}{formatCurrency(trade.actualPnL || 0)}
                      </span>
                    ) : (
                      <span className="text-[10px] text-bloomberg-muted italic">未結算</span>
                    )}
                  </td>
                )}
                {visibleColumns.has('actions') && (
                  <td className="p-3 text-center">
                    <div className="flex items-center justify-center gap-1.5">
                      {trade.screenshotUrl && (
                        <button 
                          onClick={() => window.open(trade.screenshotUrl, '_blank')}
                          className="p-1.5 hover:bg-slate-800 rounded text-gray-500 hover:text-emerald-400 transition"
                          title="查看截圖"
                        >
                          <Eye size={14} />
                        </button>
                      )}
                      <button 
                        onClick={() => onEdit(trade)}
                        className="p-1.5 hover:bg-slate-800 rounded text-gray-500 hover:text-emerald-400 transition"
                        title="編輯決策"
                      >
                        <Edit2 size={14} />
                      </button>
                    </div>
                  </td>
                )}
              </tr>
            ))}
            {filteredTrades.length === 0 && (
              <tr>
                <td colSpan={columns.filter(c => visibleColumns.has(c.key)).length} className="p-12 text-center text-bloomberg-muted italic">
                  找不到符合條件的交易決策。
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      
      {/* --- Legend/Stats Footer --- */}
      <div className="flex flex-col md:flex-row justify-between text-[10px] text-bloomberg-muted px-2 gap-2">
        <div>顯示 {filteredTrades.length} / {trades.length} 筆紀錄</div>
        <div className="flex flex-wrap gap-4">
            <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-emerald-500"></div> 獲利</span>
            <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-rose-500"></div> 虧損</span>
            <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-yellow-500"></div> 進行中</span>
        </div>
      </div>
    </div>
  );
};

export default TradeList;