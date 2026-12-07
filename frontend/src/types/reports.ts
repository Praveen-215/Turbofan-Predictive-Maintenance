/**
 * TURBOGUARD AI — Phase 3E Reports Domain Models
 * Strongly typed schemas for Fleet Maintenance, Engine Diagnostic,
 * and Model Audit report configurations, assembled report payloads, and exports.
 *
 * Scientific & Data Integrity Boundaries:
 * - Operational fleet & engine reports rely strictly on observed telemetry and
 *   already-evaluated model predictions (never held-out ground-truth RUL).
 * - Held-out ground-truth RUL (from RUL_FD001.txt via /analytics/test-parity)
 *   is restricted exclusively to the Model Validation & Test Parity Audit report.
 * - No synthetic work orders, inspections, or regulatory compliance records.
 */

import {
  EngineSummaryResponse,
  FleetOverviewResponse,
  TelemetryRecord,
} from './fleet';
import {
  FleetPredictionItem,
  FleetPredictionStatus,
  HealthResponse,
} from './prediction';
import {
  AnalyticsOverviewResponse,
  PartitionMetrics,
  TestParityRecord,
  TestParityResponse,
} from './analytics';
import { SelectedFeatureName } from './sensors';

export const ACADEMIC_RESEARCH_DISCLAIMER =
  'TURBOGUARD AI is an academic research prototype evaluated on simulated NASA C-MAPSS FD001 data. Not certified for operational flight dispatch or airworthiness compliance.';

export type ReportType = 'fleet_maintenance' | 'engine_diagnostic' | 'model_audit';

export type ExportFormat = 'csv' | 'json' | 'pdf';

export interface ReportMetadata {
  reportType: ReportType;
  reportTitle: string;
  generatedAt: string; // ISO 8601 UTC timestamp
  datasetId: string;
  modelName: string | null;
  modelArtifact: string | null;
  windowLength: number | null;
  featureCount: number | null;
  groundTruthIncluded: boolean;
  disclaimer: string;
}

// ---------------------------------------------------------------------------
// Report Configurations
// ---------------------------------------------------------------------------

export type FleetReportSortOption =
  | 'engine_id'
  | 'predicted_rul_asc'
  | 'total_cycles_desc';

export interface FleetReportConfiguration {
  reportType: 'fleet_maintenance';
  /** Optional upper threshold on predicted RUL (cycles) to filter rows */
  rulThresholdFilter: number | null;
  /** Restrict rows to engines with >= 30 recorded cycles */
  onlyPredictionReady: boolean;
  /** Restrict rows to engines that have an evaluated prediction in this session */
  onlyEvaluatedPredictions: boolean;
  sortBy: FleetReportSortOption;
}

export interface EngineReportConfiguration {
  reportType: 'engine_diagnostic';
  engineId: number;
  startCycle?: number;
  endCycle?: number;
  selectedFeatures: SelectedFeatureName[];
}

export type AuditResidualSortOption = 'engine_id' | 'abs_residual_desc';

export interface ModelAuditConfiguration {
  reportType: 'model_audit';
  includeAllParityRecords: boolean;
  residualSortBy: AuditResidualSortOption;
  outlierLimit: number;
}

export type ReportConfiguration =
  | FleetReportConfiguration
  | EngineReportConfiguration
  | ModelAuditConfiguration;

// ---------------------------------------------------------------------------
// 1. Fleet RUL Maintenance & Scheduling Report
// ---------------------------------------------------------------------------

export type PredictedRulObservationBand =
  | '<= 30 cycles'
  | '31–75 cycles'
  | '> 75 cycles'
  | 'Not Evaluated';

export interface FleetMaintenanceReportRow {
  engineId: number;
  totalCycles: number;
  isPredictionReady: boolean;
  predictionStatus: FleetPredictionStatus;
  predictedRul: number | null;
  windowStartCycle: number | null;
  windowEndCycle: number | null;
  evaluatedAt: string | null;
  predictionError: string | null;
  observationBand: PredictedRulObservationBand;
}

export interface FleetPredictionCoverageSummary {
  totalEngines: number;
  predictionReadyEngines: number;
  evaluatedPredictionsCount: number;
  successfulPredictionsCount: number;
  failedPredictionsCount: number;
  pendingPredictionsCount: number;
  meanPredictedRul: number | null;
  minPredictedRul: number | null;
  maxPredictedRul: number | null;
}

export interface FleetMaintenanceReportData {
  metadata: ReportMetadata;
  fleetOverview: FleetOverviewResponse;
  health: HealthResponse | null;
  predictionCoverage: FleetPredictionCoverageSummary;
  rows: FleetMaintenanceReportRow[];
}

// ---------------------------------------------------------------------------
// 2. Engine Telemetry & Diagnostic Dossier
// ---------------------------------------------------------------------------

export interface EngineSensorDescriptiveStat {
  featureName: SelectedFeatureName;
  label: string;
  symbol?: string;
  unit?: string;
  firstValue: number | null;
  latestValue: number | null;
  minValue: number | null;
  maxValue: number | null;
  meanValue: number | null;
  /** Descriptive arithmetic change (latestValue - firstValue) across selected range */
  netChange: number | null;
}

export interface EngineDiagnosticReportData {
  metadata: ReportMetadata;
  summary: EngineSummaryResponse;
  telemetryRange: {
    startCycle: number;
    endCycle: number;
    recordCount: number;
  };
  telemetry: TelemetryRecord[];
  prediction: FleetPredictionItem | null;
  sensorDescriptiveStats: EngineSensorDescriptiveStat[];
}

// ---------------------------------------------------------------------------
// 3. Model Validation & Test Parity Audit
// ---------------------------------------------------------------------------

export interface ModelParityResidualSummary {
  engineCount: number;
  overPredictionCount: number;
  underPredictionCount: number;
  exactMatchCount: number;
  meanResidual: number;
  maxAbsResidual: number;
}

export interface ModelParityReportData {
  metadata: ReportMetadata;
  overview: AnalyticsOverviewResponse;
  testParity: TestParityResponse;
  health: HealthResponse | null;
  validationVsTestSummary: {
    validation: PartitionMetrics;
    heldOutTest: PartitionMetrics;
  };
  parityRecords: TestParityRecord[];
  topAbsoluteResidualEngines: TestParityRecord[];
  residualSummary: ModelParityResidualSummary;
}
