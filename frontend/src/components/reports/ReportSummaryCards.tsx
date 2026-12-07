import React from 'react';
import {
  Plane,
  Cpu,
  AlertTriangle,
  CheckCircle2,
  Gauge,
  Clock,
  Activity,
  Sliders,
  Target,
  Award,
  BarChart2,
} from 'lucide-react';
import {
  EngineDiagnosticReportData,
  FleetMaintenanceReportData,
  ModelParityReportData,
  ReportType,
} from '../../types/reports';
import { MetricCard } from '../common/MetricCard';
import { Badge } from '../common/Badge';
import { formatNumber } from '../../lib/utils';

export interface ReportSummaryCardsProps {
  reportType: ReportType;
  fleetReport: FleetMaintenanceReportData | null;
  engineReport: EngineDiagnosticReportData | null;
  modelAuditReport: ModelParityReportData | null;
}

export const ReportSummaryCards: React.FC<ReportSummaryCardsProps> = ({
  reportType,
  fleetReport,
  engineReport,
  modelAuditReport,
}) => {
  if (reportType === 'fleet_maintenance' && fleetReport) {
    const cov = fleetReport.predictionCoverage;
    const coveragePct =
      cov.totalEngines > 0
        ? ((cov.successfulPredictionsCount / cov.totalEngines) * 100).toFixed(0)
        : '0';

    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label="Total Fleet Engines"
          value={cov.totalEngines}
          subtext={`${cov.predictionReadyEngines} prediction-ready (>= 30 cycles)`}
          icon={<Plane className="w-5 h-5" />}
          badge={
            <Badge variant="cyan" dot>
              Filtered Rows: {fleetReport.rows.length}
            </Badge>
          }
        />
        <MetricCard
          label="Available Predictions"
          value={cov.successfulPredictionsCount}
          subtext={`${cov.pendingPredictionsCount} pending / ${cov.failedPredictionsCount} error`}
          icon={<Cpu className="w-5 h-5" />}
          badge={
            <Badge variant={cov.successfulPredictionsCount > 0 ? 'emerald' : 'slate'}>
              Session Model Outputs
            </Badge>
          }
        />
        <MetricCard
          label="Lowest Predicted RUL"
          value={
            cov.minPredictedRul !== null ? `${cov.minPredictedRul.toFixed(2)}` : 'Not Evaluated'
          }
          subtext={
            cov.minPredictedRul !== null
              ? 'Minimum predicted RUL (cycles)'
              : 'Evaluate fleet on AI Predictions page'
          }
          icon={<AlertTriangle className="w-5 h-5" />}
          badge={
            <Badge
              variant={
                cov.minPredictedRul !== null && cov.minPredictedRul <= 30 ? 'amber' : 'slate'
              }
            >
              Predicted Output Only
            </Badge>
          }
        />
        <MetricCard
          label="Prediction Coverage"
          value={`${coveragePct}%`}
          subtext={
            cov.meanPredictedRul !== null
              ? `Mean predicted RUL: ${cov.meanPredictedRul.toFixed(1)} cycles`
              : `${cov.successfulPredictionsCount} of ${cov.totalEngines} engines evaluated`
          }
          icon={<CheckCircle2 className="w-5 h-5" />}
          badge={<Badge variant="slate">No Ground Truth Used</Badge>}
        />
      </div>
    );
  }

  if (reportType === 'engine_diagnostic' && engineReport) {
    const { summary, telemetryRange, prediction, sensorDescriptiveStats } = engineReport;
    const predictedText =
      prediction?.status === 'success' && typeof prediction.predictedRul === 'number'
        ? `${prediction.predictedRul.toFixed(2)} cycles`
        : 'Not Evaluated';

    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label="Engine Unit ID"
          value={`#${String(summary.engine_id).padStart(3, '0')}`}
          subtext={`Observed span: Cycles ${summary.first_cycle}–${summary.last_cycle}`}
          icon={<Gauge className="w-5 h-5" />}
          badge={
            <Badge variant={summary.has_sufficient_history ? 'emerald' : 'amber'}>
              {summary.has_sufficient_history ? 'Sequence Ready' : '< 30 Cycles'}
            </Badge>
          }
        />
        <MetricCard
          label="Recorded Cycles"
          value={formatNumber(summary.total_cycles)}
          subtext="Total benchmark simulation cycles"
          icon={<Clock className="w-5 h-5" />}
          badge={<Badge variant="cyan">FD001 Telemetry</Badge>}
        />
        <MetricCard
          label="Telemetry Observations"
          value={formatNumber(telemetryRange.recordCount)}
          subtext={`Report scope: Cycles ${telemetryRange.startCycle}–${telemetryRange.endCycle}`}
          icon={<Activity className="w-5 h-5" />}
          badge={<Badge variant="slate">Chronological Log</Badge>}
        />
        <MetricCard
          label="Monitored Channels"
          value={sensorDescriptiveStats.length}
          subtext={`Session RUL estimate: ${predictedText}`}
          icon={<Sliders className="w-5 h-5" />}
          badge={<Badge variant="slate">Descriptive Stats Only</Badge>}
        />
      </div>
    );
  }

  if (reportType === 'model_audit' && modelAuditReport) {
    const { testParity, validationVsTestSummary } = modelAuditReport;
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label="Held-Out Test RMSE"
          value={testParity.summary.test_rmse.toFixed(4)}
          subtext={`Terminal windows (N = ${testParity.summary.engine_count} engines)`}
          icon={<Target className="w-5 h-5" />}
          badge={<Badge variant="amber">Held-Out Test Partition</Badge>}
        />
        <MetricCard
          label="Held-Out NASA Score"
          value={testParity.summary.test_nasa_total.toFixed(2)}
          subtext={`${testParity.summary.test_nasa_per_engine.toFixed(4)} per test engine`}
          icon={<Award className="w-5 h-5" />}
          badge={<Badge variant="amber">Asymmetric Penalty</Badge>}
        />
        <MetricCard
          label="Validation RMSE"
          value={validationVsTestSummary.validation.rmse.toFixed(4)}
          subtext={`N = ${formatNumber(validationVsTestSummary.validation.sample_count)} sliding windows`}
          icon={<BarChart2 className="w-5 h-5" />}
          badge={<Badge variant="cyan">Validation Partition</Badge>}
        />
        <MetricCard
          label="Test Engines Audited"
          value={testParity.summary.engine_count}
          subtext={`Input: ${testParity.window_size} cycles × ${testParity.feature_count} features`}
          icon={<CheckCircle2 className="w-5 h-5" />}
          badge={<Badge variant="emerald">RUL_FD001.txt Parity</Badge>}
        />
      </div>
    );
  }

  return null;
};
