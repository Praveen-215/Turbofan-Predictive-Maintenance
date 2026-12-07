import React from 'react';
import { ShieldAlert } from 'lucide-react';
import { Header } from '../components/layout/Header';
import { ErrorAlert } from '../components/common/ErrorAlert';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { EmptyState } from '../components/common/EmptyState';
import { useReportsData } from '../hooks/useReportsData';
import { ConnectionStatus } from '../hooks/useHealthCheck';
import { ACADEMIC_RESEARCH_DISCLAIMER } from '../types/reports';
import {
  ReportTypeSelector,
  ReportConfigControls,
  ReportSummaryCards,
  ReportExportToolbar,
  ReportDocumentView,
} from '../components/reports';

/**
 * ReportsPage (Phase 3E, Stage 3)
 * Interactive engineering reporting center supporting:
 *   A. Fleet RUL Maintenance & Scheduling Report (operational, predicted RUL only)
 *   B. Engine Telemetry & Diagnostic Dossier (unit-level telemetry & descriptive stats)
 *   C. Model Validation & Test Parity Audit (separated validation & held-out RUL_FD001 audit)
 */
export const ReportsPage: React.FC = () => {
  const {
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
    loading,
    error,
    refresh,
  } = useReportsData();

  const connectionStatus: ConnectionStatus = error?.isOffline
    ? 'offline'
    : health?.status === 'healthy'
    ? 'healthy'
    : loading
    ? 'checking'
    : 'unhealthy';

  const activeReportReady =
    (reportType === 'fleet_maintenance' && fleetReport !== null) ||
    (reportType === 'engine_diagnostic' && engineReport !== null) ||
    (reportType === 'model_audit' && modelAuditReport !== null);

  return (
    <div className="min-h-screen flex flex-col">
      <Header
        title="Fleet Maintenance & Compliance Reports"
        subtitle="Automated telemetry scheduling dossiers, engine diagnostics, and model parity audits"
        status={connectionStatus}
        modelName={health?.model_name}
        onRefresh={refresh}
        isRefreshing={loading}
      />

      <div className="p-6 space-y-6 flex-1 max-w-7xl w-full mx-auto">
        {/* Prominent Academic Prototype Disclaimer */}
        <div className="flex items-start gap-3 rounded-lg bg-amber-950/25 border border-amber-800/50 px-4 py-3 text-xs text-amber-200/95">
          <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <span className="font-semibold text-amber-300">Academic Prototype Notice: </span>
            {ACADEMIC_RESEARCH_DISCLAIMER}
          </p>
        </div>

        {/* Report Type Selector (A / B / C) */}
        <ReportTypeSelector
          activeType={reportType}
          onSelectType={setReportType}
        />

        {/* Dynamic Configuration Controls */}
        <ReportConfigControls
          reportType={reportType}
          fleetConfig={fleetConfig}
          setFleetConfig={setFleetConfig}
          engineConfig={engineConfig}
          setEngineConfig={setEngineConfig}
          auditConfig={auditConfig}
          setAuditConfig={setAuditConfig}
          availableEngineIds={fleetOverview?.engine_ids}
          engineMinCycle={engineReport?.summary.first_cycle ?? 1}
          engineMaxCycle={engineReport?.summary.last_cycle}
          loading={loading}
          onRefresh={refresh}
        />

        {/* Export Actions Toolbar (CSV / JSON / Print PDF) */}
        <ReportExportToolbar
          reportType={reportType}
          fleetReport={fleetReport}
          engineReport={engineReport}
          engineConfig={engineConfig}
          modelAuditReport={modelAuditReport}
          loading={loading}
          hasError={error !== null}
        />

        {/* Error / Offline State */}
        {error && (
          <ErrorAlert
            title={
              error.status === 400
                ? 'Invalid Report Selection'
                : 'Failed to Load Report Data'
            }
            message={error.message}
            isOffline={error.isOffline}
            onRetry={refresh}
          />
        )}

        {/* Loading Indicator when active report payload is not yet ready */}
        {loading && !activeReportReady && !error && (
          <div className="py-16 flex justify-center">
            <LoadingSpinner
              label={
                reportType === 'fleet_maintenance'
                  ? 'Compiling fleet cycle inventory and predicted RUL schedule...'
                  : reportType === 'engine_diagnostic'
                  ? `Loading telemetry dossier for Engine #${engineConfig.engineId}...`
                  : 'Loading validation metrics and held-out test parity audit...'
              }
              size="lg"
            />
          </div>
        )}

        {/* Active Report KPI Summary & Document Preview */}
        {!error && activeReportReady && (
          <div className="space-y-6">
            <ReportSummaryCards
              reportType={reportType}
              fleetReport={fleetReport}
              engineReport={engineReport}
              modelAuditReport={modelAuditReport}
            />

            <ReportDocumentView
              reportType={reportType}
              fleetReport={fleetReport}
              fleetConfig={fleetConfig}
              engineReport={engineReport}
              engineConfig={engineConfig}
              modelAuditReport={modelAuditReport}
              auditConfig={auditConfig}
            />
          </div>
        )}

        {/* Fallback Empty State when neither loading, error, nor data */}
        {!loading && !error && !activeReportReady && (
          <EmptyState
            title="Report Preview Unavailable"
            description="Adjust report configuration parameters or click Refresh Data to assemble the selected report."
          />
        )}
      </div>
    </div>
  );
};
