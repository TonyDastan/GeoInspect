import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ClipboardCheck, 
  Search, 
  Filter, 
  Eye, 
  AlertTriangle, 
  CheckCircle2, 
  XCircle,
  HelpCircle
} from 'lucide-react';
import { inspectionsApi } from '../../api/inspections.api';
import type { InspectionRecord } from '../../api/inspections.api';
import { projectsApi } from '../../api/projects.api';
import type { Project } from '../../api/projects.api';

export default function InspectionsPage() {
  const navigate = useNavigate();

  const [inspections, setInspections] = useState<InspectionRecord[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  const loadData = async () => {
    try {
      setLoading(true);
      const projectList = await projectsApi.getProjects();
      setProjects(projectList);

      const inspectionList = await inspectionsApi.getInspections();
      setInspections(inspectionList);
    } catch (err: any) {
      setError('Failed to load inspection data.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Filter list
  const filteredInspections = inspections.filter((ins) => {
    const matchProject = selectedProjectId ? ins.projectId === selectedProjectId : true;
    const matchStatus = selectedStatus ? ins.status === selectedStatus : true;
    
    const searchString = searchTerm.toLowerCase();
    const matchSearch = searchTerm
      ? (ins.title?.toLowerCase().includes(searchString) ||
         ins.asset?.assetCode?.toLowerCase().includes(searchString) ||
         ins.officer?.fullName.toLowerCase().includes(searchString) ||
         ins.id.toLowerCase().includes(searchString))
      : true;

    return matchProject && matchStatus && matchSearch;
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'approved':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Approved
          </span>
        );
      case 'rejected':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            <XCircle className="w-3.5 h-3.5" />
            Rejected
          </span>
        );
      case 'flagged':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            <AlertTriangle className="w-3.5 h-3.5" />
            Flagged
          </span>
        );
      case 'under_review':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 animate-pulse">
            <HelpCircle className="w-3.5 h-3.5" />
            Under Review
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            <HelpCircle className="w-3.5 h-3.5" />
            Submitted
          </span>
        );
    }
  };

  const getAiStatusBadge = (status: string) => {
    switch (status) {
      case 'validated':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-emerald-100 text-emerald-800">
            Passed
          </span>
        );
      case 'flagged':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-rose-100 text-rose-800">
            Flagged
          </span>
        );
      case 'skipped':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-700">
            Skipped
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-amber-100 text-amber-800 animate-pulse">
            Pending...
          </span>
        );
    }
  };

  const getConditionBadge = (condition?: string) => {
    switch (condition) {
      case 'good':
        return <span className="text-emerald-600 font-semibold">Good</span>;
      case 'fair':
        return <span className="text-amber-600 font-semibold">Fair</span>;
      case 'poor':
        return <span className="text-orange-600 font-semibold">Poor</span>;
      case 'critical':
        return <span className="text-red-600 font-bold">Critical</span>;
      default:
        return <span className="text-slate-400 font-medium">-</span>;
    }
  };

  const getRecordTypeName = (type: string) => {
    switch (type) {
      case 'asset_inspection':
        return 'Asset Inspection';
      case 'progress_report':
        return 'Progress Report';
      case 'registration':
        return 'New Registration';
      case 're_inspection':
        return 'Re-Inspection';
      default:
        return type;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <ClipboardCheck className="w-7 h-7 text-blue-600" />
            Field Inspections & Surveys
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Manage, review, and verify asset survey reports submitted by field officers.
          </p>
        </div>
      </div>

      {error && (
        <div className="bg-rose-50 border-l-4 border-rose-500 p-4 rounded-xl text-rose-700 text-sm">
          {error}
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center gap-4">
          {/* Search bar */}
          <div className="flex-1 min-w-[280px] relative">
            <Search className="w-5 h-5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by pole code, officer name, or report ID..."
              className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm transition-all"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          {/* Project dropdown */}
          <div className="min-w-[200px] relative">
            <select
              className="w-full pl-3 pr-8 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm appearance-none bg-white"
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
            >
              <option value="">All Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <Filter className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Status filter */}
          <div className="min-w-[180px] relative">
            <select
              className="w-full pl-3 pr-8 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm appearance-none bg-white"
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
            >
              <option value="">All Statuses</option>
              <option value="submitted">Submitted</option>
              <option value="under_review">Under Review</option>
              <option value="approved">Approved</option>
              <option value="flagged">Flagged</option>
              <option value="rejected">Rejected</option>
            </select>
            <Filter className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Inspections Table */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-500">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4" />
            Loading inspection records...
          </div>
        ) : filteredInspections.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            No inspection reports matched your search criteria.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="bg-slate-50/75 border-b border-slate-100 text-slate-500 text-xs font-semibold uppercase tracking-wider">
                  <th className="px-6 py-4">Date & Time</th>
                  <th className="px-6 py-4">Project</th>
                  <th className="px-6 py-4">Report Type</th>
                  <th className="px-6 py-4">Asset</th>
                  <th className="px-6 py-4">Officer</th>
                  <th className="px-6 py-4">Condition</th>
                  <th className="px-6 py-4">AI Validation</th>
                  <th className="px-6 py-4">Verification Status</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm text-slate-700">
                {filteredInspections.map((ins) => (
                  <tr 
                    key={ins.id} 
                    className="hover:bg-slate-50/50 transition-colors cursor-pointer group"
                    onClick={() => navigate(`/inspections/${ins.id}`)}
                  >
                    <td className="px-6 py-4 whitespace-nowrap text-slate-500 text-xs">
                      {new Date(ins.inspectedAt).toLocaleString('en-US', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </td>
                    <td className="px-6 py-4 font-medium text-slate-900">
                      {ins.project?.name || 'Unknown'}
                    </td>
                    <td className="px-6 py-4 text-xs font-semibold text-slate-600">
                      {getRecordTypeName(ins.recordType)}
                    </td>
                    <td className="px-6 py-4">
                      {ins.asset ? (
                        <div>
                          <div className="font-semibold text-blue-600">{ins.asset.assetCode}</div>
                          <div className="text-[10px] text-slate-400 font-medium uppercase">{ins.asset.assetType?.name}</div>
                        </div>
                      ) : (
                        <span className="text-slate-400 text-xs">Not Selected</span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {ins.officer?.fullName || 'N/A'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-xs">
                      {getConditionBadge(ins.overallCondition)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {getAiStatusBadge(ins.aiValidationStatus)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {getStatusBadge(ins.status)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right">
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/inspections/${ins.id}`);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-600 hover:text-white bg-blue-50 hover:bg-blue-600 rounded-lg border border-blue-100 hover:border-transparent transition-all"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        View Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
