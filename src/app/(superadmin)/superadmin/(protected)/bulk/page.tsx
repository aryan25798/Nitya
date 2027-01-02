'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Download, Pause, Play, RefreshCw, RotateCcw, Upload, XCircle } from 'lucide-react';
import PaginationBar from '@/components/ui/PaginationBar';

interface JobRow {
  id: string;
  operation_type: string;
  target_entity: string;
  status: string;
  total_count: number;
  processed_count: number;
  succeeded_count: number;
  failed_count: number;
  skipped_count: number;
  last_checkpoint_offset: number;
  export_format: string | null;
  initiated_by_email: string | null;
  created_at: string;
}

const SAMPLE_CSV = `slug,title,category,deity,original_language,summary
surya-ashtakam,Surya Ashtakam,stotram,Surya,Sanskrit,Classical eight-verse hymn in praise of Lord Surya.
shiva-panchakshara,Shiva Panchakshara Stotram,stotram,Shiva,Sanskrit,Composed by Adi Shankaracharya honoring Na-Ma-Shi-Va-Ya.`;

export default function AdminBulkPage() {
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [jobsTotal, setJobsTotal] = useState(0);
  const [jobsTotalPages, setJobsTotalPages] = useState(1);
  const [jobsPage, setJobsPage] = useState(1);
  const [jobsPageSize, setJobsPageSize] = useState(20);
  const [statusFilter, setStatusFilter] = useState('all');
  const [csvContent, setCsvContent] = useState(SAMPLE_CSV);
  const [importFormat, setImportFormat] = useState<'csv' | 'json' | 'xlsx'>('csv');
  const [exportEntity, setExportEntity] = useState<'scriptures' | 'users' | 'festivals' | 'puja_guides' | 'playlists' | 'routines'>('scriptures');
  const [validation, setValidation] = useState<{
    totalRows: number;
    validRows: unknown[];
    invalidRows: Array<{ rowIndex: number; errors: string[] }>;
    duplicateRows: unknown[];
  } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const loadJobs = useCallback(async () => {
    const params = new URLSearchParams({
      page: String(jobsPage),
      pageSize: String(jobsPageSize),
    });
    if (statusFilter !== 'all') params.set('status', statusFilter);
    const res = await fetch(`/api/admin/bulk/jobs?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setJobs(data.items ?? []);
      setJobsTotal(data.total ?? 0);
      setJobsTotalPages(data.totalPages ?? 1);
    }
  }, [jobsPage, jobsPageSize, statusFilter]);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase();
    const reader = new FileReader();
    if (ext === 'xlsx') {
      setImportFormat('xlsx');
      reader.onload = () => {
        const bytes = new Uint8Array(reader.result as ArrayBuffer);
        let binary = '';
        for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]!);
        setCsvContent(btoa(binary));
        setMsg(`Loaded XLSX file: ${file.name} (${bytes.length} bytes). Click Dry-Run Validate.`);
      };
      reader.readAsArrayBuffer(file);
    } else {
      setImportFormat(ext === 'json' ? 'json' : 'csv');
      reader.onload = () => {
        setCsvContent(String(reader.result || ''));
        setMsg(`Loaded file: ${file.name}. Click Dry-Run Validate.`);
      };
      reader.readAsText(file);
    }
  };

  const validateImport = async () => {
    setMsg(null);
    const res = await fetch('/api/admin/bulk/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'validate', format: importFormat, content: csvContent, columnMapping: {} }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || 'Validation failed');
      return;
    }
    setValidation(data.validation);
    setMsg(`Dry-run complete: ${data.validation.validRows.length} valid, ${data.validation.invalidRows.length} invalid, ${data.validation.duplicateRows.length} duplicates.`);
  };

  const commitImport = async () => {
    const res = await fetch('/api/admin/bulk/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'commit', format: importFormat, content: csvContent, columnMapping: {}, chunkSize: 50 }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || 'Import commit failed');
      return;
    }
    setMsg(`Import job ${data.job.status}: ${data.job.succeeded_count} imported, ${data.job.failed_count} failed.`);
    setValidation(null);
    loadJobs();
  };

  const createExport = async (format: 'csv' | 'json' | 'xlsx') => {
    const res = await fetch('/api/admin/bulk/jobs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        operationType: 'bulk_export',
        targetEntity: exportEntity,
        selectionSpec: { mode: 'filter', filters: {} },
        exportFormat: format,
        runImmediately: true,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setMsg(`${exportEntity} export ready (${format.toUpperCase()}). Click Download on the job row below.`);
      loadJobs();
    } else {
      setMsg(data.error || 'Export failed');
    }
  };

  const jobAction = async (id: string, action: 'pause' | 'resume' | 'cancel' | 'retry_failures' | 'approve') => {
    const res = await fetch(`/api/admin/bulk/jobs/${id}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    });
    const data = await res.json();
    setMsg(res.ok ? `Job ${action} completed → ${data.job?.status}` : data.error || 'Action failed');
    loadJobs();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-white">Bulk CRUD Engine &amp; Import/Export</h1>
          <p className="text-xs text-slate-400">
            CSV / JSON / XLSX support, dry-run validation, checkpointing, dual-approval, and independent failure retries.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Export entity"
            value={exportEntity}
            onChange={(e) => setExportEntity(e.target.value as typeof exportEntity)}
            className="px-2.5 py-2 rounded-lg border border-slate-700 bg-slate-900 text-xs text-slate-200"
          >
            <option value="scriptures">Scriptures</option>
            <option value="users">Users (Safe Projection)</option>
            <option value="festivals">Festivals</option>
            <option value="puja_guides">Puja Guides</option>
            <option value="playlists">Playlists</option>
            <option value="routines">Routines</option>
          </select>
          <button type="button" onClick={() => createExport('csv')} className="px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-xs inline-flex items-center gap-1.5">
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button type="button" onClick={() => createExport('json')} className="px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-xs inline-flex items-center gap-1.5">
            <Download className="w-3.5 h-3.5" /> JSON
          </button>
          <button type="button" onClick={() => createExport('xlsx')} className="px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 text-xs inline-flex items-center gap-1.5">
            <Download className="w-3.5 h-3.5" /> XLSX
          </button>
        </div>
      </div>

      {msg && <div role="status" className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">{msg}</div>}

      {/* Import Wizard */}
      <section className="rounded-xl border border-slate-800 bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-white flex items-center gap-2">
            <Upload className="w-4 h-4 text-amber-400" /> Scripture Bulk Import Wizard
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <label className="cursor-pointer px-3 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 border border-slate-700">
              Upload .csv / .json / .xlsx
              <input type="file" accept=".csv,.json,.xlsx" onChange={handleFileUpload} className="hidden" />
            </label>
            <select
              aria-label="Import format"
              value={importFormat}
              onChange={(e) => setImportFormat(e.target.value as 'csv' | 'json' | 'xlsx')}
              className="px-2.5 py-1 rounded bg-slate-950 border border-slate-700 text-xs"
            >
              <option value="csv">CSV</option>
              <option value="json">JSON</option>
              <option value="xlsx">XLSX (Base64)</option>
            </select>
          </div>
        </div>
        <textarea
          rows={5}
          value={csvContent}
          onChange={(e) => setCsvContent(e.target.value)}
          className="w-full p-3 rounded-lg bg-slate-950 border border-slate-800 font-mono text-xs text-slate-200"
        />
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={validateImport} className="px-4 py-2 rounded-lg border border-amber-500/50 text-amber-300 text-xs font-medium">
            Step 1: Dry-Run Validate
          </button>
          <button
            type="button"
            onClick={commitImport}
            disabled={!validation || validation.validRows.length === 0}
            className="px-4 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-semibold disabled:opacity-40"
          >
            Step 2: Commit Import Job
          </button>
        </div>
        {validation && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded bg-slate-950 border border-slate-800">Total Rows: <strong>{validation.totalRows}</strong></div>
            <div className="p-3 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">Valid: <strong>{validation.validRows.length}</strong></div>
            <div className="p-3 rounded bg-red-500/10 border border-red-500/30 text-red-300">Invalid: <strong>{validation.invalidRows.length}</strong></div>
            <div className="p-3 rounded bg-amber-500/10 border border-amber-500/30 text-amber-300">Duplicates: <strong>{validation.duplicateRows.length}</strong></div>
          </div>
        )}
      </section>

      {/* Bulk Job Dashboard */}
      <section className="rounded-xl border border-slate-800 bg-slate-900 overflow-hidden">
        <div className="p-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-white">Job History &amp; Recovery Dashboard ({jobsTotal})</h2>
          <div className="flex items-center gap-3">
            <select
              aria-label="Filter job status"
              value={statusFilter}
              onChange={(e) => {
                setJobsPage(1);
                setStatusFilter(e.target.value);
              }}
              className="px-2 py-1 bg-[#110f0d] border border-[#3a3027] text-xs text-[#e0d3c2]"
            >
              <option value="all">All Statuses</option>
              <option value="completed">Completed</option>
              <option value="partially_completed">Partially Completed</option>
              <option value="awaiting_approval">Awaiting Approval</option>
              <option value="paused">Paused</option>
              <option value="failed">Failed</option>
            </select>
            <button type="button" onClick={loadJobs} className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1">
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
          </div>
        </div>
        {/* Mobile Job Record Views */}
        <div className="md:hidden divide-y divide-slate-800/70">
          {jobs.map((j) => {
            const pct = j.total_count > 0 ? Math.round((j.processed_count / j.total_count) * 100) : 0;
            return (
              <div key={j.id} className="p-4 space-y-3 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono text-amber-300 truncate">{j.operation_type}</div>
                    <div className="text-[11px] text-slate-400">{j.target_entity} • {new Date(j.created_at).toLocaleString()}</div>
                  </div>
                  <span className={`px-2 py-0.5 rounded text-[10px] uppercase shrink-0 ${
                    j.status === 'completed' ? 'bg-emerald-500/15 text-emerald-300' :
                    j.status === 'failed' ? 'bg-red-500/15 text-red-300' :
                    'bg-amber-500/15 text-amber-300'
                  }`}>
                    {j.status}
                  </span>
                </div>
                <div>
                  <div className="text-[11px] text-slate-300 mb-1">
                    {pct}% ({j.succeeded_count} / {j.failed_count} / {j.skipped_count} of {j.total_count})
                  </div>
                  <div className="h-1.5 w-full rounded bg-slate-800 overflow-hidden">
                    <div className="h-full bg-amber-400" style={{ width: `${pct}%` }} />
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {j.status === 'awaiting_approval' && (
                    <button type="button" onClick={() => jobAction(j.id, 'approve')} className="px-3 min-h-[38px] rounded bg-amber-500 text-slate-950 font-semibold inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                    </button>
                  )}
                  {j.status === 'running' && (
                    <button type="button" onClick={() => jobAction(j.id, 'pause')} className="px-3 min-h-[38px] rounded border border-slate-700 inline-flex items-center gap-1">
                      <Pause className="w-3.5 h-3.5" /> Pause
                    </button>
                  )}
                  {j.status === 'paused' && (
                    <button type="button" onClick={() => jobAction(j.id, 'resume')} className="px-3 min-h-[38px] rounded border border-slate-700 inline-flex items-center gap-1">
                      <Play className="w-3.5 h-3.5" /> Resume
                    </button>
                  )}
                  {j.failed_count > 0 && (
                    <>
                      <button type="button" onClick={() => jobAction(j.id, 'retry_failures')} className="px-3 min-h-[38px] rounded border border-amber-500/40 text-amber-300 inline-flex items-center gap-1">
                        <RotateCcw className="w-3.5 h-3.5" /> Retry
                      </button>
                      <a href={`/api/admin/bulk/jobs/${j.id}/failures?download=true&format=csv`} className="px-3 min-h-[38px] rounded border border-red-500/40 text-red-300 inline-flex items-center gap-1">
                        <Download className="w-3.5 h-3.5" /> Failures CSV
                      </a>
                    </>
                  )}
                  {(j.status === 'pending' || j.status === 'paused' || j.status === 'awaiting_approval') && (
                    <button type="button" onClick={() => jobAction(j.id, 'cancel')} className="px-3 min-h-[38px] rounded border border-red-500/40 text-red-300 inline-flex items-center gap-1">
                      <XCircle className="w-3.5 h-3.5" /> Cancel
                    </button>
                  )}
                  {j.operation_type === 'bulk_export' && j.status === 'completed' && (
                    <a href={`/api/admin/bulk/jobs/${j.id}/export`} className="px-3 min-h-[38px] rounded bg-emerald-600 text-white inline-flex items-center gap-1">
                      <Download className="w-3.5 h-3.5" /> Download
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-950/60 text-slate-400 border-b border-slate-800">
              <tr>
                <th className="p-3">Operation</th>
                <th className="p-3">Entity</th>
                <th className="p-3">Status</th>
                <th className="p-3">Progress (OK / Fail / Skip)</th>
                <th className="p-3">Created</th>
                <th className="p-3">Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {jobs.map((j) => {
                const pct = j.total_count > 0 ? Math.round((j.processed_count / j.total_count) * 100) : 0;
                return (
                  <tr key={j.id}>
                    <td className="p-3 font-mono text-amber-300">{j.operation_type}</td>
                    <td className="p-3 text-slate-300">{j.target_entity}</td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] uppercase ${
                        j.status === 'completed' ? 'bg-emerald-500/15 text-emerald-300' :
                        j.status === 'failed' ? 'bg-red-500/15 text-red-300' :
                        'bg-amber-500/15 text-amber-300'
                      }`}>
                        {j.status}
                      </span>
                    </td>
                    <td className="p-3 min-w-[180px]">
                      <div className="text-[11px] text-slate-300 mb-1">
                        {pct}% ({j.succeeded_count} / {j.failed_count} / {j.skipped_count} of {j.total_count})
                      </div>
                      <div className="h-1.5 w-full rounded bg-slate-800 overflow-hidden">
                        <div className="h-full bg-amber-400" style={{ width: `${pct}%` }} />
                      </div>
                    </td>
                    <td className="p-3 text-slate-500 whitespace-nowrap">{new Date(j.created_at).toLocaleString()}</td>
                    <td className="p-3 flex flex-wrap gap-1.5">
                      {j.status === 'awaiting_approval' && (
                        <button type="button" onClick={() => jobAction(j.id, 'approve')} className="px-2 py-0.5 rounded bg-amber-500 text-slate-950 font-semibold inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> Approve
                        </button>
                      )}
                      {j.status === 'running' && (
                        <button type="button" onClick={() => jobAction(j.id, 'pause')} className="p-1 rounded border border-slate-700" title="Pause"><Pause className="w-3 h-3" /></button>
                      )}
                      {j.status === 'paused' && (
                        <button type="button" onClick={() => jobAction(j.id, 'resume')} className="p-1 rounded border border-slate-700" title="Resume"><Play className="w-3 h-3" /></button>
                      )}
                      {j.failed_count > 0 && (
                        <>
                          <button type="button" onClick={() => jobAction(j.id, 'retry_failures')} className="px-2 py-0.5 rounded border border-amber-500/40 text-amber-300 inline-flex items-center gap-1">
                            <RotateCcw className="w-3 h-3" /> Retry
                          </button>
                          <a href={`/api/admin/bulk/jobs/${j.id}/failures?download=true&format=csv`} className="px-2 py-0.5 rounded border border-red-500/40 text-red-300 inline-flex items-center gap-1">
                            <Download className="w-3 h-3" /> Failures CSV
                          </a>
                        </>
                      )}
                      {(j.status === 'pending' || j.status === 'paused' || j.status === 'awaiting_approval') && (
                        <button type="button" onClick={() => jobAction(j.id, 'cancel')} className="p-1 rounded border border-red-500/40 text-red-300" title="Cancel"><XCircle className="w-3 h-3" /></button>
                      )}
                      {j.operation_type === 'bulk_export' && j.status === 'completed' && (
                        <a href={`/api/admin/bulk/jobs/${j.id}/export`} className="px-2 py-0.5 rounded bg-emerald-600 text-white inline-flex items-center gap-1">
                          <Download className="w-3 h-3" /> Download
                        </a>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="px-4 pb-4">
          <PaginationBar
            variant="admin"
            page={jobsPage}
            pageSize={jobsPageSize}
            total={jobsTotal}
            totalPages={jobsTotalPages}
            onPageChange={setJobsPage}
            onPageSizeChange={(sz) => {
              setJobsPageSize(sz);
              setJobsPage(1);
            }}
          />
        </div>
      </section>
    </div>
  );
}
