import React, { useState, useEffect } from 'react';
import { Sliders, RefreshCw, Info, AlertCircle } from 'lucide-react';
import {
  AuditResidualSortOption,
  EngineReportConfiguration,
  FleetReportConfiguration,
  FleetReportSortOption,
  ModelAuditConfiguration,
  ReportType,
} from '../../types/reports';
import {
  CANONICAL_FEATURE_ORDER,
  SENSOR_CATEGORIES,
  SENSORS_BY_CATEGORY,
  SelectedFeatureName,
} from '../../types/sensors';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';

export interface ReportConfigControlsProps {
  reportType: ReportType;
  fleetConfig: FleetReportConfiguration;
  setFleetConfig: React.Dispatch<React.SetStateAction<FleetReportConfiguration>>;
  engineConfig: EngineReportConfiguration;
  setEngineConfig: React.Dispatch<React.SetStateAction<EngineReportConfiguration>>;
  auditConfig: ModelAuditConfiguration;
  setAuditConfig: React.Dispatch<React.SetStateAction<ModelAuditConfiguration>>;
  availableEngineIds?: number[];
  engineMaxCycle?: number;
  engineMinCycle?: number;
  loading: boolean;
  onRefresh: () => Promise<void>;
}

const THRESHOLD_OPTIONS: Array<{ label: string; value: string }> = [
  { label: 'All Engines (No Threshold Filter)', value: '' },
  { label: 'Predicted RUL <= 15 cycles', value: '15' },
  { label: 'Predicted RUL <= 30 cycles', value: '30' },
  { label: 'Predicted RUL <= 50 cycles', value: '50' },
  { label: 'Predicted RUL <= 75 cycles', value: '75' },
  { label: 'Predicted RUL <= 100 cycles', value: '100' },
];

export const ReportConfigControls: React.FC<ReportConfigControlsProps> = ({
  reportType,
  fleetConfig,
  setFleetConfig,
  engineConfig,
  setEngineConfig,
  auditConfig,
  setAuditConfig,
  availableEngineIds,
  engineMinCycle = 1,
  engineMaxCycle,
  loading,
  onRefresh,
}) => {
  const [engineIdInput, setEngineIdInput] = useState<string>(String(engineConfig.engineId));
  const [engineInputError, setEngineInputError] = useState<string | null>(null);

  useEffect(() => {
    setEngineIdInput(String(engineConfig.engineId));
    if (
      Number.isInteger(engineConfig.engineId) &&
      engineConfig.engineId >= 1 &&
      engineConfig.engineId <= 100
    ) {
      setEngineInputError(null);
    }
  }, [engineConfig.engineId]);

  const handleEngineSelectChange = (val: string) => {
    const parsed = Number(val);
    setEngineIdInput(val);
    setEngineInputError(null);
    setEngineConfig((prev) => ({
      ...prev,
      engineId: parsed,
      startCycle: undefined,
      endCycle: undefined,
    }));
  };

  const handleManualEngineSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = engineIdInput.trim();
    const parsed = Number(trimmed);
    if (!trimmed || !Number.isInteger(parsed) || parsed < 1 || parsed > 100) {
      setEngineInputError('Enter an integer Engine ID between 1 and 100.');
      setEngineConfig((prev) => ({
        ...prev,
        engineId: Number.isNaN(parsed) ? -1 : parsed,
      }));
      return;
    }
    setEngineInputError(null);
    setEngineConfig((prev) => ({
      ...prev,
      engineId: parsed,
      startCycle: undefined,
      endCycle: undefined,
    }));
  };

  const handleCycleBoundChange = (field: 'startCycle' | 'endCycle', raw: string) => {
    if (raw.trim() === '') {
      setEngineConfig((prev) => ({ ...prev, [field]: undefined }));
      return;
    }
    const val = Number(raw);
    if (!Number.isInteger(val) || val < 1) return;
    setEngineConfig((prev) => ({ ...prev, [field]: val }));
  };

  const handleFeatureGroupSelect = (features: SelectedFeatureName[]) => {
    setEngineConfig((prev) => ({
      ...prev,
      selectedFeatures: features,
    }));
  };

  const engineOptions =
    availableEngineIds && availableEngineIds.length > 0
      ? availableEngineIds
      : Array.from({ length: 100 }, (_, i) => i + 1);

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border-subtle">
        <div className="flex items-center gap-2">
          <Sliders className="w-4 h-4 text-cyan-400" />
          <h2 className="text-sm font-semibold text-white">Report Configuration & Parameters</h2>
          <Badge variant="slate" className="font-mono text-[10px]">
            {reportType === 'fleet_maintenance'
              ? 'Fleet Scope'
              : reportType === 'engine_diagnostic'
              ? 'Unit Scope'
              : 'Benchmark Audit Scope'}
          </Badge>
        </div>

        <Button
          size="sm"
          variant="secondary"
          onClick={onRefresh}
          loading={loading}
          icon={<RefreshCw className="w-3.5 h-3.5" />}
        >
          {loading ? 'Refreshing...' : 'Refresh Data'}
        </Button>
      </div>

      {/* A. Fleet Report Configuration */}
      {reportType === 'fleet_maintenance' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="fleet-threshold-select"
                className="block text-[11px] font-mono uppercase tracking-wider text-slate-400"
              >
                RUL Priority Threshold
              </label>
              <select
                id="fleet-threshold-select"
                value={
                  fleetConfig.rulThresholdFilter === null
                    ? ''
                    : String(fleetConfig.rulThresholdFilter)
                }
                onChange={(e) => {
                  const val = e.target.value;
                  setFleetConfig((prev) => ({
                    ...prev,
                    rulThresholdFilter: val === '' ? null : Number(val),
                  }));
                }}
                className="w-full bg-navy-950 border border-border-subtle rounded px-3 py-2 text-xs text-slate-100 font-mono focus:outline-none focus:ring-1 focus:ring-cyan-500"
              >
                {THRESHOLD_OPTIONS.map((opt) => (
                  <option key={opt.label} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="fleet-sort-select"
                className="block text-[11px] font-mono uppercase tracking-wider text-slate-400"
              >
                Sort Order
              </label>
              <select
                id="fleet-sort-select"
                value={fleetConfig.sortBy}
                onChange={(e) =>
                  setFleetConfig((prev) => ({
                    ...prev,
                    sortBy: e.target.value as FleetReportSortOption,
                  }))
                }
                className="w-full bg-navy-950 border border-border-subtle rounded px-3 py-2 text-xs text-slate-100 font-mono focus:outline-none focus:ring-1 focus:ring-cyan-500"
              >
                <option value="engine_id">Engine ID (1 – 100)</option>
                <option value="predicted_rul_asc">Lowest Predicted RUL First</option>
                <option value="total_cycles_desc">Highest Observed Cycles First</option>
              </select>
            </div>

            <div className="flex items-end pb-1">
              <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-300 select-none">
                <input
                  type="checkbox"
                  checked={fleetConfig.onlyPredictionReady}
                  onChange={(e) =>
                    setFleetConfig((prev) => ({
                      ...prev,
                      onlyPredictionReady: e.target.checked,
                    }))
                  }
                  className="rounded border-slate-700 bg-navy-950 text-cyan-500 focus:ring-cyan-500"
                />
                <span>Prediction-ready only (&ge;30 cycles)</span>
              </label>
            </div>

            <div className="flex items-end pb-1">
              <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-300 select-none">
                <input
                  type="checkbox"
                  checked={fleetConfig.onlyEvaluatedPredictions}
                  onChange={(e) =>
                    setFleetConfig((prev) => ({
                      ...prev,
                      onlyEvaluatedPredictions: e.target.checked,
                    }))
                  }
                  className="rounded border-slate-700 bg-navy-950 text-cyan-500 focus:ring-cyan-500"
                />
                <span>Evaluated predictions only</span>
              </label>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-md bg-navy-950/70 border border-border-subtle px-3 py-2 text-[11px] text-slate-400">
            <Info className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" />
            <span>
              The RUL threshold is an analytical reporting filter used to group or isolate model-predicted
              cycle estimates; it is <strong className="text-slate-300">not</strong> a validated operational
              safety limit or dispatch maintenance trigger.
            </span>
          </div>
        </div>
      )}

      {/* B. Engine Diagnostic Configuration */}
      {reportType === 'engine_diagnostic' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="engine-unit-select"
                className="block text-[11px] font-mono uppercase tracking-wider text-slate-400"
              >
                Select Engine Unit (1–100)
              </label>
              <select
                id="engine-unit-select"
                value={
                  engineConfig.engineId >= 1 && engineConfig.engineId <= 100
                    ? String(engineConfig.engineId)
                    : ''
                }
                onChange={(e) => handleEngineSelectChange(e.target.value)}
                className="w-full bg-navy-950 border border-border-subtle rounded px-3 py-2 text-xs text-slate-100 font-mono focus:outline-none focus:ring-1 focus:ring-cyan-500"
              >
                {engineConfig.engineId < 1 || engineConfig.engineId > 100 ? (
                  <option value="">Invalid Engine Selection</option>
                ) : null}
                {engineOptions.map((id) => (
                  <option key={id} value={id}>
                    Engine Unit #{String(id).padStart(3, '0')}
                  </option>
                ))}
              </select>
            </div>

            <form onSubmit={handleManualEngineSubmit} className="space-y-1.5">
              <label
                htmlFor="engine-manual-id"
                className="block text-[11px] font-mono uppercase tracking-wider text-slate-400"
              >
                Direct Unit Lookup
              </label>
              <div className="flex gap-2">
                <input
                  id="engine-manual-id"
                  type="number"
                  value={engineIdInput}
                  onChange={(e) => setEngineIdInput(e.target.value)}
                  placeholder="1–100"
                  className="w-full bg-navy-950 border border-border-subtle rounded px-3 py-1.5 text-xs text-slate-100 font-mono focus:outline-none focus:ring-1 focus:ring-cyan-500"
                />
                <Button type="submit" size="sm" variant="secondary">
                  Apply
                </Button>
              </div>
            </form>

            <div className="space-y-1.5">
              <label
                htmlFor="engine-start-cycle"
                className="block text-[11px] font-mono uppercase tracking-wider text-slate-400"
              >
                Start Cycle (Min {engineMinCycle})
              </label>
              <input
                id="engine-start-cycle"
                type="number"
                min={engineMinCycle}
                max={engineMaxCycle}
                value={engineConfig.startCycle ?? ''}
                placeholder={String(engineMinCycle)}
                onChange={(e) => handleCycleBoundChange('startCycle', e.target.value)}
                className="w-full bg-navy-950 border border-border-subtle rounded px-3 py-1.5 text-xs text-slate-100 font-mono focus:outline-none focus:ring-1 focus:ring-cyan-500"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="engine-end-cycle"
                className="block text-[11px] font-mono uppercase tracking-wider text-slate-400"
              >
                End Cycle {engineMaxCycle ? `(Max ${engineMaxCycle})` : ''}
              </label>
              <div className="flex gap-2">
                <input
                  id="engine-end-cycle"
                  type="number"
                  min={engineMinCycle}
                  max={engineMaxCycle}
                  value={engineConfig.endCycle ?? ''}
                  placeholder={engineMaxCycle ? String(engineMaxCycle) : 'Latest'}
                  onChange={(e) => handleCycleBoundChange('endCycle', e.target.value)}
                  className="w-full bg-navy-950 border border-border-subtle rounded px-3 py-1.5 text-xs text-slate-100 font-mono focus:outline-none focus:ring-1 focus:ring-cyan-500"
                />
                {(engineConfig.startCycle !== undefined || engineConfig.endCycle !== undefined) && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      setEngineConfig((prev) => ({
                        ...prev,
                        startCycle: undefined,
                        endCycle: undefined,
                      }))
                    }
                  >
                    Reset
                  </Button>
                )}
              </div>
            </div>
          </div>

          {engineInputError && (
            <div className="flex items-center gap-2 rounded-md bg-rose-950/30 border border-rose-800/60 px-3 py-2 text-xs text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{engineInputError}</span>
            </div>
          )}

          {/* Subsystem Feature Scope Pills */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[11px] font-mono text-slate-400 mr-1">Telemetry Scope:</span>
            <button
              type="button"
              onClick={() => handleFeatureGroupSelect([...CANONICAL_FEATURE_ORDER])}
              className={`px-2.5 py-1 rounded text-[11px] font-mono border transition-colors ${
                engineConfig.selectedFeatures.length === CANONICAL_FEATURE_ORDER.length
                  ? 'bg-cyan-950/60 text-cyan-300 border-cyan-700/60'
                  : 'bg-navy-950 text-slate-400 border-border-subtle hover:text-slate-200'
              }`}
            >
              All 17 Channels
            </button>
            {SENSOR_CATEGORIES.map((category) => {
              const catFeatures = SENSORS_BY_CATEGORY[category].map((s) => s.name);
              const isExactMatch =
                engineConfig.selectedFeatures.length === catFeatures.length &&
                catFeatures.every((f) => engineConfig.selectedFeatures.includes(f));
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => handleFeatureGroupSelect(catFeatures)}
                  className={`px-2.5 py-1 rounded text-[11px] font-mono border transition-colors ${
                    isExactMatch
                      ? 'bg-cyan-950/60 text-cyan-300 border-cyan-700/60'
                      : 'bg-navy-950 text-slate-400 border-border-subtle hover:text-slate-200'
                  }`}
                >
                  {category} ({catFeatures.length})
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* C. Model Audit Configuration */}
      {reportType === 'model_audit' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="audit-scope-select"
                className="block text-[11px] font-mono uppercase tracking-wider text-slate-400"
              >
                Parity Table Scope
              </label>
              <select
                id="audit-scope-select"
                value={auditConfig.includeAllParityRecords ? 'all' : 'outliers'}
                onChange={(e) =>
                  setAuditConfig((prev) => ({
                    ...prev,
                    includeAllParityRecords: e.target.value === 'all',
                  }))
                }
                className="w-full bg-navy-950 border border-border-subtle rounded px-3 py-2 text-xs text-slate-100 font-mono focus:outline-none focus:ring-1 focus:ring-cyan-500"
              >
                <option value="all">All 100 Held-Out Test Engines</option>
                <option value="outliers">Top Residual Outliers Only</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="audit-sort-select"
                className="block text-[11px] font-mono uppercase tracking-wider text-slate-400"
              >
                Residual Record Order
              </label>
              <select
                id="audit-sort-select"
                value={auditConfig.residualSortBy}
                onChange={(e) =>
                  setAuditConfig((prev) => ({
                    ...prev,
                    residualSortBy: e.target.value as AuditResidualSortOption,
                  }))
                }
                className="w-full bg-navy-950 border border-border-subtle rounded px-3 py-2 text-xs text-slate-100 font-mono focus:outline-none focus:ring-1 focus:ring-cyan-500"
              >
                <option value="engine_id">Engine ID (1 – 100)</option>
                <option value="abs_residual_desc">Highest |Residual| First</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="audit-outlier-limit"
                className="block text-[11px] font-mono uppercase tracking-wider text-slate-400"
              >
                Outlier Highlight Count
              </label>
              <select
                id="audit-outlier-limit"
                value={String(auditConfig.outlierLimit)}
                onChange={(e) =>
                  setAuditConfig((prev) => ({
                    ...prev,
                    outlierLimit: Number(e.target.value),
                  }))
                }
                className="w-full bg-navy-950 border border-border-subtle rounded px-3 py-2 text-xs text-slate-100 font-mono focus:outline-none focus:ring-1 focus:ring-cyan-500"
              >
                <option value="5">Top 5 Absolute Residuals</option>
                <option value="10">Top 10 Absolute Residuals</option>
                <option value="20">Top 20 Absolute Residuals</option>
              </select>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-md bg-amber-950/20 border border-amber-800/40 px-3 py-2 text-[11px] text-amber-200/90">
            <Info className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
            <span>
              Audit separation notice: Validation metrics measure performance over 3,490 sliding
              windows from the 20-engine training split, whereas held-out test parity compares final
              30-cycle windows of 100 blind test units against withheld <code>RUL_FD001.txt</code>.
            </span>
          </div>
        </div>
      )}
    </Card>
  );
};
