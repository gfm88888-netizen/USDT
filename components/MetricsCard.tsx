import React from 'react';
import { Edit2 } from 'lucide-react';

interface MetricsCardProps {
  title: string;
  value: string | React.ReactNode;
  subValue?: string;
  alert?: boolean;
  warning?: boolean;
  icon?: React.ReactNode;
  onEdit?: () => void;
}

const MetricsCard: React.FC<MetricsCardProps> = ({ title, value, subValue, alert, warning, icon, onEdit }) => {
  return (
    <div className={`p-4 rounded-lg border bg-bloomberg-dark ${alert ? 'border-bloomberg-red animate-alarm' : warning ? 'border-yellow-500' : 'border-bloomberg-border'} relative group`}>
      <div className="flex justify-between items-start">
        <div>
          <div className="flex items-center gap-2 mb-1">
             <h3 className="text-xs uppercase tracking-wider text-bloomberg-muted">{title}</h3>
             {onEdit && (
                 <button 
                    onClick={(e) => { e.stopPropagation(); onEdit(); }} 
                    className="opacity-0 group-hover:opacity-100 transition-opacity text-gray-500 hover:text-emerald-400 p-0.5"
                    title="編輯 (Edit)"
                 >
                    <Edit2 size={12} />
                 </button>
             )}
          </div>
          <div className={`text-xl font-mono font-bold ${alert ? 'text-bloomberg-red' : warning ? 'text-yellow-400' : 'text-bloomberg-text'}`}>
            {value}
          </div>
          {subValue && <div className="text-xs text-bloomberg-muted mt-1">{subValue}</div>}
        </div>
        {icon && <div className="text-bloomberg-muted opacity-50">{icon}</div>}
      </div>
    </div>
  );
};

export default MetricsCard;