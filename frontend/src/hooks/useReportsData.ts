/**
 * TURBOGUARD AI — Reports Data Orchestration Hook (Phase 3E, Stage 2)
 *
 * Orchestrates existing backend REST APIs and client-side prediction state to
 * assemble typed report payloads for:
 *   1. Fleet RUL Maintenance & Scheduling Report
 *   2. Engine Telemetry & Diagnostic Dossier
 *   3. Model Validation & Test Parity Audit
 *
 * Strict Data Integrity Guarantees:
 * - Ground-truth isolation: `api.getAnalyticsTestParity()` is NEVER requested
 *   when `reportType` is `'fleet_maintenance'` or `'engine_diagnostic'`.
 * - No automatic model inference: Never calls `predictRul` or `getEngineReplay(..., true)`.
 *   Operational fleet & engine reports surface only already-evaluated session predictions.
 * - Stale-request protection: Uses a monotonic request generation counter and active
 *   configuration refs so out-of-order async responses cannot overwrite newer state.
 * - Session-level response caching prevents duplicate HTTP calls when switching tabs.
 */

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { api } from '../services/api';
import { ApiError } from '../types/api';
import {
  EngineSummaryResponse,
  FleetOverviewResponse,
  TelemetryRecord,
} from '../types/fleet';
import { FleetPredictionItem, HealthResponse } from '../types/prediction';
import { AnalyticsOverviewResponse, TestParityResponse } from '../types/analytics';
import { CANONICAL_FEATURE_ORDER, getSensorMetadata, SelectedFeatureName } from '../types/sensors';
import {
  ACADEMIC_RESEARCH_DISCLAIMER,
  EngineDiagnosticReportData,
  EngineReportConfiguration,
  EngineSensorDescriptiveStat,
  FleetMaintenanceReportData,
  FleetMaintenanceReportRow,
  FleetReportConfiguration,
  ModelAuditConfiguration,
  ModelParityReportData,
  PredictedRulObservationBand,
  ReportMetadata,
  ReportType,
} from '../types/reports';
import { getIsoTimestamp } from '../lib/exportUtils';
import { useFleetPredictions } from './useFleetPredictions';

const DEFAULT_FLEET_CONFIG: FleetReportConfiguration = {
  reportType: 'fleet_maintenance',
  rulThresholdFilter: null,
  onlyPredictionReady: false,
  onlyEvaluatedPredictions: false,
  sortBy: 'engine_id',
};

const DEFAULT_ENGINE_CONFIG: EngineReportConfiguration = {
  reportType: 'engine_diagnostic',
  engineId: 1,
  selectedFeatures: [...CANONICAL_FEATURE_ORDER],
};

const DEFAULT_AUDIT_CONFIG: ModelAuditConfiguration = {
  reportType: 'model_audit',
  includeAllParityRecords: true,
  residualSortBy: 'engine_id',
  outlierLimit: 10,
};

interface CachedEngineDossier {
  summary: EngineSummaryResponse;
  telemetry: TelemetryRecord[];
}

function isValidEngineId(id: number): boolean {
  return Number.isInteger(id) && id >= 1 && id <= 100;
}

function classifyPredictedRulBand(predictedRul: number | null): PredictedRulObservationBand {
  if (predictedRul === null || !Number.isFinite(predictedRul)) {
    return 'Not Evaluated';
  }
  if (predictedRul <= 30) {
    return '<= 30 cycles';
  }
  if (predictedRul <= 75) {
    return '31–75 cycles';
  }
  return '> 75 cycles';
}

function buildMetadata(
  reportType: ReportType,
  reportTitle: string,
  generatedAt: string,
  health: HealthResponse | null,
  overview: AnalyticsOverviewResponse | null,
  groundTruthIncluded: boolean
): ReportMetadata {
  return {
    reportType,
    reportTitle,
    generatedAt,
    datasetId: overview?.dataset_protocol.dataset_name ?? 'NASA C-MAPSS FD001',
    modelName: health?.model_name ?? (health?.metadata?.model_name as string | undefined) ?? null,
    modelArtifact: overview?.artifact_provenance.artifacts[0]?.file_path ?? null,
    windowLength:
      overview?.dataset_protocol.window_size ??
      (typeof health?.metadata?.window_length === 'number' ? health.metadata.window_length : null),
    featureCount: health?.features_count ?? overview?.dataset_protocol.feature_count ?? null,
    groundTruthIncluded,
    disclaimer: ACADEMIC_RESEARCH_DISCLAIMER,
  };
}

export interface UseReportsDataOptions {
  initialReportType?: ReportType;
  initialEngineId?: number;
}

export interface UseReportsDataResult {
  // Report selection & configuration
  reportType: ReportType;
  setReportType: (reportType: ReportType) => void;
  fleetConfig: FleetReportConfiguration;
  setFleetConfig: React.Dispatch<React.SetStateAction<FleetReportConfiguration>>;
  engineConfig: EngineReportConfiguration;
  setEngineConfig: React.Dispatch<React.SetStateAction<EngineReportConfiguration>>;
  auditConfig: ModelAuditConfiguration;
  setAuditConfig: React.Dispatch<React.SetStateAction<ModelAuditConfiguration>>;

  // Assembled report payloads (scoped strictly by active/available data)
  fleetReport: FleetMaintenanceReportData | null;
  engineReport: EngineDiagnosticReportData | null;
  modelAuditReport: ModelParityReportData | null;

  // Shared underlying service snapshots
  fleetOverview: FleetOverviewResponse | null;
  health: HealthResponse | null;
  lastGeneratedAt: string | null;

  // Async lifecycle state
  loading: boolean;
  error: ApiError | null;
  refresh: () => Promise<void>;
}

export function useReportsData(
  options: UseReportsDataOptions = {}
): UseReportsDataResult {
  const { initialReportType = 'fleet_maintenance', initialEngineId = 1 } = options;

  const [reportType, setReportTypeState] = useState<ReportType>(initialReportType);
  const [fleetConfig, setFleetConfig] = useState<FleetReportConfiguration>(DEFAULT_FLEET_CONFIG);
  const [engineConfig, setEngineConfig] = useState<EngineReportConfiguration>(() => ({
    ...DEFAULT_ENGINE_CONFIG,
    engineId: isValidEngineId(initialEngineId) ? initialEngineId : 1,
  }));
  const [auditConfig, setAuditConfig] = useState<ModelAuditConfiguration>(DEFAULT_AUDIT_CONFIG);

  // Read-only access to already-evaluated client-side fleet predictions (never triggers inference)
  const { predictions: evaluatedPredictionsMap } = useFleetPredictions();

  // Fetched data states
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [fleetOverview, setFleetOverview] = useState<FleetOverviewResponse | null>(null);
  const [activeEngineData, setActiveEngineData] = useState<CachedEngineDossier | null>(null);
  const [analyticsOverview, setAnalyticsOverview] = useState<AnalyticsOverviewResponse | null>(null);
  const [testParity, setTestParity] = useState<TestParityResponse | null>(null);
  const [lastGeneratedAt, setLastGeneratedAt] = useState<string | null>(null);

  // Async status states
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<ApiError | null>(null);

  // Session caches to eliminate duplicate network requests when switching views
  const healthCacheRef = useRef<HealthResponse | null>(null);
  const fleetCacheRef = useRef<FleetOverviewResponse | null>(null);
  const engineCacheRef = useRef<Map<number, CachedEngineDossier>>(new Map());
  const analyticsOverviewCacheRef = useRef<AnalyticsOverviewResponse | null>(null);
  const testParityCacheRef = useRef<TestParityResponse | null>(null);

  // Concurrency and stale-response protection refs
  const isMountedRef = useRef<boolean>(true);
  const requestGenRef = useRef<number>(0);
  const activeReportTypeRef = useRef<ReportType>(reportType);
  activeReportTypeRef.current = reportType;
  const activeEngineIdRef = useRef<number>(engineConfig.engineId);
  activeEngineIdRef.current = engineConfig.engineId;

  const setReportType = useCallback((nextType: ReportType) => {
    activeReportTypeRef.current = nextType;
    requestGenRef.current += 1;
    setError(null);
    setReportTypeState(nextType);
  }, []);

  const loadForConfiguration = useCallback(
    async (
      targetType: ReportType,
      targetEngineId: number,
      bypassCache = false
    ) => {
      const requestId = ++requestGenRef.current;

      if (targetType === 'engine_diagnostic' && !isValidEngineId(targetEngineId)) {
        setError({
          status: 400,
          message: `Invalid Engine ID: ${targetEngineId}. Valid range is 1 to 100.`,
          isOffline: false,
        });
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);

      try {
        // 1. Health metadata is shared across all reports (safe, no ground truth)
        const healthPromise =
          !bypassCache && healthCacheRef.current
            ? Promise.resolve(healthCacheRef.current)
            : api.getHealth();

        if (targetType === 'fleet_maintenance') {
          const fleetPromise =
            !bypassCache && fleetCacheRef.current
              ? Promise.resolve(fleetCacheRef.current)
              : api.getFleetOverview();

          const [healthRes, fleetRes] = await Promise.all([healthPromise, fleetPromise]);

          if (
            !isMountedRef.current ||
            requestGenRef.current !== requestId ||
            activeReportTypeRef.current !== targetType
          ) {
            return;
          }

          healthCacheRef.current = healthRes;
          fleetCacheRef.current = fleetRes;
          setHealth(healthRes);
          setFleetOverview(fleetRes);
          setLastGeneratedAt(getIsoTimestamp());
        } else if (targetType === 'engine_diagnostic') {
          const fleetPromise =
            !bypassCache && fleetCacheRef.current
              ? Promise.resolve(fleetCacheRef.current)
              : api.getFleetOverview();

          const cachedEngine = !bypassCache ? engineCacheRef.current.get(targetEngineId) : undefined;
          const enginePromise: Promise<CachedEngineDossier> = cachedEngine
            ? Promise.resolve(cachedEngine)
            : Promise.all([
                api.getEngineSummary(targetEngineId),
                api.getEngineTelemetry(targetEngineId),
              ]).then(([summary, telemetryRes]) => ({
                summary,
                telemetry: [...telemetryRes.telemetry].sort((a, b) => a.cycle - b.cycle),
              }));

          const [healthRes, fleetRes, engineRes] = await Promise.all([
            healthPromise,
            fleetPromise,
            enginePromise,
          ]);

          if (
            !isMountedRef.current ||
            requestGenRef.current !== requestId ||
            activeReportTypeRef.current !== targetType ||
            activeEngineIdRef.current !== targetEngineId
          ) {
            return;
          }

          healthCacheRef.current = healthRes;
          fleetCacheRef.current = fleetRes;
          engineCacheRef.current.set(targetEngineId, engineRes);

          setHealth(healthRes);
          setFleetOverview(fleetRes);
          setActiveEngineData(engineRes);
          setLastGeneratedAt(getIsoTimestamp());
        } else if (targetType === 'model_audit') {
          // Ground-truth test-parity is ONLY fetched when reportType === 'model_audit'
          const overviewPromise =
            !bypassCache && analyticsOverviewCacheRef.current
              ? Promise.resolve(analyticsOverviewCacheRef.current)
              : api.getAnalyticsOverview();

          const parityPromise =
            !bypassCache && testParityCacheRef.current
              ? Promise.resolve(testParityCacheRef.current)
              : api.getAnalyticsTestParity();

          const [healthRes, overviewRes, parityRes] = await Promise.all([
            healthPromise,
            overviewPromise,
            parityPromise,
          ]);

          if (
            !isMountedRef.current ||
            requestGenRef.current !== requestId ||
            activeReportTypeRef.current !== targetType
          ) {
            return;
          }

          healthCacheRef.current = healthRes;
          analyticsOverviewCacheRef.current = overviewRes;
          testParityCacheRef.current = parityRes;

          setHealth(healthRes);
          setAnalyticsOverview(overviewRes);
          setTestParity(parityRes);
          setLastGeneratedAt(getIsoTimestamp());
        }
      } catch (err: unknown) {
        if (
          !isMountedRef.current ||
          requestGenRef.current !== requestId ||
          activeReportTypeRef.current !== targetType
        ) {
          return;
        }
        setError(err as ApiError);
      } finally {
        if (
          isMountedRef.current &&
          requestGenRef.current === requestId &&
          activeReportTypeRef.current === targetType
        ) {
          setLoading(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    isMountedRef.current = true;
    loadForConfiguration(reportType, engineConfig.engineId, false);
    return () => {
      isMountedRef.current = false;
    };
  }, [reportType, engineConfig.engineId, loadForConfiguration]);

  const refresh = useCallback(async () => {
    await loadForConfiguration(reportType, engineConfig.engineId, true);
  }, [reportType, engineConfig.engineId, loadForConfiguration]);

  // ---------------------------------------------------------------------------
  // 1. Assemble Fleet Maintenance Report (Strictly Predicted RUL + Telemetry)
  // ---------------------------------------------------------------------------
  const fleetReport: FleetMaintenanceReportData | null = useMemo(() => {
    if (!fleetOverview) return null;

    let successfulPredictionsCount = 0;
    let failedPredictionsCount = 0;
    let pendingPredictionsCount = 0;
    let rulSum = 0;
    let minPredictedRul: number | null = null;
    let maxPredictedRul: number | null = null;

    const allRows: FleetMaintenanceReportRow[] = fleetOverview.engine_ids.map((engineId) => {
      const totalCycles =
        fleetOverview.per_engine_cycles[engineId.toString()] ??
        fleetOverview.per_engine_cycles[engineId] ??
        0;
      const isPredictionReady = totalCycles >= 30;
      const predItem: FleetPredictionItem | undefined = evaluatedPredictionsMap.get(engineId);

      const status = predItem?.status ?? 'pending';
      const predictedRul =
        status === 'success' && typeof predItem?.predictedRul === 'number'
          ? predItem.predictedRul
          : null;

      if (status === 'success' && predictedRul !== null) {
        successfulPredictionsCount++;
        rulSum += predictedRul;
        if (minPredictedRul === null || predictedRul < minPredictedRul) {
          minPredictedRul = predictedRul;
        }
        if (maxPredictedRul === null || predictedRul > maxPredictedRul) {
          maxPredictedRul = predictedRul;
        }
      } else if (status === 'error') {
        failedPredictionsCount++;
      } else {
        pendingPredictionsCount++;
      }

      return {
        engineId,
        totalCycles,
        isPredictionReady,
        predictionStatus: status,
        predictedRul,
        windowStartCycle: predItem && predItem.windowStartCycle > 0 ? predItem.windowStartCycle : null,
        windowEndCycle: predItem && predItem.windowEndCycle > 0 ? predItem.windowEndCycle : null,
        evaluatedAt: predItem?.evaluatedAt ?? null,
        predictionError: predItem?.error ?? null,
        observationBand: classifyPredictedRulBand(predictedRul),
      };
    });

    // Apply client-side report configuration filters
    const filteredRows = allRows.filter((row) => {
      if (fleetConfig.onlyPredictionReady && !row.isPredictionReady) return false;
      if (fleetConfig.onlyEvaluatedPredictions && row.predictionStatus !== 'success') return false;
      if (fleetConfig.rulThresholdFilter !== null) {
        if (row.predictedRul === null || row.predictedRul > fleetConfig.rulThresholdFilter) {
          return false;
        }
      }
      return true;
    });

    // Sort deterministically
    filteredRows.sort((a, b) => {
      if (fleetConfig.sortBy === 'predicted_rul_asc') {
        if (a.predictedRul === null && b.predictedRul === null) return a.engineId - b.engineId;
        if (a.predictedRul === null) return 1;
        if (b.predictedRul === null) return -1;
        if (a.predictedRul !== b.predictedRul) return a.predictedRul - b.predictedRul;
        return a.engineId - b.engineId;
      }
      if (fleetConfig.sortBy === 'total_cycles_desc') {
        if (b.totalCycles !== a.totalCycles) return b.totalCycles - a.totalCycles;
        return a.engineId - b.engineId;
      }
      return a.engineId - b.engineId;
    });

    const timestamp = lastGeneratedAt ?? getIsoTimestamp();

    return {
      metadata: buildMetadata(
        'fleet_maintenance',
        'Fleet RUL Maintenance & Scheduling Report',
        timestamp,
        health,
        null, // Never attach test-parity metrics to operational report
        false
      ),
      fleetOverview,
      health,
      predictionCoverage: {
        totalEngines: fleetOverview.total_engines,
        predictionReadyEngines: fleetOverview.prediction_ready_count,
        evaluatedPredictionsCount: successfulPredictionsCount + failedPredictionsCount,
        successfulPredictionsCount,
        failedPredictionsCount,
        pendingPredictionsCount,
        meanPredictedRul:
          successfulPredictionsCount > 0 ? rulSum / successfulPredictionsCount : null,
        minPredictedRul,
        maxPredictedRul,
      },
      rows: filteredRows,
    };
  }, [fleetOverview, evaluatedPredictionsMap, fleetConfig, health, lastGeneratedAt]);

  // ---------------------------------------------------------------------------
  // 2. Assemble Engine Telemetry & Diagnostic Dossier
  // ---------------------------------------------------------------------------
  const engineReport: EngineDiagnosticReportData | null = useMemo(() => {
    if (!activeEngineData || activeEngineData.summary.engine_id !== engineConfig.engineId) {
      return null;
    }

    const { summary, telemetry } = activeEngineData;
    const minCycle = engineConfig.startCycle ?? summary.first_cycle;
    const maxCycle = engineConfig.endCycle ?? summary.last_cycle;

    const scopedTelemetry = telemetry.filter(
      (rec) => rec.cycle >= minCycle && rec.cycle <= maxCycle
    );

    const featureList: SelectedFeatureName[] =
      engineConfig.selectedFeatures.length > 0
        ? engineConfig.selectedFeatures
        : [...CANONICAL_FEATURE_ORDER];

    const sensorDescriptiveStats: EngineSensorDescriptiveStat[] = featureList.map(
      (featureName) => {
        const meta = getSensorMetadata(featureName);
        let firstValue: number | null = null;
        let latestValue: number | null = null;
        let minValue: number | null = null;
        let maxValue: number | null = null;
        let sum = 0;
        let count = 0;

        for (const rec of scopedTelemetry) {
          const val = rec.sensors[featureName];
          if (typeof val === 'number' && Number.isFinite(val)) {
            if (firstValue === null) firstValue = val;
            latestValue = val;
            if (minValue === null || val < minValue) minValue = val;
            if (maxValue === null || val > maxValue) maxValue = val;
            sum += val;
            count++;
          }
        }

        const meanValue = count > 0 ? sum / count : null;
        const netChange =
          firstValue !== null && latestValue !== null ? latestValue - firstValue : null;

        return {
          featureName,
          label: meta?.label ?? featureName,
          symbol: meta?.symbol,
          unit: meta?.unit,
          firstValue,
          latestValue,
          minValue,
          maxValue,
          meanValue,
          netChange,
        };
      }
    );

    const sessionPrediction = evaluatedPredictionsMap.get(summary.engine_id) ?? null;
    const timestamp = lastGeneratedAt ?? getIsoTimestamp();

    return {
      metadata: buildMetadata(
        'engine_diagnostic',
        `Engine #${summary.engine_id} Telemetry & Diagnostic Dossier`,
        timestamp,
        health,
        null,
        false
      ),
      summary,
      telemetryRange: {
        startCycle: scopedTelemetry[0]?.cycle ?? minCycle,
        endCycle: scopedTelemetry[scopedTelemetry.length - 1]?.cycle ?? maxCycle,
        recordCount: scopedTelemetry.length,
      },
      telemetry: scopedTelemetry,
      prediction: sessionPrediction,
      sensorDescriptiveStats,
    };
  }, [
    activeEngineData,
    engineConfig,
    evaluatedPredictionsMap,
    health,
    lastGeneratedAt,
  ]);

  // ---------------------------------------------------------------------------
  // 3. Assemble Model Validation & Test Parity Audit Report (Isolated Parity Data)
  // ---------------------------------------------------------------------------
  const modelAuditReport: ModelParityReportData | null = useMemo(() => {
    if (reportType !== 'model_audit' || !analyticsOverview || !testParity) {
      return null;
    }

    const sortedRecords = [...testParity.records].sort((a, b) => {
      if (auditConfig.residualSortBy === 'abs_residual_desc') {
        const diff = Math.abs(b.residual) - Math.abs(a.residual);
        if (diff !== 0) return diff;
      }
      return a.engine_id - b.engine_id;
    });

    const outliers = [...testParity.records]
      .sort((a, b) => Math.abs(b.residual) - Math.abs(a.residual) || a.engine_id - b.engine_id)
      .slice(0, Math.max(1, auditConfig.outlierLimit));

    let overPredictionCount = 0;
    let underPredictionCount = 0;
    let exactMatchCount = 0;
    let residualSum = 0;
    let maxAbsResidual = 0;

    for (const rec of testParity.records) {
      if (rec.residual > 0) overPredictionCount++;
      else if (rec.residual < 0) underPredictionCount++;
      else exactMatchCount++;

      residualSum += rec.residual;
      const absErr = Math.abs(rec.residual);
      if (absErr > maxAbsResidual) maxAbsResidual = absErr;
    }

    const timestamp = lastGeneratedAt ?? getIsoTimestamp();

    return {
      metadata: buildMetadata(
        'model_audit',
        'Model Validation & Held-Out Test Parity Audit',
        timestamp,
        health,
        analyticsOverview,
        true
      ),
      overview: analyticsOverview,
      testParity,
      health,
      validationVsTestSummary: {
        validation: analyticsOverview.evaluation_summary.validation_metrics,
        heldOutTest: analyticsOverview.evaluation_summary.blind_test_metrics,
      },
      parityRecords: auditConfig.includeAllParityRecords ? sortedRecords : outliers,
      topAbsoluteResidualEngines: outliers,
      residualSummary: {
        engineCount: testParity.records.length,
        overPredictionCount,
        underPredictionCount,
        exactMatchCount,
        meanResidual:
          testParity.records.length > 0 ? residualSum / testParity.records.length : 0,
        maxAbsResidual,
      },
    };
  }, [reportType, analyticsOverview, testParity, auditConfig, health, lastGeneratedAt]);

  return {
    reportType,
    setReportType,
    fleetConfig,
    setFleetConfig,
    engineConfig,
    setEngineConfig,
    auditConfig,
    setAuditConfig,
    fleetReport,
    engineReport,
    modelAuditReport,
    fleetOverview,
    health,
    lastGeneratedAt,
    loading,
    error,
    refresh,
  };
}
