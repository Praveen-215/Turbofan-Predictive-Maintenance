import React, { useState } from 'react';
import { Download, FileCode, Printer, AlertCircle, CheckCircle2 } from 'lucide-react';
import {
  EngineDiagnosticReportData,
  EngineReportConfiguration,
  FleetMaintenanceReportData,
  ModelParityReportData,
  ReportType,
} from '../../types/reports';
import {
  exportEngineReportCsv,
  exportEngineReportJson,
  exportFleetReportCsv,
  exportFleetReportJson,
  exportModelAuditReportCsv,
  exportModelAuditReportJson,
} from '../../lib/exportUtils';
import { Card } from '../common/Card';
import { Button } from '../common/Button';

export interface ReportExportToolbarProps {
  reportType: ReportType;
  fleetReport: FleetMaintenanceReportData | null;
  engineReport: EngineDiagnosticReportData | null;
  engineConfig: EngineReportConfiguration;
  modelAuditReport: ModelParityReportData | null;
  loading: boolean;
  hasError: boolean;
}

export const ReportExportToolbar: React.FC<ReportExportToolbarProps> = ({
  reportType,
  fleetReport,
  engineReport,
  engineConfig,
  modelAuditReport,
  loading,
  hasError,
}) => {
  const [feedback, setFeedback] = useState<string | null>(null);

  // Determine active dataset availability and explicit disabled reason
  let disabledReason: string | null = null;
  if (loading) {
    disabledReason = 'Report data is currently loading.';
  } else if (hasError) {
    disabledReason = 'Resolve the data loading error before exporting.';
  } else if (reportType === 'fleet_maintenance') {
    if (!fleetReport) {
      disabledReason = 'Fleet inventory data is not yet available.';
    } else if (fleetReport.rows.length === 0) {
      disabledReason = 'No fleet engines match the active filter configuration.';
    }
  } else if (reportType === 'engine_diagnostic') {
    if (!engineReport) {
      disabledReason = 'Engine telemetry dossier is unavailable for this selection.';
    } else if (engineReport.telemetry.length === 0) {
      disabledReason = 'Selected cycle range contains zero telemetry observations.';
    }
  } else if (reportType === 'model_audit') {
    if (!modelAuditReport) {
      disabledReason = 'Model validation and test-parity data is not yet available.';
    } else if (modelAuditReport.parityRecords.length === 0) {
      disabledReason = 'No test parity records are available to export.';
    }
  }

  const canExport = disabledReason === null;

  const showTempFeedback = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => {
      setFeedback((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  const handleExportCsv = () => {
    if (!canExport) return;
    let ok = false;
    if (reportType === 'fleet_maintenance' && fleetReport) {
      ok = exportFleetReportCsv(fleetReport);
    } else if (reportType === 'engine_diagnostic' && engineReport) {
      ok = exportEngineReportCsv(engineReport, engineConfig.selectedFeatures);
    } else if (reportType === 'model_audit' && modelAuditReport) {
      ok = exportModelAuditReportCsv(modelAuditReport);
    }
    if (ok) {
      showTempFeedback('CSV package downloaded');
    }
  };

  const handleExportJson = () => {
    if (!canExport) return;
    let ok = false;
    if (reportType === 'fleet_maintenance' && fleetReport) {
      ok = exportFleetReportJson(fleetReport);
    } else if (reportType === 'engine_diagnostic' && engineReport) {
      ok = exportEngineReportJson(engineReport);
    } else if (reportType === 'model_audit' && modelAuditReport) {
      ok = exportModelAuditReportJson(modelAuditReport);
    }
    if (ok) {
      showTempFeedback('JSON package downloaded');
    }
  };

  const handlePrintPdf = () => {
    if (!canExport || typeof window === 'undefined') return;
    window.print();
  };

  return (
    <Card className="py-3.5 px-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-white">Report Export Packages</span>
            {feedback && (
              <span className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {feedback}
              </span>
            )}
          </div>
          {disabledReason ? (
            <p className="flex items-center gap-1.5 text-[11px] text-amber-400">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>Export disabled: {disabledReason}</span>
            </p>
          ) : (
            <p className="text-[11px] text-slate-400">
              Exports match the active report scope, filter parameters, and ISO 8601 metadata envelope.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            disabled={!canExport}
            onClick={handleExportCsv}
            icon={<Download className="w-3.5 h-3.5 text-cyan-400" />}
            title={disabledReason || 'Download active report data as CSV'}
            className="font-mono text-xs"
          >
            Export CSV
          </Button>

          <Button
            size="sm"
            variant="secondary"
            disabled={!canExport}
            onClick={handleExportJson}
            icon={<FileCode className="w-3.5 h-3.5 text-cyan-400" />}
            title={disabledReason || 'Download active report payload as structured JSON'}
            className="font-mono text-xs"
          >
            Export JSON
          </Button>

          <Button
            size="sm"
            variant="primary"
            disabled={!canExport}
            onClick={handlePrintPdf}
            icon={<Printer className="w-3.5 h-3.5" />}
            title={disabledReason || 'Open browser print / Save as PDF dialog'}
            className="font-mono text-xs"
          >
            Print / Save PDF
          </Button>
        </div>
      </div>
    </Card>
  );
};
