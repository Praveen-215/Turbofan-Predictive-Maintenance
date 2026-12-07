/**
 * TURBOGUARD AI — Shared Client-Side Export Utilities
 * Browser-native CSV & JSON serialization and download helpers.
 *
 * Guarantees:
 * - Zero third-party dependencies (browser Blob + URL APIs only).
 * - Proper RFC 4180 CSV escaping for commas, quotes, and newlines.
 * - UTF-8 BOM prefix support for Microsoft Excel compatibility.
 * - Safe filename sanitization and deterministic ISO 8601 timestamps.
 * - Safe empty dataset handling and leak-free DOM / ObjectURL cleanup.
 */

import {
  ACADEMIC_RESEARCH_DISCLAIMER,
  EngineDiagnosticReportData,
  FleetMaintenanceReportData,
  ModelParityReportData,
  ReportMetadata,
} from '../types/reports';
import { SelectedFeatureName } from '../types/sensors';

export interface JsonExportEnvelope<T> {
  project: string;
  dataset: string;
  reportType: string;
  exportedAt: string;
  modelInfo: {
    modelName: string | null;
    modelArtifact: string | null;
    windowLength: number | null;
    featureCount: number | null;
  };
  groundTruthIncluded: boolean;
  disclaimer: string;
  data: T;
}

export interface CsvDownloadOptions {
  headers: readonly string[];
  rows: ReadonlyArray<ReadonlyArray<unknown>>;
  filename: string;
  includeBom?: boolean;
  allowEmptyRows?: boolean;
}

/**
 * Returns the current UTC timestamp formatted strictly in ISO 8601.
 */
export function getIsoTimestamp(date: Date = new Date()): string {
  return date.toISOString();
}

/**
 * Sanitizes an export filename and enforces the expected file extension.
 */
export function sanitizeFilename(rawName: string, expectedExtension?: 'csv' | 'json'): string {
  const trimmed = rawName.trim();
  const safeBase = (trimmed || 'turboguard_export')
    .replace(/[/\\?%*:|"<>]/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_');

  if (!expectedExtension) {
    return safeBase;
  }

  const suffix = `.${expectedExtension}`;
  return safeBase.toLowerCase().endsWith(suffix) ? safeBase : `${safeBase}${suffix}`;
}

/**
 * Builds a deterministic date-stamped filename (e.g. turboguard_fleet_report_2026-12-06.csv).
 */
export function buildTimestampedFilename(
  prefix: string,
  extension: 'csv' | 'json',
  date: Date = new Date()
): string {
  const datePart = date.toISOString().slice(0, 10);
  return sanitizeFilename(`${prefix}_${datePart}`, extension);
}

/**
 * Escapes a single CSV field according to RFC 4180.
 * Wraps values in double quotes and doubles internal double quotes so commas,
 * embedded quotes, and CR/LF newlines never corrupt CSV structure.
 */
export function escapeCsvField(val: unknown): string {
  if (val === null || val === undefined) return '""';
  const str = String(val).replace(/"/g, '""');
  return `"${str}"`;
}

/**
 * Serializes headers and tabular rows into an RFC 4180 CSV string with optional UTF-8 BOM.
 */
export function buildCsvContent(
  headers: readonly string[],
  rows: ReadonlyArray<ReadonlyArray<unknown>>,
  includeBom = true
): string {
  if (headers.length === 0) return '';
  const serializedRows: string[] = [headers.map(escapeCsvField).join(',')];
  for (const row of rows) {
    serializedRows.push(row.map(escapeCsvField).join(','));
  }
  const body = serializedRows.join('\r\n');
  return includeBom ? `\uFEFF${body}` : body;
}

/**
 * Triggers a safe browser file download from an in-memory Blob without leaving
 * lingering DOM nodes or Object URLs.
 */
export function triggerBrowserDownload(
  content: BlobPart,
  mimeType: string,
  filename: string
): boolean {
  if (
    typeof document === 'undefined' ||
    typeof Blob === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return false;
  }

  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  let appended = false;

  try {
    link.setAttribute('href', url);
    link.setAttribute('download', sanitizeFilename(filename));
    link.setAttribute('rel', 'noopener');
    link.style.display = 'none';
    document.body.appendChild(link);
    appended = true;
    link.click();
    return true;
  } catch {
    return false;
  } finally {
    if (appended && link.parentNode) {
      link.parentNode.removeChild(link);
    }
    URL.revokeObjectURL(url);
  }
}

/**
 * Generates and downloads a UTF-8 CSV file.
 * Returns false safely when dataset rows are empty (unless allowEmptyRows=true).
 */
export function downloadCsvFile({
  headers,
  rows,
  filename,
  includeBom = true,
  allowEmptyRows = false,
}: CsvDownloadOptions): boolean {
  if (headers.length === 0) {
    return false;
  }
  if (rows.length === 0 && !allowEmptyRows) {
    return false;
  }

  const csvContent = buildCsvContent(headers, rows, includeBom);
  return triggerBrowserDownload(
    csvContent,
    'text/csv;charset=utf-8;',
    sanitizeFilename(filename, 'csv')
  );
}

/**
 * Wraps report data in a uniform metadata envelope for JSON export.
 */
export function createJsonExportEnvelope<T>(
  metadata: ReportMetadata,
  data: T
): JsonExportEnvelope<T> {
  return {
    project: 'TURBOGUARD AI — Predictive Maintenance',
    dataset: metadata.datasetId,
    reportType: metadata.reportType,
    exportedAt: getIsoTimestamp(),
    modelInfo: {
      modelName: metadata.modelName,
      modelArtifact: metadata.modelArtifact,
      windowLength: metadata.windowLength,
      featureCount: metadata.featureCount,
    },
    groundTruthIncluded: metadata.groundTruthIncluded,
    disclaimer: metadata.disclaimer || ACADEMIC_RESEARCH_DISCLAIMER,
    data,
  };
}

/**
 * Serializes any JSON-compatible payload with 2-space indentation and triggers download.
 * Returns false safely for null/undefined payloads or empty arrays (when array passed).
 */
export function downloadJsonFile<T>(payload: T, filename: string): boolean {
  if (payload === null || payload === undefined) {
    return false;
  }
  if (Array.isArray(payload) && payload.length === 0) {
    return false;
  }

  const jsonContent = JSON.stringify(payload, null, 2);
  return triggerBrowserDownload(
    jsonContent,
    'application/json;charset=utf-8;',
    sanitizeFilename(filename, 'json')
  );
}

// ---------------------------------------------------------------------------
// Domain-Specific Report Exporters (Stage 3 Ready)
// ---------------------------------------------------------------------------

/**
 * Exports Fleet RUL Maintenance & Scheduling report rows to CSV.
 * Contains strictly observed telemetry and client-evaluated model predictions.
 */
export function exportFleetReportCsv(
  report: FleetMaintenanceReportData,
  customFilename?: string
): boolean {
  if (!report || report.rows.length === 0) {
    return false;
  }

  const headers = [
    'Engine Unit ID',
    'Total Observed Cycles',
    'Prediction Ready (>=30 Cycles)',
    'Prediction Status',
    'Predicted RUL (Cycles)',
    'Observation Band',
    'Window Start Cycle',
    'Window End Cycle',
    'Evaluated Timestamp (ISO 8601)',
    'Error Details',
  ];

  const rows = report.rows.map((row) => [
    row.engineId,
    row.totalCycles,
    row.isPredictionReady ? 'Yes' : 'No',
    row.predictionStatus,
    row.predictedRul !== null ? row.predictedRul : '',
    row.observationBand,
    row.windowStartCycle !== null ? row.windowStartCycle : '',
    row.windowEndCycle !== null ? row.windowEndCycle : '',
    row.evaluatedAt || '',
    row.predictionError || '',
  ]);

  const filename =
    customFilename || buildTimestampedFilename('turboguard_fleet_maintenance_report', 'csv');

  return downloadCsvFile({ headers, rows, filename, includeBom: true });
}

/**
 * Exports Fleet RUL Maintenance & Scheduling report with standardized JSON envelope.
 */
export function exportFleetReportJson(
  report: FleetMaintenanceReportData,
  customFilename?: string
): boolean {
  if (!report || report.rows.length === 0) {
    return false;
  }

  const envelope = createJsonExportEnvelope(report.metadata, {
    fleetOverview: {
      totalEngines: report.fleetOverview.total_engines,
      totalTelemetryRecords: report.fleetOverview.total_telemetry_records,
      predictionReadyCount: report.fleetOverview.prediction_ready_count,
    },
    predictionCoverage: report.predictionCoverage,
    rows: report.rows,
  });

  const filename =
    customFilename || buildTimestampedFilename('turboguard_fleet_maintenance_report', 'json');

  return downloadJsonFile(envelope, filename);
}

/**
 * Exports Single-Engine Telemetry & Diagnostic Dossier chronological records to CSV.
 */
export function exportEngineReportCsv(
  report: EngineDiagnosticReportData,
  featuresToInclude?: SelectedFeatureName[],
  customFilename?: string
): boolean {
  if (!report || report.telemetry.length === 0) {
    return false;
  }

  const featureKeys =
    featuresToInclude && featuresToInclude.length > 0
      ? featuresToInclude
      : report.sensorDescriptiveStats.map((s) => s.featureName);

  const headers = ['Engine Unit ID', 'Flight Cycle', ...featureKeys];

  const rows = report.telemetry.map((record) => [
    report.summary.engine_id,
    record.cycle,
    ...featureKeys.map((feat) => record.sensors[feat] ?? ''),
  ]);

  const filename =
    customFilename ||
    buildTimestampedFilename(`turboguard_engine_${report.summary.engine_id}_telemetry`, 'csv');

  return downloadCsvFile({ headers, rows, filename, includeBom: true });
}

/**
 * Exports Single-Engine Telemetry & Diagnostic Dossier with descriptive stats and metadata envelope.
 */
export function exportEngineReportJson(
  report: EngineDiagnosticReportData,
  customFilename?: string
): boolean {
  if (!report || report.telemetry.length === 0) {
    return false;
  }

  const envelope = createJsonExportEnvelope(report.metadata, {
    summary: report.summary,
    telemetryRange: report.telemetryRange,
    prediction: report.prediction,
    sensorDescriptiveStats: report.sensorDescriptiveStats,
    telemetry: report.telemetry,
  });

  const filename =
    customFilename ||
    buildTimestampedFilename(`turboguard_engine_${report.summary.engine_id}_dossier`, 'json');

  return downloadJsonFile(envelope, filename);
}

/**
 * Exports Held-Out Test Parity & Model Audit records to CSV.
 */
export function exportModelAuditReportCsv(
  report: ModelParityReportData,
  customFilename?: string
): boolean {
  if (!report || report.parityRecords.length === 0) {
    return false;
  }

  const headers = [
    'Engine Unit ID',
    'Actual Held-Out RUL (Cycles)',
    'Predicted RUL (Cycles)',
    'Residual (Predicted - Actual)',
    'Absolute Error (Cycles)',
  ];

  const rows = report.parityRecords.map((rec) => [
    rec.engine_id,
    rec.actual_rul,
    rec.predicted_rul,
    rec.residual,
    Math.abs(rec.residual),
  ]);

  const filename =
    customFilename || buildTimestampedFilename('turboguard_model_test_parity_audit', 'csv');

  return downloadCsvFile({ headers, rows, filename, includeBom: true });
}

/**
 * Exports complete Model Validation & Test Parity Audit report with validation vs. test metrics separation.
 */
export function exportModelAuditReportJson(
  report: ModelParityReportData,
  customFilename?: string
): boolean {
  if (!report || report.parityRecords.length === 0) {
    return false;
  }

  const envelope = createJsonExportEnvelope(report.metadata, {
    datasetProtocol: report.overview.dataset_protocol,
    validationVsTestSummary: report.validationVsTestSummary,
    testParitySummary: report.testParity.summary,
    residualSummary: report.residualSummary,
    topAbsoluteResidualEngines: report.topAbsoluteResidualEngines,
    parityRecords: report.parityRecords,
  });

  const filename =
    customFilename || buildTimestampedFilename('turboguard_model_test_parity_audit', 'json');

  return downloadJsonFile(envelope, filename);
}
