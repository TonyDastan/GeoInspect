import { useState, useEffect } from 'react';
import { Info, Layers, RefreshCw, X, FileText } from 'lucide-react';
import { assetsApi } from '../../api/assets.api';
import type { Asset } from '../../api/assets.api';
import { projectsApi } from '../../api/projects.api';
import type { Project } from '../../api/projects.api';
import GisMap from '../../components/map/GisMap';
import { useNavigate } from 'react-router-dom';

export default function GisMapPage() {
  const navigate = useNavigate();

  const [assets, setAssets] = useState<Asset[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [selectedAsset, setSelectedAsset] = useState<Asset | null>(null);
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Fetch projects list
  const loadProjects = async () => {
    try {
      const list = await projectsApi.getProjects();
      setProjects(list);
    } catch (err) {
      console.error('Failed to load projects:', err);
    }
  };

  // Fetch assets list based on selected project
  const loadAssets = async (projId?: string) => {
    try {
      setLoading(true);
      setError('');
      const list = await assetsApi.getAssets(projId);
      setAssets(list);
    } catch (err) {
      setError('Failed to load asset data.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProjects();
    loadAssets();
  }, []);

  const handleProjectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const id = e.target.value;
    setSelectedProjectId(id);
    setSelectedAsset(null); // Clear selected asset details on project change
    loadAssets(id || undefined);
  };

  // Find selected project details for boundary GeoJSON
  const activeProject = projects.find(p => p.id === selectedProjectId);
  const boundaryGeoJson = activeProject?.boundary || null;

  // Centroid computation for map centering
  const mapCenter: [number, number] = activeProject?.centroid?.coordinates
    ? [activeProject.centroid.coordinates[0], activeProject.centroid.coordinates[1]]
    : [35.75, -6.18]; // Dodoma fallback

  const getConditionColor = (cond?: string) => {
    switch (cond) {
      case 'good': return 'text-emerald-700 bg-emerald-50 border-emerald-200';
      case 'fair': return 'text-blue-700 bg-blue-50 border-blue-200';
      case 'poor': return 'text-amber-700 bg-amber-50 border-amber-200';
      case 'critical': return 'text-rose-700 bg-rose-50 border-rose-200 animate-pulse';
      default: return 'text-slate-600 bg-slate-50 border-slate-200';
    }
  };

  return (
    <div className="space-y-6">
      {/* Title & Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Layers className="w-7 h-7 text-blue-600" />
            GIS Mapping Portal
          </h1>
          <p className="text-sm text-slate-500 mt-1">Spatial analysis of poles, transformers, and electrical network paths.</p>
        </div>

        {/* Project Selector toolbar */}
        <div className="flex items-center gap-2">
          <select
            className="pl-3 pr-8 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs font-semibold bg-white appearance-none"
            value={selectedProjectId}
            onChange={handleProjectChange}
          >
            <option value="">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <button 
            onClick={() => loadAssets(selectedProjectId || undefined)}
            className="p-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-xl transition-all"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-rose-50 border-l-4 border-rose-500 p-4 rounded-xl text-rose-700 text-sm">
          {error}
        </div>
      )}

      {/* Main Map Split Screen Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-stretch">
        
        {/* Map Canvas - takes 3 columns */}
        <div className="lg:col-span-3 rounded-2xl overflow-hidden border border-slate-200 bg-slate-50 relative min-h-[550px] shadow-sm">
          {loading && (
            <div className="absolute inset-0 bg-white/70 z-10 flex items-center justify-center text-slate-500 text-xs font-bold gap-2">
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600" />
              Loading GIS map data...
            </div>
          )}
          <GisMap 
            center={mapCenter} 
            zoom={selectedProjectId ? 13 : 7}
            boundaryGeoJson={boundaryGeoJson}
            assets={assets}
            onMarkerClick={(asset) => setSelectedAsset(asset)}
            height="550px"
          />
        </div>

        {/* Detail Side Panel - takes 1 column */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between min-h-[500px]">
          {selectedAsset ? (
            <div className="space-y-5 flex-1 flex flex-col justify-between">
              {/* Header with Close */}
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Asset Code</span>
                    <span className="font-extrabold text-blue-600 text-sm">{selectedAsset.assetCode}</span>
                  </div>
                  <button 
                    onClick={() => setSelectedAsset(null)}
                    className="p-1 hover:bg-slate-100 text-slate-400 hover:text-slate-700 rounded-lg transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Body Details */}
                <div className="space-y-3.5 text-xs text-slate-700">
                  {selectedAsset.name && (
                    <div>
                      <span className="text-[10px] text-slate-400 font-semibold block uppercase">Name</span>
                      <span className="font-bold text-slate-900">{selectedAsset.name}</span>
                    </div>
                  )}

                  <div>
                    <span className="text-[10px] text-slate-400 font-semibold block uppercase">Asset Type</span>
                    <span className="font-bold text-slate-900 uppercase">{selectedAsset.assetType?.name || 'N/A'}</span>
                  </div>

                  <div>
                    <span className="text-[10px] text-slate-400 font-semibold block uppercase">Health Condition</span>
                    <span className={`inline-block px-2 py-0.5 rounded border text-[10px] font-bold uppercase mt-0.5 ${getConditionColor(selectedAsset.condition)}`}>
                      {selectedAsset.condition || 'good'}
                    </span>
                  </div>

                  <div>
                    <span className="text-[10px] text-slate-400 font-semibold block uppercase">Operational Status</span>
                    <span className="font-bold text-slate-950 capitalize">{selectedAsset.status}</span>
                  </div>

                  <div className="border-t border-slate-50 pt-2.5 space-y-1.5 text-[11px] text-slate-500">
                    <div className="flex justify-between">
                      <span>Latitude:</span>
                      <span className="font-semibold text-slate-800">{selectedAsset.location?.coordinates?.[1]?.toFixed(6)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Longitude:</span>
                      <span className="font-semibold text-slate-800">{selectedAsset.location?.coordinates?.[0]?.toFixed(6)}</span>
                    </div>
                    {selectedAsset.altitudeM && (
                      <div className="flex justify-between">
                        <span>Altitude:</span>
                        <span className="font-semibold text-slate-800">{selectedAsset.altitudeM} m</span>
                      </div>
                    )}
                  </div>
                  
                  {selectedAsset.address && (
                    <div className="border-t border-slate-50 pt-2.5">
                      <span className="text-[10px] text-slate-400 font-semibold block uppercase">Location Address</span>
                      <span className="text-[11px] text-slate-600 block mt-0.5">{selectedAsset.address}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* View detail page redirect button */}
              <div className="border-t border-slate-100 pt-4 mt-auto">
                <button
                  onClick={() => navigate(`/inspections?assetId=${selectedAsset.id}`)}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 bg-slate-950 hover:bg-slate-900 text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all shadow-md shadow-slate-900/10 cursor-pointer"
                >
                  <FileText className="w-4 h-4" />
                  Inspection History
                </button>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center text-slate-400 p-6 space-y-3.5 border border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
              <Info className="h-8 w-8 text-slate-300" />
              <div className="space-y-1">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block">Asset Details</span>
                <span className="text-[11px] text-slate-400 block">Select any marker pin on the map to view its properties and verification logs here.</span>
              </div>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
