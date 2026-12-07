import React, { useState, useEffect } from 'react';
import { ShieldAlert, FileText, Info, AlertTriangle } from 'lucide-react';
import {
  ACADEMIC_RESEARCH_DISCLAIMER,
  EngineDiagnosticReportData,
  EngineReportConfiguration,
  FleetMaintenanceReportData,
  FleetReportConfiguration,
  ModelAuditConfiguration,
  ModelParityReportData,
  ReportMetadata,
  ReportType,
} from '../../types/reports';
import { Card } from '../common/Card';
import { Badge } from '../common/Badge';
import { EmptyState } from '../common/EmptyState';
import { formatNumber } from '../../lib/utils';

export interface ReportDocumentViewProps {
  reportType: ReportType;
  fleetReport: FleetMaintenanceReportData | null;
  fleetConfig: FleetReportConfiguration;
  engineReport: EngineDiagnosticReportData | null;
  engineConfig: EngineReportConfiguration;
  modelAuditReport: ModelParityReportData | null;
  auditConfig: ModelAuditConfiguration;
}

const DocumentHeader: React.FC<{ metadata: ReportMetadata }> = ({ metadata }) => (
  <div className="border-b border-border-subtle pb-5 space-y-4">
    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
      <div className="space-y-1">
        <div className="flex items-center gap-2 text-xs font-mono text-cyan-400 uppercase tracking-wider">
          <FileText className="w-4 h-4" />
          <span>TURBOGUARD AI — Technical Report Dossier</span>
        </div>
        <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
          {metadata.reportTitle}
        </h2>
      </div>
      <Badge variant={metadata.groundTruthIncluded ? 'amber' : 'cyan'} dot>
        {metadata.groundTruthIncluded
          ? 'Includes RUL_FD001.txt Audit Labels'
          : 'Operational / Predicted Data Only'}
      </Badge>
    </div>

    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-navy-950/70 border border-border-subtle rounded-md p-3.5 text-xs">
      <div>
        <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 block">
          Report Type
        </span>
        <span className="font-mono text-slate-200">{metadata.reportType}</span>
      </div>
      <div>
        <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 block">
          Generated Timestamp (ISO 8601)
        </span>
        <span className="font-mono text-slate-200 break-all">{metadata.generatedAt}</span>
      </div>
      <div>
        <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 block">
          Dataset Identifier
        </span>
        <span className="font-mono text-cyan-300">{metadata.datasetId}</span>
      </div>
      <div>
        <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 block">
          Model Specification
        </span>
        <span className="font-mono text-slate-200">
          {metadata.modelName || 'Stacked LSTM'}
          {metadata.windowLength && metadata.featureCount
            ? ` (${metadata.windowLength}×${metadata.featureCount})`
            : ''}
        </span>
      </div>
    </div>

    {/* Mandatory Academic Disclaimer */}
    <div className="flex items-start gap-2.5 rounded-md bg-amber-950/25 border border-amber-800/50 px-3.5 py-2.5 text-xs text-amber-200/95">
      <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
      <div>
        <span className="font-semibold text-amber-300">Research Scope Notice: </span>
        {metadata.disclaimer || ACADEMIC_RESEARCH_DISCLAIMER}
      </div>
    </div>
  </div>
);

const DocumentFooter: React.FC<{ metadata: ReportMetadata }> = ({ metadata }) => (
  <div className="pt-5 border-t border-border-subtle space-y-3 text-xs text-slate-400">
    <div className="rounded-md bg-navy-950/60 border border-border-subtle p-3.5 space-y-1.5">
      <h4 className="text-xs font-semibold text-slate-200 uppercase tracking-wider">
        Research Limitations & Data Governance
      </h4>
      <ul className="list-disc list-inside space-y-1 text-slate-400 leading-relaxed">
        <li>
          Source measurements originate strictly from NASA Ames Research Center C-MAPSS FD001
          synthetic run-to-failure turbofan simulations (dimensionless flight cycles).
        </li>
        <li>
          No real aircraft tail numbers, maintenance work orders, component serial numbers,
          technician inspection logs, or regulatory airworthiness records exist in the dataset.
        </li>
        <li>
          {metadata.groundTruthIncluded
            ? 'Held-out ground-truth RUL labels from RUL_FD001.txt are surfaced exclusively in this Model Validation & Test Parity Audit report and remain isolated from operational dashboards.'
            : 'Ground-truth held-out labels (RUL_FD001.txt) are strictly withheld from this operational view; any displayed RUL numbers represent unclipped Stacked LSTM estimates.'}
        </li>
      </ul>
    </div>
    <p className="text-[11px] font-mono text-slate-500">
      {ACADEMIC_RESEARCH_DISCLAIMER}
    </p>
  </div>
);

function getBandBadgeVariant(band: string): 'rose' | 'amber' | 'emerald' | 'slate' {
  if (band === '<= 30 cycles') return 'rose';
  if (band === '31–75 cycles') return 'amber';
  if (band === '> 75 cycles') return 'emerald';
  return 'slate';
}

export const ReportDocumentView: React.FC<ReportDocumentViewProps> = ({
  reportType,
  fleetReport,
  fleetConfig,
  engineReport,
  engineConfig,
  modelAuditReport,
  auditConfig,
}) => {
  const [showAllTelemetryRows, setShowAllTelemetryRows] = useState(false);

  useEffect(() => {
    setShowAllTelemetryRows(false);
  }, [engineConfig.engineId, reportType]);

  // -------------------------------------------------------------------------
  // 1. Fleet RUL Maintenance & Scheduling Report Preview
  // -------------------------------------------------------------------------
  if (reportType === 'fleet_maintenance' && fleetReport) {
    const { metadata, fleetOverview, predictionCoverage, rows } = fleetReport;

    // Group breakdown counts across ALL evaluated vs unevaluated in active filtered list
    const bandCounts = {
      low: rows.filter((r) => r.observationBand === '<= 30 cycles').length,
      moderate: rows.filter((r) => r.observationBand === '31–75 cycles').length,
      high: rows.filter((r) => r.observationBand === '> 75 cycles').length,
      pending: rows.filter((r) => r.observationBand === 'Not Evaluated').length,
    };

    const thresholdMatchCount =
      fleetConfig.rulThresholdFilter !== null
        ? rows.filter(
            (r) =>
              r.predictedRul !== null && r.predictedRul <= fleetConfig.rulThresholdFilter!
          ).length
        : null;

    return (
      <Card className="space-y-6">
        <DocumentHeader metadata={metadata} />

        {/* Executive Summary */}
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-white uppercase tracking-wider">
            1. Executive Summary
          </h3>
          <p className="text-xs text-slate-300 leading-relaxed">
            This report summarizes the observed flight cycle inventory across{' '}
            <span className="font-mono text-white">{fleetOverview.total_engines}</span> benchmark
            turbofan units (
            <span className="font-mono text-white">
              {formatNumber(fleetOverview.total_telemetry_records)}
            </span>{' '}
            total recorded observations;{' '}
            <span className="font-mono text-white">{fleetOverview.prediction_ready_count}</span>{' '}
            units holding at least 30 consecutive cycles for LSTM inference). Session prediction
            coverage currently includes{' '}
            <span className="font-mono text-cyan-300">
              {predictionCoverage.successfulPredictionsCount}
            </span>{' '}
            evaluated unit(s). All predicted RUL values are model estimates derived from terminal
            30-cycle telemetry windows rather than actual remaining engine life.
          </p>
        </div>

        {predictionCoverage.successfulPredictionsCount === 0 && (
          <div className="flex items-start gap-2.5 rounded-md bg-navy-950 border border-border-subtle px-3.5 py-3 text-xs text-slate-300">
            <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
            <span>
              No fleet RUL predictions have been executed in the current browser session (auto-inference
              is intentionally disabled on this page). Visit the{' '}
              <strong className="text-white">AI Predictions</strong> workspace to evaluate engines and
              populate model-predicted RUL estimates here.
            </span>
          </div>
        )}

        {/* Priority / Observation Band Breakdown */}
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-white uppercase tracking-wider">
            2. Model-Predicted RUL Band Distribution & Filter Summary
          </h3>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="rounded-md bg-navy-950/70 border border-border-subtle p-3">
              <span className="text-[11px] font-mono text-rose-400 block">&le; 30 Predicted Cycles</span>
              <span className="text-lg font-bold font-mono text-white">{bandCounts.low}</span>
            </div>
            <div className="rounded-md bg-navy-950/70 border border-border-subtle p-3">
              <span className="text-[11px] font-mono text-amber-400 block">31–75 Predicted Cycles</span>
              <span className="text-lg font-bold font-mono text-white">{bandCounts.moderate}</span>
            </div>
            <div className="rounded-md bg-navy-950/70 border border-border-subtle p-3">
              <span className="text-[11px] font-mono text-emerald-400 block">&gt; 75 Predicted Cycles</span>
              <span className="text-lg font-bold font-mono text-white">{bandCounts.high}</span>
            </div>
            <div className="rounded-md bg-navy-950/70 border border-border-subtle p-3">
              <span className="text-[11px] font-mono text-slate-400 block">Pending Evaluation</span>
              <span className="text-lg font-bold font-mono text-white">{bandCounts.pending}</span>
            </div>
          </div>
          {fleetConfig.rulThresholdFilter !== null && (
            <p className="text-xs font-mono text-cyan-300">
              Active Threshold Filter (&le; {fleetConfig.rulThresholdFilter} predicted cycles):{' '}
              {thresholdMatchCount} engine(s) matched.
            </p>
          )}
        </div>

        {/* Fleet Inventory & Predicted RUL Table */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-white uppercase tracking-wider">
              3. Engine Inventory & Predicted RUL Schedule ({rows.length} engines)
            </h3>
            <span className="text-[11px] font-mono text-slate-400">Sort: {fleetConfig.sortBy}</span>
          </div>

          {rows.length === 0 ? (
            <EmptyState
              title="No Engines Match Active Filters"
              description="Adjust the RUL threshold or prediction coverage checkboxes above to display matching engines."
            />
          ) : (
            <div className="overflow-x-auto border border-border-subtle rounded-lg max-h-[480px] overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-navy-950 sticky top-0 z-10 border-b border-border-subtle text-[11px] font-mono uppercase text-slate-400">
                  <tr>
                    <th className="py-2.5 px-3">Unit ID</th>
                    <th className="py-2.5 px-3">Observed Cycles</th>
                    <th className="py-2.5 px-3">Window Span</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Model-Predicted RUL</th>
                    <th className="py-2.5 px-3">Predicted Band</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle/70 font-mono">
                  {rows.map((row) => (
                    <tr key={row.engineId} className="hover:bg-slate-900/40">
                      <td className="py-2 px-3 text-white font-semibold">
                        #{String(row.engineId).padStart(3, '0')}
                      </td>
                      <td className="py-2 px-3 text-slate-300">{row.totalCycles}</td>
                      <td className="py-2 px-3 text-slate-400">
                        {row.windowStartCycle && row.windowEndCycle
                          ? `${row.windowStartCycle}–${row.windowEndCycle}`
                          : row.isPredictionReady
                          ? 'Terminal 30 ready'
                          : 'Insufficient'}
                      </td>
                      <td className="py-2 px-3">
                        <Badge
                          variant={
                            row.predictionStatus === 'success'
                              ? 'emerald'
                              : row.predictionStatus === 'error'
                              ? 'rose'
                              : 'slate'
                          }
                        >
                          {row.predictionStatus}
                        </Badge>
                      </td>
                      <td className="py-2 px-3 text-cyan-300">
                        {row.predictedRul !== null ? `${row.predictedRul.toFixed(2)} cycles` : '—'}
                      </td>
                      <td className="py-2 px-3">
                        <Badge variant={getBandBadgeVariant(row.observationBand)}>
                          {row.observationBand}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <DocumentFooter metadata={metadata} />
      </Card>
    );
  }

  // -------------------------------------------------------------------------
  // 2. Engine Telemetry & Diagnostic Dossier Preview
  // -------------------------------------------------------------------------
  if (reportType === 'engine_diagnostic' && engineReport) {
    const { metadata, summary, telemetryRange, telemetry, prediction, sensorDescriptiveStats } =
      engineReport;

    const telemetryPreviewRows = showAllTelemetryRows
      ? telemetry
      : telemetry.slice(Math.max(0, telemetry.length - 15));

    const previewFeatures = sensorDescriptiveStats.slice(0, 6);

    return (
      <Card className="space-y-6">
        <DocumentHeader metadata={metadata} />

        {/* Unit Executive Overview */}
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-white uppercase tracking-wider">
            1. Engine Unit Summary & Available Inference State
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="rounded-md bg-navy-950/70 border border-border-subtle p-3.5 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-400">Engine Identifier:</span>
                <span className="font-mono text-white font-semibold">
                  Unit #{String(summary.engine_id).padStart(3, '0')}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Full Observed History:</span>
                <span className="font-mono text-slate-200">
                  Cycles {summary.first_cycle} to {summary.last_cycle} ({summary.total_cycles} total)
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Active Report Scope:</span>
                <span className="font-mono text-cyan-300">
                  Cycles {telemetryRange.startCycle}–{telemetryRange.endCycle} (
                  {telemetryRange.recordCount} records)
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Sequence Eligibility (&ge;30):</span>
                <span className="font-mono text-slate-200">
                  {summary.has_sufficient_history ? 'Eligible' : 'Insufficient History'}
                </span>
              </div>
            </div>

            <div className="rounded-md bg-navy-950/70 border border-border-subtle p-3.5 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-400">Session Prediction Status:</span>
                <span className="font-mono text-slate-200">
                  {prediction?.status ?? 'pending'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Model-Predicted RUL Estimate:</span>
                <span className="font-mono text-cyan-300 font-semibold">
                  {prediction?.status === 'success' && typeof prediction.predictedRul === 'number'
                    ? `${prediction.predictedRul.toFixed(2)} cycles`
                    : 'Not Evaluated in Session'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Evaluated Window:</span>
                <span className="font-mono text-slate-200">
                  {prediction && prediction.windowStartCycle > 0
                    ? `Cycles ${prediction.windowStartCycle}–${prediction.windowEndCycle}`
                    : '—'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Channels Analyzed:</span>
                <span className="font-mono text-slate-200">
                  {engineConfig.selectedFeatures.length} selected channels
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Descriptive Sensor Statistics */}
        <div className="space-y-3">
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-white uppercase tracking-wider">
              2. Descriptive Sensor Channel Statistics ({sensorDescriptiveStats.length} channels)
            </h3>
            <p className="text-[11px] text-slate-400">
              Arithmetic summary across the selected telemetry cycle range. Statistical differences
              are purely descriptive and do <strong className="text-slate-300">not</strong> represent
              validated anomaly alerts or component fault diagnoses.
            </p>
          </div>

          {telemetry.length === 0 ? (
            <EmptyState
              title="No Telemetry Records in Selected Range"
              description="Adjust Start Cycle / End Cycle bounds to inspect recorded engine observations."
            />
          ) : (
            <div className="overflow-x-auto border border-border-subtle rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-navy-950 border-b border-border-subtle text-[11px] font-mono uppercase text-slate-400">
                  <tr>
                    <th className="py-2.5 px-3">Channel</th>
                    <th className="py-2.5 px-3">Description</th>
                    <th className="py-2.5 px-3">First</th>
                    <th className="py-2.5 px-3">Latest</th>
                    <th className="py-2.5 px-3">Min</th>
                    <th className="py-2.5 px-3">Max</th>
                    <th className="py-2.5 px-3">Mean</th>
                    <th className="py-2.5 px-3">Net Change</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle/70 font-mono">
                  {sensorDescriptiveStats.map((stat) => (
                    <tr key={stat.featureName} className="hover:bg-slate-900/40">
                      <td className="py-2 px-3 text-cyan-300 font-semibold">{stat.featureName}</td>
                      <td className="py-2 px-3 font-sans text-slate-300">
                        {stat.label}
                        {stat.symbol ? ` (${stat.symbol})` : ''}
                        {stat.unit ? ` [${stat.unit}]` : ''}
                      </td>
                      <td className="py-2 px-3 text-slate-300">
                        {stat.firstValue !== null ? stat.firstValue.toFixed(3) : '—'}
                      </td>
                      <td className="py-2 px-3 text-white">
                        {stat.latestValue !== null ? stat.latestValue.toFixed(3) : '—'}
                      </td>
                      <td className="py-2 px-3 text-slate-400">
                        {stat.minValue !== null ? stat.minValue.toFixed(3) : '—'}
                      </td>
                      <td className="py-2 px-3 text-slate-400">
                        {stat.maxValue !== null ? stat.maxValue.toFixed(3) : '—'}
                      </td>
                      <td className="py-2 px-3 text-slate-300">
                        {stat.meanValue !== null ? stat.meanValue.toFixed(3) : '—'}
                      </td>
                      <td className="py-2 px-3 text-slate-300">
                        {stat.netChange !== null
                          ? `${stat.netChange >= 0 ? '+' : ''}${stat.netChange.toFixed(3)}`
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Chronological Telemetry Cycle History Sample */}
        {telemetry.length > 0 && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white uppercase tracking-wider">
                3. Telemetry Cycle Log ({telemetryPreviewRows.length} of {telemetry.length} rows shown)
              </h3>
              {telemetry.length > 15 && (
                <button
                  type="button"
                  onClick={() => setShowAllTelemetryRows((prev) => !prev)}
                  className="text-xs font-mono text-cyan-400 hover:text-cyan-300 underline"
                >
                  {showAllTelemetryRows
                    ? 'Show Latest 15 Cycles'
                    : `Show All ${telemetry.length} Cycles`}
                </button>
              )}
            </div>

            <div className="overflow-x-auto border border-border-subtle rounded-lg max-h-[360px] overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-navy-950 sticky top-0 z-10 border-b border-border-subtle text-[11px] font-mono uppercase text-slate-400">
                  <tr>
                    <th className="py-2 px-3">Cycle</th>
                    {previewFeatures.map((f) => (
                      <th key={f.featureName} className="py-2 px-3">
                        {f.featureName}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle/70 font-mono">
                  {telemetryPreviewRows.map((rec) => (
                    <tr key={rec.cycle} className="hover:bg-slate-900/40">
                      <td className="py-1.5 px-3 text-white font-semibold">{rec.cycle}</td>
                      {previewFeatures.map((f) => (
                        <td key={f.featureName} className="py-1.5 px-3 text-slate-300">
                          {typeof rec.sensors[f.featureName] === 'number'
                            ? rec.sensors[f.featureName].toFixed(3)
                            : '—'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {sensorDescriptiveStats.length > previewFeatures.length && (
              <p className="text-[11px] text-slate-500">
                Preview displays the first {previewFeatures.length} selected channels; export CSV or
                JSON for the complete multi-channel telemetry matrix.
              </p>
            )}
          </div>
        )}

        <DocumentFooter metadata={metadata} />
      </Card>
    );
  }

  // -------------------------------------------------------------------------
  // 3. Model Validation & Test Parity Audit Preview
  // -------------------------------------------------------------------------
  if (reportType === 'model_audit' && modelAuditReport) {
    const {
      metadata,
      overview,
      testParity,
      validationVsTestSummary,
      parityRecords,
      topAbsoluteResidualEngines,
      residualSummary,
    } = modelAuditReport;

    return (
      <Card className="space-y-6">
        <DocumentHeader metadata={metadata} />

        {/* Section 1: Validation vs Held-Out Test Metrics (Strictly Separated) */}
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-white uppercase tracking-wider">
            1. Validation Partition vs. Held-Out Blind Test Partition
          </h3>
          <p className="text-xs text-slate-300 leading-relaxed">
            {overview.evaluation_summary.generalization_notes}
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Validation Partition Box */}
            <div className="rounded-lg bg-navy-950/70 border border-cyan-800/40 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-cyan-300">
                  {validationVsTestSummary.validation.partition_name}
                </span>
                <Badge variant="cyan">Model Selection Partition</Badge>
              </div>
              <p className="text-[11px] text-slate-400">
                {validationVsTestSummary.validation.protocol_description}
              </p>
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border-subtle text-xs font-mono">
                <div>
                  <span className="text-[10px] text-slate-500 block">Samples</span>
                  <span className="text-white">
                    {formatNumber(validationVsTestSummary.validation.sample_count)}{' '}
                    {validationVsTestSummary.validation.sample_unit}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Validation RMSE</span>
                  <span className="text-cyan-300 font-semibold">
                    {validationVsTestSummary.validation.rmse.toFixed(4)} cycles
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Validation NASA Total</span>
                  <span className="text-white">
                    {validationVsTestSummary.validation.nasa_total_score.toFixed(2)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Validation NASA / Window</span>
                  <span className="text-white">
                    {validationVsTestSummary.validation.nasa_score_per_sample.toFixed(4)}
                  </span>
                </div>
              </div>
            </div>

            {/* Held-Out Test Partition Box */}
            <div className="rounded-lg bg-navy-950/70 border border-amber-800/40 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-amber-300">
                  {validationVsTestSummary.heldOutTest.partition_name}
                </span>
                <Badge variant="amber">Held-Out Test Partition</Badge>
              </div>
              <p className="text-[11px] text-slate-400">
                {validationVsTestSummary.heldOutTest.protocol_description}
              </p>
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border-subtle text-xs font-mono">
                <div>
                  <span className="text-[10px] text-slate-500 block">Engines Evaluated</span>
                  <span className="text-white">
                    {formatNumber(validationVsTestSummary.heldOutTest.sample_count)}{' '}
                    {validationVsTestSummary.heldOutTest.sample_unit}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Held-Out Test RMSE</span>
                  <span className="text-amber-300 font-semibold">
                    {validationVsTestSummary.heldOutTest.rmse.toFixed(4)} cycles
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Test NASA Total</span>
                  <span className="text-white">
                    {validationVsTestSummary.heldOutTest.nasa_total_score.toFixed(2)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Test NASA / Engine</span>
                  <span className="text-white">
                    {validationVsTestSummary.heldOutTest.nasa_score_per_sample.toFixed(4)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Section 2: NASA Asymmetric Scoring & Residual Statistics */}
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-white uppercase tracking-wider">
            2. NASA Asymmetric Scoring Formulation & Residual Summary
          </h3>
          <div className="rounded-md bg-navy-950/70 border border-border-subtle p-3.5 space-y-2 text-xs">
            <div className="font-mono text-cyan-300">{overview.nasa_scoring.formula}</div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] text-slate-300">
              <div>• {overview.nasa_scoring.under_prediction_penalty}</div>
              <div>• {overview.nasa_scoring.over_prediction_penalty}</div>
            </div>
            <p className="text-[11px] text-slate-400">{overview.nasa_scoring.asymmetry_interpretation}</p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs font-mono">
            <div className="rounded-md bg-navy-950/60 border border-border-subtle p-3">
              <span className="text-[10px] text-slate-500 block">Engines</span>
              <span className="text-white font-semibold">{residualSummary.engineCount}</span>
            </div>
            <div className="rounded-md bg-navy-950/60 border border-border-subtle p-3">
              <span className="text-[10px] text-amber-400 block">Over-Pred (d &gt; 0)</span>
              <span className="text-white font-semibold">{residualSummary.overPredictionCount}</span>
            </div>
            <div className="rounded-md bg-navy-950/60 border border-border-subtle p-3">
              <span className="text-[10px] text-cyan-400 block">Under-Pred (d &lt; 0)</span>
              <span className="text-white font-semibold">{residualSummary.underPredictionCount}</span>
            </div>
            <div className="rounded-md bg-navy-950/60 border border-border-subtle p-3">
              <span className="text-[10px] text-slate-500 block">Mean Residual</span>
              <span className="text-white font-semibold">
                {residualSummary.meanResidual >= 0 ? '+' : ''}
                {residualSummary.meanResidual.toFixed(3)}
              </span>
            </div>
            <div className="rounded-md bg-navy-950/60 border border-border-subtle p-3">
              <span className="text-[10px] text-rose-400 block">Max |Error|</span>
              <span className="text-white font-semibold">
                {residualSummary.maxAbsResidual.toFixed(2)} cycles
              </span>
            </div>
          </div>
        </div>

        {/* Section 3: Highest Absolute Residual Outliers */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-semibold text-white uppercase tracking-wider">
              3. Top {topAbsoluteResidualEngines.length} Highest Absolute Residual Engines
            </h3>
          </div>
          <div className="overflow-x-auto border border-border-subtle rounded-lg">
            <table className="w-full text-left border-collapse text-xs font-mono">
              <thead className="bg-navy-950 border-b border-border-subtle text-[11px] uppercase text-slate-400">
                <tr>
                  <th className="py-2 px-3">Unit ID</th>
                  <th className="py-2 px-3">Actual RUL</th>
                  <th className="py-2 px-3">Predicted RUL</th>
                  <th className="py-2 px-3">Residual (Pred - Actual)</th>
                  <th className="py-2 px-3">Abs Error</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle/70">
                {topAbsoluteResidualEngines.map((rec) => (
                  <tr key={rec.engine_id} className="hover:bg-slate-900/40">
                    <td className="py-2 px-3 text-white font-semibold">
                      #{String(rec.engine_id).padStart(3, '0')}
                    </td>
                    <td className="py-2 px-3 text-slate-300">{rec.actual_rul} cycles</td>
                    <td className="py-2 px-3 text-cyan-300">{rec.predicted_rul.toFixed(2)} cycles</td>
                    <td
                      className={`py-2 px-3 font-semibold ${
                        rec.residual > 0 ? 'text-amber-400' : 'text-cyan-400'
                      }`}
                    >
                      {rec.residual > 0 ? '+' : ''}
                      {rec.residual.toFixed(2)}
                    </td>
                    <td className="py-2 px-3 text-rose-300">
                      {Math.abs(rec.residual).toFixed(2)} cycles
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Section 4: Held-Out Test Parity Records */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-white uppercase tracking-wider">
              4. Held-Out Test Parity Ledger ({parityRecords.length} of {testParity.engine_count} engines)
            </h3>
            <span className="text-[11px] font-mono text-slate-400">
              Sort: {auditConfig.residualSortBy}
            </span>
          </div>
          <div className="overflow-x-auto border border-border-subtle rounded-lg max-h-[420px] overflow-y-auto">
            <table className="w-full text-left border-collapse text-xs font-mono">
              <thead className="bg-navy-950 sticky top-0 z-10 border-b border-border-subtle text-[11px] uppercase text-slate-400">
                <tr>
                  <th className="py-2 px-3">Unit ID</th>
                  <th className="py-2 px-3">Actual RUL (RUL_FD001.txt)</th>
                  <th className="py-2 px-3">Predicted RUL</th>
                  <th className="py-2 px-3">Residual</th>
                  <th className="py-2 px-3">Direction</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle/70">
                {parityRecords.map((rec) => (
                  <tr key={rec.engine_id} className="hover:bg-slate-900/40">
                    <td className="py-1.5 px-3 text-white font-semibold">
                      #{String(rec.engine_id).padStart(3, '0')}
                    </td>
                    <td className="py-1.5 px-3 text-slate-300">{rec.actual_rul}</td>
                    <td className="py-1.5 px-3 text-cyan-300">{rec.predicted_rul.toFixed(2)}</td>
                    <td
                      className={`py-1.5 px-3 ${
                        rec.residual > 0 ? 'text-amber-400' : 'text-cyan-400'
                      }`}
                    >
                      {rec.residual > 0 ? '+' : ''}
                      {rec.residual.toFixed(2)}
                    </td>
                    <td className="py-1.5 px-3 font-sans">
                      <Badge variant={rec.residual > 0 ? 'amber' : 'cyan'}>
                        {rec.residual > 0 ? 'Over-predicted' : rec.residual < 0 ? 'Under-predicted' : 'Exact'}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <DocumentFooter metadata={metadata} />
      </Card>
    );
  }

  return null;
};
