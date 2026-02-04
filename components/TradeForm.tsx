import React, { useState, useEffect, useMemo } from 'react';
import { Trade, TradeDirection, TradeStatus, Timeframe, TradeResult, TECHNIQUE_OPTIONS } from '../types';
import { X, Save, Upload, Calendar, Calculator, MessageSquare, Plus, Check, Info } from 'lucide-react';

interface TradeFormProps {
  onSave: (trade: Omit<Trade, 'id'> & { id?: string }) => void;
  onClose: () => void;
  balance: number;
  recommendedRisk: number;
  rollingWinRate: number;
  initialData?: Trade | null;
}

const TradeForm: React.FC<TradeFormProps> = ({ onSave, onClose, balance, recommendedRisk, rollingWinRate, initialData }) => {
  // Current time for defaults
  const now = new Date();
  const nowString = new Date(now.getTime() - (now.getTimezoneOffset() * 60000)).toISOString().slice(0, 16);

  // Helper to format existing date strings to input value
  const formatDateForInput = (isoString?: string) => {
      if (!isoString) return '';
      const d = new Date(isoString);
      return new Date(d.getTime() - (d.getTimezoneOffset() * 60000)).toISOString().slice(0, 16);
  };

  // Determine initial status for UI
  const getInitialUiStatus = () => {
      if (!initialData) return 'ACTIVE';
      if (initialData.status === TradeStatus.ACTIVE) return 'ACTIVE';
      if (initialData.result === TradeResult.WIN) return 'WIN';
      if (initialData.result === TradeResult.LOSS) return 'LOSS';
      return 'ACTIVE';
  };

  // --- Suggested R:R Calculation ---
  const suggestedRR = useMemo(() => {
      // Logic: If WR >= 50%, suggest 1:1.0 (min). 
      // If WR < 50%, suggest at least 1:1.2. 
      // For more safety, we also calculate the mathematical break-even RR: (1-WR)/WR
      if (rollingWinRate >= 0.5) return 1.0;
      
      const mathBE = rollingWinRate > 0 ? (1 - rollingWinRate) / rollingWinRate : 2.0;
      // We want to be better than break-even, so we take the higher of 1.2 or mathBE + small margin
      return Math.max(1.2, parseFloat((mathBE + 0.1).toFixed(2)));
  }, [rollingWinRate]);

  // Form State
  const [entryTime, setEntryTime] = useState(initialData ? formatDateForInput(initialData.entryTime) : nowString);
  const [exitTime, setExitTime] = useState(initialData ? formatDateForInput(initialData.exitTime) : '');
  const [pair, setPair] = useState(initialData?.pair || 'XAU/USDT');
  const [direction, setDirection] = useState<TradeDirection>(initialData?.direction || TradeDirection.LONG);
  const [timeframe, setTimeframe] = useState<Timeframe>(initialData?.timeframe || Timeframe.M5);
  
  // Multi-select Technique state
  const [selectedTechniques, setSelectedTechniques] = useState<string[]>(
    Array.isArray(initialData?.technique) ? initialData.technique : 
    (initialData?.technique ? [initialData.technique as any] : [])
  );
  const [customTechnique, setCustomTechnique] = useState('');

  const [expectedProfit, setExpectedProfit] = useState<string>(initialData?.expectedProfit?.toString() || '');
  const [expectedLoss, setExpectedLoss] = useState<string>(initialData?.expectedLoss?.toString() || '');
  
  // Risk:Reward ratio state
  const [riskReward, setRiskReward] = useState<string>(() => {
      if (initialData?.expectedProfit && initialData?.expectedLoss && initialData.expectedLoss !== 0) {
          return (initialData.expectedProfit / initialData.expectedLoss).toFixed(2);
      }
      return suggestedRR.toFixed(2);
  });
  
  const [uiStatus, setUiStatus] = useState<'ACTIVE' | 'WIN' | 'LOSS'>(getInitialUiStatus());
  const [actualPnL, setActualPnL] = useState<string>(initialData?.actualPnL?.toString() || '');
  const [notes, setNotes] = useState(initialData?.notes || '');

  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(initialData?.screenshotUrl || null);

  // Initialize with recommended values ONLY if new trade
  useEffect(() => {
    if (!initialData && recommendedRisk && !expectedLoss) {
        const initialLoss = recommendedRisk.toFixed(2);
        const initialRR = suggestedRR;
        setExpectedLoss(initialLoss);
        setRiskReward(initialRR.toFixed(2));
        setExpectedProfit((recommendedRisk * initialRR).toFixed(2));
    }
  }, [recommendedRisk, suggestedRR, initialData]);

  // Handle preview URL generation
  useEffect(() => {
    if (screenshotFile) {
      const url = URL.createObjectURL(screenshotFile);
      setPreviewUrl(url);
      return () => URL.revokeObjectURL(url);
    }
  }, [screenshotFile]);

  // Calculation Handlers
  const handleLossChange = (val: string) => {
      setExpectedLoss(val);
      const loss = parseFloat(val);
      const profit = parseFloat(expectedProfit);
      if (!isNaN(loss) && !isNaN(profit) && loss !== 0) {
          setRiskReward((profit / loss).toFixed(2));
      }
  };

  const handleProfitChange = (val: string) => {
      setExpectedProfit(val);
      const profit = parseFloat(val);
      const loss = parseFloat(expectedLoss);
      if (!isNaN(profit) && !isNaN(loss) && loss !== 0) {
          setRiskReward((profit / loss).toFixed(2));
      }
  };

  const handleRRChange = (val: string) => {
      setRiskReward(val);
      const rr = parseFloat(val);
      const loss = parseFloat(expectedLoss);
      if (!isNaN(loss) && !isNaN(rr)) {
          setExpectedProfit((loss * rr).toFixed(2));
      }
  };

  const toggleTechnique = (tech: string) => {
    setSelectedTechniques(prev => 
      prev.includes(tech) ? prev.filter(t => t !== tech) : [...prev, tech]
    );
  };

  const addCustomTechnique = () => {
    const trimmed = customTechnique.trim();
    if (trimmed && !selectedTechniques.includes(trimmed)) {
      setSelectedTechniques(prev => [...prev, trimmed]);
      setCustomTechnique('');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pair) return;

    if (screenshotFile) {
        const reader = new FileReader();
        reader.onloadend = () => {
            submitData(reader.result as string);
        };
        reader.readAsDataURL(screenshotFile);
    } else {
        submitData(initialData?.screenshotUrl);
    }
  };

  const submitData = (imgUrl?: string) => {
       let finalStatus = TradeStatus.ACTIVE;
       let finalResult = undefined;
       
       if (uiStatus === 'WIN') {
           finalStatus = TradeStatus.CLOSED;
           finalResult = TradeResult.WIN;
       } else if (uiStatus === 'LOSS') {
           finalStatus = TradeStatus.CLOSED;
           finalResult = TradeResult.LOSS;
       }

       const tradePayload: any = {
        entryTime: new Date(entryTime).toISOString(),
        pair: pair.toUpperCase(),
        direction,
        timeframe,
        technique: selectedTechniques,
        status: finalStatus,
        result: finalResult,
        expectedProfit: parseFloat(expectedProfit) || 0,
        expectedLoss: parseFloat(expectedLoss) || 0,
        actualPnL: finalStatus === TradeStatus.CLOSED ? (parseFloat(actualPnL) || 0) : undefined,
        exitTime: finalStatus === TradeStatus.CLOSED && exitTime ? new Date(exitTime).toISOString() : undefined,
        screenshotUrl: imgUrl,
        notes: notes,
       };

       onSave(tradePayload);
  };

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
      <div className="bg-bloomberg-dark border border-bloomberg-border rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="p-4 border-b border-bloomberg-border flex justify-between items-center bg-black/30 sticky top-0 z-10">
          <h2 className="text-xl font-bold text-bloomberg-text">{initialData ? '編輯交易 (Edit Decision)' : '記錄交易決策 (Log Decision)'}</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-white"><X size={24}/></button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
             <div>
                <label className="block text-xs text-bloomberg-muted mb-1 flex items-center gap-1">
                    <Calendar size={12}/> 進場時間 (Entry Time)
                </label>
                <input 
                    type="datetime-local" 
                    required
                    className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-white text-sm"
                    value={entryTime}
                    onChange={e => setEntryTime(e.target.value)}
                />
             </div>
             <div>
                <label className="block text-xs text-bloomberg-muted mb-1">交易幣種 (Pair)</label>
                <input 
                    type="text" 
                    required
                    className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-white font-mono uppercase"
                    value={pair}
                    onChange={e => setPair(e.target.value.toUpperCase())}
                    placeholder="XAU/USDT"
                />
             </div>
             <div>
                 <label className="block text-xs text-bloomberg-muted mb-1">交易方向 (Direction)</label>
                 <select 
                    className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-white outline-none"
                    value={direction}
                    onChange={e => setDirection(e.target.value as TradeDirection)}
                 >
                     <option value={TradeDirection.LONG}>做多 (Long)</option>
                     <option value={TradeDirection.SHORT}>做空 (Short)</option>
                 </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
                 <label className="block text-xs text-bloomberg-muted mb-1">交易時段 (Timeframe)</label>
                 <select 
                    className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-white outline-none"
                    value={timeframe}
                    onChange={e => setTimeframe(e.target.value as Timeframe)}
                 >
                     <option value={Timeframe.M5}>M5</option>
                     <option value={Timeframe.M15}>M15</option>
                     <option value={Timeframe.M1}>M1</option>
                     <option value={Timeframe.H1}>H1</option>
                     <option value={Timeframe.H4}>H4</option>
                 </select>
            </div>
            <div className="md:col-span-2">
                 <label className="block text-xs text-bloomberg-muted mb-2">技術與策略 (Techniques - 可複選)</label>
                 <div className="flex flex-wrap gap-2 mb-3">
                     {TECHNIQUE_OPTIONS.map(opt => (
                         <button
                            key={opt}
                            type="button"
                            onClick={() => toggleTechnique(opt)}
                            className={`px-3 py-1 rounded-full text-xs font-medium border transition-all flex items-center gap-1 ${
                                selectedTechniques.includes(opt) 
                                ? 'bg-emerald-600 border-emerald-500 text-white' 
                                : 'bg-slate-800 border-slate-700 text-gray-400 hover:border-gray-500'
                            }`}
                         >
                             {selectedTechniques.includes(opt) && <Check size={12} />}
                             {opt}
                         </button>
                     ))}
                     {selectedTechniques.filter(t => !TECHNIQUE_OPTIONS.includes(t)).map(custom => (
                         <button
                            key={custom}
                            type="button"
                            onClick={() => toggleTechnique(custom)}
                            className="px-3 py-1 rounded-full text-xs font-medium border bg-emerald-600 border-emerald-500 text-white flex items-center gap-1"
                         >
                             <Check size={12} />
                             {custom}
                         </button>
                     ))}
                 </div>
                 <div className="flex gap-2">
                    <input 
                        type="text"
                        placeholder="手動輸入其他技術..."
                        className="flex-1 bg-slate-900 border border-slate-700 rounded p-2 text-xs text-white"
                        value={customTechnique}
                        onChange={e => setCustomTechnique(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addCustomTechnique(); } }}
                    />
                    <button 
                        type="button"
                        onClick={addCustomTechnique}
                        className="bg-slate-800 hover:bg-slate-700 p-2 rounded text-emerald-400"
                    >
                        <Plus size={16} />
                    </button>
                 </div>
            </div>
          </div>

          <div className="p-4 bg-slate-900/50 rounded-lg border border-slate-800">
             <div className="flex items-center gap-2 mb-3 text-xs text-bloomberg-muted uppercase tracking-wider">
                 <Calculator size={14} /> 資金規劃 (Money Management)
             </div>
             <div className="grid grid-cols-3 gap-4">
                <div>
                    <label className="block text-xs text-rose-400 mb-1">預計止損 ($ Risk)</label>
                    <input 
                        type="number" 
                        step="0.01" 
                        className="w-full bg-black border border-slate-700 rounded p-2 text-rose-400 font-mono font-bold"
                        placeholder="0.00"
                        value={expectedLoss} 
                        onChange={e => handleLossChange(e.target.value)} 
                    />
                    <div className="text-[10px] text-gray-500 mt-1">建議: ${recommendedRisk?.toFixed(2)}</div>
                </div>
                <div>
                    <label className="block text-xs text-blue-400 mb-1">盈虧比 (R:R)</label>
                    <div className="flex items-center">
                        <span className="text-gray-500 mr-2 text-xs">1:</span>
                        <input 
                            type="number" 
                            step="0.1" 
                            className="w-full bg-black border border-slate-700 rounded p-2 text-blue-400 font-mono font-bold"
                            placeholder="2.0"
                            value={riskReward} 
                            onChange={e => handleRRChange(e.target.value)} 
                        />
                    </div>
                    <div className={`text-[10px] mt-1 flex items-center gap-1 ${rollingWinRate < 0.5 ? 'text-yellow-500 font-bold' : 'text-gray-500'}`}>
                        <Info size={10} /> 建議: 1:{suggestedRR.toFixed(1)}
                    </div>
                </div>
                <div>
                    <label className="block text-xs text-emerald-400 mb-1">預計盈利 ($ Reward)</label>
                    <input 
                        type="number" 
                        step="0.01" 
                        className="w-full bg-black border border-slate-700 rounded p-2 text-emerald-400 font-mono font-bold"
                        placeholder="0.00"
                        value={expectedProfit} 
                        onChange={e => handleProfitChange(e.target.value)} 
                    />
                </div>
             </div>
          </div>

          <div className="border-t border-bloomberg-border pt-4">
            <h3 className="text-sm font-bold text-gray-300 mb-3">交易結果與實際盈虧 (Result & PnL)</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                <div>
                    <label className="block text-xs text-bloomberg-muted mb-1">結果 / 狀態 (Result)</label>
                    <select 
                        className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-white outline-none focus:border-emerald-500"
                        value={uiStatus}
                        onChange={e => {
                            const val = e.target.value as any;
                            setUiStatus(val);
                            if (val !== 'ACTIVE' && !exitTime) {
                                setExitTime(nowString);
                            }
                        }}
                    >
                        <option value="ACTIVE">進行中 (Active / Open)</option>
                        <option value="WIN">盈利 / 止盈 (Win)</option>
                        <option value="LOSS">虧損 / 止損 (Loss)</option>
                    </select>
                </div>
                
                {uiStatus !== 'ACTIVE' && (
                    <>
                    <div>
                        <label className="block text-xs text-bloomberg-muted mb-1">出場時間 (Exit Time)</label>
                        <input 
                            type="datetime-local" 
                            className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-white text-sm"
                            value={exitTime}
                            onChange={e => setExitTime(e.target.value)}
                        />
                    </div>
                    <div>
                        <label className="block text-xs text-bloomberg-muted mb-1">實際盈虧 (Actual PnL)</label>
                        <input 
                            type="number" 
                            step="0.01"
                            className={`w-full bg-slate-900 border border-slate-700 rounded p-2 font-mono font-bold ${
                                (parseFloat(actualPnL) || 0) > 0 ? 'text-green-500' : (parseFloat(actualPnL) || 0) < 0 ? 'text-red-500' : 'text-white'
                            }`}
                            placeholder="0.00"
                            value={actualPnL}
                            onChange={e => setActualPnL(e.target.value)}
                        />
                    </div>
                    </>
                )}
            </div>
            {uiStatus === 'ACTIVE' && (
                <div className="text-xs text-gray-500 italic">
                    * 交易結束時，請回來更新「結果」以輸入出場時間與實際盈虧。
                </div>
            )}
          </div>

          <div>
            <label className="block text-xs text-bloomberg-muted mb-1 flex items-center gap-1">
                <MessageSquare size={12}/> 交易備註與觀察 (Notes & Observations)
            </label>
            <textarea 
                className="w-full bg-slate-900 border border-slate-700 rounded p-3 text-white text-sm min-h-[100px] outline-none focus:border-emerald-500 transition"
                placeholder="輸入您的交易邏輯、當下心情或市場觀察..."
                value={notes}
                onChange={e => setNotes(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-xs text-bloomberg-muted mb-1 flex items-center gap-1">
                <Upload size={12}/> 交易圖片截圖 (Screenshot)
            </label>
            <div className="space-y-4">
                <input 
                    type="file" 
                    accept="image/*"
                    onChange={e => setScreenshotFile(e.target.files ? e.target.files[0] : null)}
                    className="block w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-slate-800 file:text-emerald-400 hover:file:bg-slate-700"
                />
                
                {previewUrl && (
                    <div className="relative group w-full bg-black/40 border border-slate-700 rounded-lg overflow-hidden p-2">
                        <div className="absolute top-2 left-2 bg-black/60 px-2 py-1 rounded text-[10px] text-white backdrop-blur-sm z-10">
                            預覽
                        </div>
                        <img 
                            src={previewUrl} 
                            alt="Preview" 
                            className="w-full h-auto max-h-[300px] object-contain mx-auto" 
                        />
                    </div>
                )}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-bloomberg-border sticky bottom-0 bg-bloomberg-dark pb-2">
             <button type="button" onClick={onClose} className="px-4 py-2 text-gray-400 hover:text-white transition">取消</button>
             <button type="submit" className="px-6 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded font-bold flex items-center gap-2 transition shadow-[0_0_10px_rgba(16,185,129,0.3)]">
                <Save size={18} />
                {initialData ? '更新紀錄' : '儲存紀錄'}
             </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default TradeForm;