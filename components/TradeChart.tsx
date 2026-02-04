import React from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import { Trade, TradeStatus } from '../types';

interface TradeChartProps {
  trades: Trade[];
  currentBalance: number;
  startBalance: number;
}

const TradeChart: React.FC<TradeChartProps> = ({ trades, currentBalance, startBalance }) => {
  const data = React.useMemo(() => {
    // Start point based on user-defined startBalance
    const points = [{ name: '起始', balance: startBalance, tradeIndex: 0 }];
    
    // Sort trades by date ascending for chronologically correct line
    const sortedTrades = [...trades]
      .filter(t => t.status === TradeStatus.CLOSED && t.finalBalanceSnapshot !== undefined)
      .sort((a, b) => new Date(a.entryTime).getTime() - new Date(b.entryTime).getTime());

    sortedTrades.forEach((t, i) => {
      points.push({
        name: `T${i + 1}`,
        balance: t.finalBalanceSnapshot || 0,
        tradeIndex: i + 1
      });
    });

    return points;
  }, [trades, startBalance]);

  return (
    <div className="h-64 w-full bg-bloomberg-dark border border-bloomberg-border rounded-lg p-2">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data}>
          <defs>
            <linearGradient id="colorBalance" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#00e676" stopOpacity={0.2} />
              <stop offset="95%" stopColor="#00e676" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#333" vertical={false} />
          <XAxis 
            dataKey="name" 
            stroke="#757575" 
            fontSize={10} 
            tickLine={false} 
            axisLine={false} 
            hide={data.length > 20} // Hide labels if too many points to keep it clean
          />
          <YAxis 
            stroke="#757575" 
            fontSize={10} 
            tickLine={false} 
            axisLine={false} 
            domain={['auto', 'auto']} 
            tickFormatter={(value) => `$${value >= 1000 ? (value/1000).toFixed(1) + 'k' : value}`}
          />
          <Tooltip 
            contentStyle={{ backgroundColor: '#1e1e1e', borderColor: '#333', color: '#e0e0e0', fontSize: '12px' }}
            itemStyle={{ color: '#00e676' }}
            formatter={(value: number) => [`$${value.toLocaleString()}`, '帳戶餘額']}
          />
          <Area 
            type="monotone" 
            dataKey="balance" 
            stroke="#00e676" 
            fillOpacity={1} 
            fill="url(#colorBalance)" 
            strokeWidth={2} 
            animationDuration={1000}
          />
          <ReferenceLine y={200000} label={{ position: 'top', value: '目標 $200k', fill: '#ffd700', fontSize: 10 }} stroke="#ffd700" strokeDasharray="3 3" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};

export default TradeChart;