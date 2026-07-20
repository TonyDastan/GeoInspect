import { useState, useEffect } from 'react';
import { FileText, Download, Printer, RefreshCw, Database, CheckSquare, ShieldAlert } from 'lucide-react';
import { reportsApi } from '../../api/reports.api';
import type { ReportsSummary } from '../../api/reports.api';
import { projectsApi } from '../../api/projects.api';
import type { Project } from '../../api/projects.api';

export default function ReportsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  
  const [summary, setSummary] = useState<ReportsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Date range filters
  const [startDate, setStartDate] = useState('2026-06-01');
  const [endDate, setEndDate] = useState('2026-06-30');

  const loadProjects = async () => {
    try {
      const list = await projectsApi.getProjects();
      setProjects(list);
    } catch (err) {
      console.error('Failed to load projects:', err);
    }
  };

  const loadReportData = async (projId?: string) => {
    try {
      setLoading(true);
      setError('');
      const data = await reportsApi.getSummary(projId);
      setSummary(data);
    } catch (err) {
      setError('Failed to load report data.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProjects();
    loadReportData();
  }, []);

  const handleFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadReportData(selectedProjectId || undefined);
  };

  const handleDownloadCsv = async () => {
    try {
      const blob = await reportsApi.downloadCsv(selectedProjectId || undefined);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `rea-geoinspect-assets-${selectedProjectId || 'all'}-${Date.now()}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      alert('Failed to download CSV report.');
      console.error(err);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const activeProjectName = selectedProjectId 
    ? projects.find(p => p.id === selectedProjectId)?.name 
    : 'All Projects';

  return (
    <div className="space-y-6">
      {/* Print styles injection */}
      <style>{`
        @media print {
          /* Hide everything except the print-area container */
          body * {
            visibility: hidden;
          }
          #print-area, #print-area * {
            visibility: visible;
          }
          #print-area {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            background: white;
            color: black;
            padding: 20px;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-4 no-print">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <FileText className="w-7 h-7 text-blue-600" />
            Reports & Analytics
          </h1>
          <p className="text-sm text-slate-500 mt-1">Generate project reports, download Excel/CSV data, or export to PDF format.</p>
        </div>
      </div>

      {/* Query Filter panel */}
      <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm no-print">
        <form onSubmit={handleFilterSubmit} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <div>
            <label className="text-xs font-semibold text-slate-500 block mb-1.5 uppercase">Select Project</label>
            <select
              className="w-full pl-3 pr-8 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm bg-white"
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
            >
              <option value="">All Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-500 block mb-1.5 uppercase">Start Date</label>
            <input
              type="date"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-500 block mb-1.5 uppercase">End Date</label>
            <input
              type="date"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all shadow-sm cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Generate
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="p-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-xl transition-all"
              title="Download CSV"
            >
              <Download className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="p-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-xl transition-all"
              title="Print PDF"
            >
              <Printer className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>

      {error && (
        <div className="bg-rose-50 border-l-4 border-rose-500 p-4 rounded-xl text-rose-700 text-sm no-print">
          {error}
        </div>
      )}

      {/* Printable Report Preview Section */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm" id="print-area">
        
        {loading ? (
          <div className="p-12 text-center text-slate-500">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4" />
            Generating your REA report...
          </div>
        ) : !summary ? (
          <div className="p-12 text-center text-slate-400">
            No report data found.
          </div>
        ) : (
          <div className="space-y-8">
            
            {/* REA Tanzanian Government Logo mockup / Document Header */}
            <div className="text-center space-y-2 border-b-2 border-double border-slate-300 pb-5">
              <h2 className="text-base font-extrabold text-slate-950 uppercase tracking-widest">RURAL ENERGY AGENCY (REA)</h2>
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">GEOSPATIAL FIELD INSPECTION SYSTEM (GEOINSPECT PRO)</h3>
              <p className="text-[10px] text-slate-500">Dodoma, United Republic of Tanzania</p>
              
              <div className="pt-2 text-xs font-mono text-slate-500 flex flex-wrap justify-between items-center px-4">
                <span>Project: <strong>{activeProjectName}</strong></span>
                <span>Period: <strong>{new Date(startDate).toLocaleDateString('en-US')} - {new Date(endDate).toLocaleDateString('en-US')}</strong></span>
                <span>Date: <strong>{new Date().toLocaleDateString('en-US')}</strong></span>
              </div>
            </div>

            {/* Print Header title */}
            <div className="text-center pt-2">
              <h1 className="text-lg font-black text-slate-950 uppercase tracking-wide">FIELD SURVEY & INSPECTION SUMMARY REPORT</h1>
            </div>

            {/* KPI statistics list inside report */}
            <div className="grid grid-cols-4 gap-4 border border-slate-200 rounded-xl p-4 bg-slate-50/50">
              <div className="text-center space-y-1">
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Assets</span>
                <span className="text-lg font-black text-slate-900 block">{summary.totalAssets}</span>
              </div>
              <div className="text-center space-y-1 border-l border-slate-200">
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Inspections</span>
                <span className="text-lg font-black text-slate-900 block">{summary.completedInspections}</span>
              </div>
              <div className="text-center space-y-1 border-l border-slate-200">
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">AI Flags</span>
                <span className="text-lg font-black text-slate-900 block">{summary.activeAiFlags}</span>
              </div>
              <div className="text-center space-y-1 border-l border-slate-200">
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Officers</span>
                <span className="text-lg font-black text-slate-900 block">{summary.activeOfficersCount}</span>
              </div>
            </div>

            {/* Splitted tables condition and AI */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-4">
              
              {/* Asset Condition distribution table */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-slate-950 flex items-center gap-1.5 uppercase tracking-wider border-b border-slate-200 pb-1.5">
                  <Database className="w-4 h-4 text-slate-700" />
                  Asset Condition Status
                </h4>
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2">Condition</th>
                      <th className="py-2 text-right">Count</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-800">
                    <tr>
                      <td className="py-2">Good</td>
                      <td className="py-2 text-right font-semibold">{summary.conditionBreakdown.good}</td>
                    </tr>
                    <tr>
                      <td className="py-2">Fair</td>
                      <td className="py-2 text-right font-semibold">{summary.conditionBreakdown.fair}</td>
                    </tr>
                    <tr>
                      <td className="py-2">Poor</td>
                      <td className="py-2 text-right font-semibold">{summary.conditionBreakdown.poor}</td>
                    </tr>
                    <tr>
                      <td className="py-2">Critical</td>
                      <td className="py-2 text-right font-semibold text-rose-600">{summary.conditionBreakdown.critical}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* AI Verification table */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-slate-950 flex items-center gap-1.5 uppercase tracking-wider border-b border-slate-200 pb-1.5">
                  <ShieldAlert className="w-4 h-4 text-slate-700" />
                  AI VALIDATION OVERVIEW
                </h4>
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2">AI Status</th>
                      <th className="py-2 text-right">Reports Count</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-800">
                    <tr>
                      <td className="py-2">Validated</td>
                      <td className="py-2 text-right font-semibold text-emerald-600">{summary.aiValidationBreakdown.validated}</td>
                    </tr>
                    <tr>
                      <td className="py-2">Flagged</td>
                      <td className="py-2 text-right font-semibold text-rose-600">{summary.aiValidationBreakdown.flagged}</td>
                    </tr>
                    <tr>
                      <td className="py-2">Pending</td>
                      <td className="py-2 text-right font-semibold text-blue-600">{summary.aiValidationBreakdown.pending}</td>
                    </tr>
                    <tr>
                      <td className="py-2">Skipped</td>
                      <td className="py-2 text-right font-semibold">{summary.aiValidationBreakdown.skipped}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Officer list details in report print */}
            <div className="space-y-3 pt-6">
              <h4 className="text-xs font-bold text-slate-950 flex items-center gap-1.5 uppercase tracking-wider border-b border-slate-200 pb-1.5">
                <CheckSquare className="w-4 h-4 text-slate-700" />
                OFFICER PERFORMANCE SUMMARY
              </h4>
              <table className="w-full text-left text-xs border border-slate-100 rounded-lg overflow-hidden">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold">
                    <th className="px-4 py-2">Officer Name</th>
                    <th className="px-4 py-2">Email</th>
                    <th className="px-4 py-2 text-center">Registered Assets</th>
                    <th className="px-4 py-2 text-center">Inspections Conducted</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-800">
                  {summary.officers && summary.officers.length > 0 ? (
                    summary.officers.map((officer) => (
                      <tr key={officer.id}>
                        <td className="px-4 py-2 font-medium">{officer.fullName}</td>
                        <td className="px-4 py-2 text-slate-500">{officer.email}</td>
                        <td className="px-4 py-2 text-center font-bold">{officer.assetsCount}</td>
                        <td className="px-4 py-2 text-center font-bold">{officer.inspectionsCount}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={4} className="px-4 py-6 text-center text-slate-400 italic">No officers found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Document Footer Signatures */}
            <div className="pt-16 grid grid-cols-2 gap-8 text-center text-xs text-slate-600">
              <div className="space-y-12">
                <span className="block border-t border-slate-300 pt-2 w-48 mx-auto font-medium">Field Supervisor</span>
              </div>
              <div className="space-y-12">
                <span className="block border-t border-slate-300 pt-2 w-48 mx-auto font-medium">Director Sign-Off</span>
              </div>
            </div>

          </div>
        )}
      </div>
    </div>
  );
}
