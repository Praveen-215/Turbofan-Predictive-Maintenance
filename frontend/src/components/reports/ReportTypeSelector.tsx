import React from 'react';
import { Layers, Gauge, ShieldCheck } from 'lucide-react';
import { ReportType } from '../../types/reports';
import { Badge } from '../common/Badge';

interface ReportTypeOption {
  type: ReportType;
  code: string;
  title: string;
  description: string;
  dataClassification: string;
  badgeVariant: 'cyan' | 'emerald' | 'amber';
  icon: React.ReactNode;
}

const REPORT_OPTIONS: ReportTypeOption[] = [
  {
    type: 'fleet_maintenance',
    code: 'RPT-A',
    title: 'Fleet RUL Maintenance & Scheduling Report',
    description:
      'Fleet-wide engine cycle inventory, prediction coverage, and model-predicted RUL threshold groupings.',
    dataClassification: 'Observed Telemetry + Predicted RUL (No Ground Truth)',
    badgeVariant: 'cyan',
    icon: <Layers className="w-4 h-4" />,
  },
  {
    type: 'engine_diagnostic',
    code: 'RPT-B',
    title: 'Engine Telemetry & Diagnostic Dossier',
    description:
      'Unit-level cycle history, descriptive sensor summary statistics, and session inference record.',
    dataClassification: 'Unit Telemetry + Descriptive Stats (No Ground Truth)',
    badgeVariant: 'emerald',
    icon: <Gauge className="w-4 h-4" />,
  },
  {
    type: 'model_audit',
    code: 'RPT-C',
    title: 'Model Validation & Test Parity Audit',
    description:
      'Separated validation vs. held-out test metrics, parity residuals, and NASA scoring audit.',
    dataClassification: 'Benchmark Research Audit (Includes RUL_FD001.txt Parity)',
    badgeVariant: 'amber',
    icon: <ShieldCheck className="w-4 h-4" />,
  },
];

export interface ReportTypeSelectorProps {
  activeType: ReportType;
  onSelectType: (type: ReportType) => void;
  disabled?: boolean;
}

export const ReportTypeSelector: React.FC<ReportTypeSelectorProps> = ({
  activeType,
  onSelectType,
  disabled = false,
}) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4" role="tablist" aria-label="Report Type">
      {REPORT_OPTIONS.map((opt) => {
        const isSelected = activeType === opt.type;
        return (
          <button
            key={opt.type}
            type="button"
            role="tab"
            aria-selected={isSelected}
            disabled={disabled}
            onClick={() => onSelectType(opt.type)}
            className={`text-left rounded-lg border p-4 transition-all focus:outline-none focus:ring-1 focus:ring-cyan-500 ${
              isSelected
                ? 'bg-cyan-950/35 border-cyan-500/60 shadow-sm shadow-cyan-950/40'
                : 'bg-navy-900/80 border-border-subtle hover:border-slate-700 hover:bg-navy-900'
            } ${disabled ? 'opacity-70 cursor-not-allowed' : ''}`}
          >
            <div className="flex items-start justify-between gap-2 mb-2">
              <div className="flex items-center gap-2 min-w-0">
                <div
                  className={`p-2 rounded-md border shrink-0 ${
                    isSelected
                      ? 'bg-cyan-950 border-cyan-700/70 text-cyan-400'
                      : 'bg-slate-900 border-slate-800 text-slate-400'
                  }`}
                >
                  {opt.icon}
                </div>
                <span className="text-[11px] font-mono font-semibold text-slate-400">
                  {opt.code}
                </span>
              </div>
              <Badge variant={isSelected ? opt.badgeVariant : 'slate'} dot={isSelected}>
                {isSelected ? 'Selected' : 'Select'}
              </Badge>
            </div>

            <h3
              className={`text-sm font-semibold tracking-tight mb-1.5 ${
                isSelected ? 'text-white' : 'text-slate-200'
              }`}
            >
              {opt.title}
            </h3>

            <p className="text-xs text-slate-400 leading-relaxed mb-3">{opt.description}</p>

            <div className="pt-2.5 border-t border-border-subtle/80">
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 block">
                Data Classification
              </span>
              <span
                className={`text-[11px] font-mono ${
                  opt.type === 'model_audit' ? 'text-amber-300/90' : 'text-cyan-300/90'
                }`}
              >
                {opt.dataClassification}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
};
