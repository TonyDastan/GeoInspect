import { useState, useEffect } from 'react';
import { Zap, CheckCircle, AlertTriangle, Users, RefreshCw, Database, ShieldAlert } from 'lucide-react';
import { reportsApi } from '../../api/reports.api';
import type { ReportsSummary } from '../../api/reports.api';

export default function DashboardPage() {
  const [summary, setSummary] = useState<ReportsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      setError('');
      const data = await reportsApi.getSummary();
      setSummary(data);
    } catch (err) {
      setError('Failed to load dashboard summary.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  if (loading) {
    return (
      <div className="p-12 text-center text-slate-500">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4" />
        Loading GeoInspect summary...
      </div>
    );
  }

  if (error || !summary) {
    return (
      <div className="bg-rose-50 border-l-4 border-rose-500 p-4 rounded-xl text-rose-700 text-sm flex items-center justify-between">
        <span>{error || 'Failed to load data.'}</span>
        <button 
          onClick={loadDashboardData}
          className="flex items-center gap-1.5 px-3 py-1 bg-white border border-rose-200 rounded-lg text-xs font-semibold text-rose-700 hover:bg-rose-100 transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Try again
        </button>
      </div>
    );
  }

  const kpis = [
    { label: 'Registered Assets', value: summary.totalAssets.toLocaleString(), description: 'Total poles and transformers', icon: Zap, color: 'text-amber-600 bg-amber-50 border-amber-100 shadow-amber-500/5' },
    { label: 'Completed Inspections', value: summary.completedInspections.toLocaleString(), description: 'Field surveys submitted', icon: CheckCircle, color: 'text-emerald-600 bg-emerald-50 border-emerald-100 shadow-emerald-500/5' },
    { label: 'Pending AI Flags', value: summary.activeAiFlags.toLocaleString(), description: 'GPS or media validation issues', icon: AlertTriangle, color: 'text-rose-600 bg-rose-50 border-rose-100 shadow-rose-500/5' },
    { label: 'Active Field Officers', value: summary.activeOfficersCount.toLocaleString(), description: 'Officers active on site', icon: Users, color: 'text-blue-600 bg-blue-50 border-blue-100 shadow-blue-500/5' },
  ];

  // Calculate health breakdown percentages
  const healthTotal = summary.conditionBreakdown.good + summary.conditionBreakdown.fair + summary.conditionBreakdown.poor + summary.conditionBreakdown.critical || 1;
  const healthPercent = (val: number) => ((val / healthTotal) * 100).toFixed(0);

  // Calculate AI validation percentages
  const aiTotal = summary.aiValidationBreakdown.pending + summary.aiValidationBreakdown.validated + summary.aiValidationBreakdown.flagged + summary.aiValidationBreakdown.skipped || 1;
  const aiPercent = (val: number) => ((val / aiTotal) * 100).toFixed(0);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">REA GeoInspect Overview</h1>
          <p className="text-sm text-slate-500 mt-1">Real-time status of registration and inspection for rural energy infrastructure projects</p>
        </div>
        <button 
          onClick={loadDashboardData}
          className="self-start sm:self-center inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all shadow-sm"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh Data
        </button>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="group flex items-center gap-5 rounded-2xl border border-slate-100 p-6 bg-white shadow-sm transition hover:shadow-md hover:scale-[1.01] duration-200">
              <div className={`flex h-12 w-12 items-center justify-center rounded-xl border transition-colors group-hover:bg-opacity-80 ${kpi.color}`}>
                <Icon className="h-6 w-6 stroke-[2]" />
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">{kpi.label}</span>
                <h3 className="text-2xl font-bold text-slate-900 mt-0.5">{kpi.value}</h3>
                <span className="text-xs text-slate-500 block mt-0.5">{kpi.description}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Analytics and Active Officers split grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        
        {/* Left Card: Health & AI checks */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Asset Health Card */}
          <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm space-y-5">
            <div>
              <h3 className="font-bold text-slate-900 flex items-center gap-2">
                <Database className="w-5 h-5 text-blue-600" />
                Asset Condition Status
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">Condition percentage of inspected poles and transformers</p>
            </div>
            
            <div className="space-y-4 pt-1">
              {/* Good */}
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-slate-600">Good</span>
                  <span className="text-slate-900">{summary.conditionBreakdown.good} ({healthPercent(summary.conditionBreakdown.good)}%)</span>
                </div>
                <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                  <div className="bg-emerald-500 h-full rounded-full transition-all duration-500" style={{ width: `${healthPercent(summary.conditionBreakdown.good)}%` }} />
                </div>
              </div>
              
              {/* Fair */}
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-slate-600">Fair</span>
                  <span className="text-slate-900">{summary.conditionBreakdown.fair} ({healthPercent(summary.conditionBreakdown.fair)}%)</span>
                </div>
                <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                  <div className="bg-blue-500 h-full rounded-full transition-all duration-500" style={{ width: `${healthPercent(summary.conditionBreakdown.fair)}%` }} />
                </div>
              </div>

              {/* Poor */}
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-slate-600">Poor</span>
                  <span className="text-slate-900">{summary.conditionBreakdown.poor} ({healthPercent(summary.conditionBreakdown.poor)}%)</span>
                </div>
                <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                  <div className="bg-amber-500 h-full rounded-full transition-all duration-500" style={{ width: `${healthPercent(summary.conditionBreakdown.poor)}%` }} />
                </div>
              </div>

              {/* Critical */}
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-slate-600">Critical</span>
                  <span className="text-slate-900">{summary.conditionBreakdown.critical} ({healthPercent(summary.conditionBreakdown.critical)}%)</span>
                </div>
                <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                  <div className="bg-rose-500 h-full rounded-full transition-all duration-500" style={{ width: `${healthPercent(summary.conditionBreakdown.critical)}%` }} />
                </div>
              </div>
            </div>
          </div>

          {/* AI Validation Status Card */}
          <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm space-y-4">
            <div>
              <h3 className="font-bold text-slate-900 flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-blue-600" />
                AI Validation Status
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">Results of automated GPS and photo verification</p>
            </div>
            
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-1">
              <div className="bg-emerald-50/50 border border-emerald-100 rounded-xl p-4 text-center">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Validated</span>
                <span className="text-xl font-bold text-emerald-700 block mt-1">{summary.aiValidationBreakdown.validated}</span>
                <span className="text-xs text-slate-500 block mt-0.5">{aiPercent(summary.aiValidationBreakdown.validated)}% of reports</span>
              </div>
              <div className="bg-rose-50/50 border border-rose-100 rounded-xl p-4 text-center">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Flagged</span>
                <span className="text-xl font-bold text-rose-700 block mt-1">{summary.aiValidationBreakdown.flagged}</span>
                <span className="text-xs text-slate-500 block mt-0.5">{aiPercent(summary.aiValidationBreakdown.flagged)}% of reports</span>
              </div>
              <div className="bg-blue-50/50 border border-blue-100 rounded-xl p-4 text-center">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Pending</span>
                <span className="text-xl font-bold text-blue-700 block mt-1">{summary.aiValidationBreakdown.pending}</span>
                <span className="text-xs text-slate-500 block mt-0.5">{aiPercent(summary.aiValidationBreakdown.pending)}% of reports</span>
              </div>
              <div className="bg-slate-50 border border-slate-100 rounded-xl p-4 text-center">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Skipped</span>
                <span className="text-xl font-bold text-slate-700 block mt-1">{summary.aiValidationBreakdown.skipped}</span>
                <span className="text-xs text-slate-500 block mt-0.5">{aiPercent(summary.aiValidationBreakdown.skipped)}% of reports</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Card: Officer Activity Feed */}
        <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm flex flex-col space-y-4">
          <div>
            <h3 className="font-bold text-slate-900 flex items-center gap-2">
              <Users className="w-5 h-5 text-blue-600" />
              Field Officers
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">Productivity monitoring of active field officers</p>
          </div>
          
          <div className="flex-1 overflow-y-auto max-h-[400px] space-y-3 pr-1">
            {summary.officers && summary.officers.length > 0 ? (
              summary.officers.map((officer) => (
                <div key={officer.id} className="p-3 border border-slate-100 hover:border-slate-200 bg-slate-50/50 rounded-xl flex items-center justify-between gap-4 transition-all">
                  <div className="min-w-0">
                    <span className="font-bold text-xs text-slate-900 block truncate">{officer.fullName}</span>
                    <span className="text-[10px] text-slate-400 block truncate">{officer.email}</span>
                    <span className="text-[9px] text-slate-500 block mt-1">
                      Last Login:{' '}
                      {officer.lastLoginAt 
                        ? new Date(officer.lastLoginAt).toLocaleDateString('en-US') 
                        : 'Never'}
                    </span>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="inline-block px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 text-[10px] font-bold">
                      {officer.assetsCount} Assets
                    </span>
                    <span className="inline-block px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-bold block mt-1">
                      {officer.inspectionsCount} Reports
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="h-full flex items-center justify-center text-slate-400 text-sm">
                No officers found.
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
