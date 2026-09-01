import { useState, useEffect } from 'react';
import { 
  Layers, 
  Plus, 
  Search, 
  RefreshCw, 
  MapPin, 
  Trash2, 
  Edit3, 
  CheckCircle, 
  AlertCircle, 
  FolderOpen,
  Filter,
  X,
  Eye,
  Sliders,
  Sparkles
} from 'lucide-react';
import { assetsApi } from '../../api/assets.api';
import type { Asset, AssetType } from '../../api/assets.api';
import { projectsApi } from '../../api/projects.api';
import type { Project } from '../../api/projects.api';
import { useNavigate, useSearchParams } from 'react-router-dom';

export default function AssetsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialProjectId = searchParams.get('projectId') || '';

  // Data states
  const [assets, setAssets] = useState<Asset[]>([]);
  const [assetTypes, setAssetTypes] = useState<AssetType[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Filters
  const [selectedProjectId, setSelectedProjectId] = useState<string>(initialProjectId);
  const [selectedTypeCode, setSelectedTypeCode] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCondition, setSelectedCondition] = useState<string>('ALL');

  // Modal State for Defining / Editing Asset
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingAssetId, setEditingAssetId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Form fields
  const [formAssetCode, setFormAssetCode] = useState('');
  const [formName, setFormName] = useState('');
  const [formAssetTypeId, setFormAssetTypeId] = useState('');
  const [formProjectId, setFormProjectId] = useState('');
  const [formLatitude, setFormLatitude] = useState('');
  const [formLongitude, setFormLongitude] = useState('');
  const [formAltitude, setFormAltitude] = useState('');
  const [formStatus, setFormStatus] = useState('active');
  const [formCondition, setFormCondition] = useState('good');
  const [formDescription, setFormDescription] = useState('');

  // Type-specific specs
  const [formPoleHeight, setFormPoleHeight] = useState('11');
  const [formPoleMaterial, setFormPoleMaterial] = useState('Concrete');
  const [formPoleGrounded, setFormPoleGrounded] = useState(true);
  
  const [formTransformerKva, setFormTransformerKva] = useState('50');
  const [formTransformerVoltage, setFormTransformerVoltage] = useState('33kV / 400V');
  const [formTransformerSerial, setFormTransformerSerial] = useState('');
  const [formManufacturer, setFormManufacturer] = useState('');

  // Selected asset detail drawer/modal
  const [viewingAsset, setViewingAsset] = useState<Asset | null>(null);

  // Load all initial data
  const loadData = async () => {
    try {
      setLoading(true);
      setError('');
      const [fetchedAssets, fetchedTypes, fetchedProjects] = await Promise.all([
        assetsApi.getAssets(selectedProjectId || undefined),
        assetsApi.getAssetTypes(),
        projectsApi.getProjects(),
      ]);
      setAssets(fetchedAssets);
      setAssetTypes(fetchedTypes);
      setProjects(fetchedProjects);

      if (fetchedTypes.length > 0 && !formAssetTypeId) {
        const poleType = fetchedTypes.find(t => t.code === 'POLE') || fetchedTypes[0];
        setFormAssetTypeId(poleType.id);
      }
    } catch (err: any) {
      console.error(err);
      setError('Failed to fetch infrastructure assets register.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedProjectId]);

  // Handle open creation modal
  const handleOpenCreateModal = () => {
    setIsEditing(false);
    setEditingAssetId(null);
    setFormError('');
    
    // Auto default code prefix based on selected type
    const currentType = assetTypes.find(t => t.id === formAssetTypeId);
    const prefix = currentType?.code === 'TRANSFORMER' ? 'TRF' : 'POL';
    const nextNum = Math.floor(100 + Math.random() * 900);
    setFormAssetCode(`${prefix}-${nextNum}`);
    
    setFormName('');
    setFormProjectId(selectedProjectId || (projects.length > 0 ? projects[0].id : ''));
    
    // Default coords based on selected project centroid or Dodoma
    const proj = projects.find(p => p.id === (selectedProjectId || (projects[0]?.id)));
    if (proj?.centroid?.coordinates) {
      setFormLongitude(proj.centroid.coordinates[0].toString());
      setFormLatitude(proj.centroid.coordinates[1].toString());
    } else {
      setFormLatitude('-6.1820');
      setFormLongitude('35.7516');
    }
    setFormAltitude('1120');
    setFormStatus('active');
    setFormCondition('good');
    setFormDescription('');
    setFormPoleHeight('11');
    setFormPoleMaterial('Concrete');
    setFormPoleGrounded(true);
    setFormTransformerKva('50');
    setFormTransformerVoltage('33kV / 400V');
    setFormTransformerSerial('');
    setFormManufacturer('');
    setIsModalOpen(true);
  };

  // Handle open edit modal
  const handleOpenEditModal = (asset: Asset) => {
    setIsEditing(true);
    setEditingAssetId(asset.id);
    setFormError('');
    setFormAssetCode(asset.assetCode);
    setFormName(asset.name || '');
    setFormAssetTypeId(asset.assetTypeId || asset.assetType?.id || '');
    setFormProjectId(asset.projectId || '');
    setFormLatitude(asset.location?.coordinates?.[1]?.toString() || '');
    setFormLongitude(asset.location?.coordinates?.[0]?.toString() || '');
    setFormAltitude(asset.altitudeM?.toString() || '');
    setFormStatus(asset.status || 'active');
    setFormCondition(asset.condition || 'good');
    setFormDescription(asset.description || '');

    const specs = asset.specifications || {};
    setFormPoleHeight(specs.pole_height?.toString() || '11');
    setFormPoleMaterial(specs.pole_material || 'Concrete');
    setFormPoleGrounded(specs.is_grounded !== undefined ? specs.is_grounded : true);
    setFormTransformerKva(specs.rating_kva?.toString() || '50');
    setFormTransformerVoltage(specs.voltage_rating || '33kV / 400V');
    setFormTransformerSerial(asset.serialNumber || specs.serial_number || '');
    setFormManufacturer(asset.manufacturer || specs.manufacturer || '');
    setIsModalOpen(true);
  };

  // Submit asset creation or update
  const handleSubmitAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!formAssetCode.trim()) {
      setFormError('Asset Code is required.');
      return;
    }
    if (!formLatitude || !formLongitude) {
      setFormError('GPS Latitude and Longitude are required.');
      return;
    }
    if (!formAssetTypeId) {
      setFormError('Please select an Asset Type.');
      return;
    }

    const lat = parseFloat(formLatitude);
    const lng = parseFloat(formLongitude);
    const alt = formAltitude ? parseFloat(formAltitude) : undefined;

    if (isNaN(lat) || isNaN(lng)) {
      setFormError('Invalid GPS coordinates format.');
      return;
    }

    const currentType = assetTypes.find(t => t.id === formAssetTypeId);
    const typeCode = currentType?.code || 'POLE';

    // Construct specifications object
    const specifications: Record<string, any> = {};
    if (typeCode === 'POLE') {
      specifications.pole_height = parseFloat(formPoleHeight) || 11;
      specifications.pole_material = formPoleMaterial;
      specifications.is_grounded = formPoleGrounded;
    } else if (typeCode === 'TRANSFORMER') {
      specifications.rating_kva = parseFloat(formTransformerKva) || 50;
      specifications.voltage_rating = formTransformerVoltage;
      specifications.serial_number = formTransformerSerial;
      specifications.manufacturer = formManufacturer;
    }

    const payload: any = {
      assetCode: formAssetCode.trim().toUpperCase(),
      name: formName.trim() || undefined,
      assetTypeId: formAssetTypeId,
      projectId: formProjectId || undefined,
      latitude: lat,
      longitude: lng,
      altitudeM: alt,
      status: formStatus,
      condition: formCondition,
      description: formDescription.trim() || undefined,
      manufacturer: formManufacturer.trim() || undefined,
      serialNumber: formTransformerSerial.trim() || undefined,
      specifications,
    };

    try {
      setSubmitting(true);
      if (isEditing && editingAssetId) {
        await assetsApi.updateAsset(editingAssetId, payload);
        setSuccessMessage(`Asset ${payload.assetCode} updated successfully.`);
      } else {
        await assetsApi.createAsset(payload);
        setSuccessMessage(`Asset ${payload.assetCode} defined and registered successfully.`);
      }

      setIsModalOpen(false);
      loadData();
      setTimeout(() => setSuccessMessage(''), 4000);
    } catch (err: any) {
      console.error(err);
      setFormError(err.response?.data?.message || 'Failed to save asset definition.');
    } finally {
      setSubmitting(false);
    }
  };

  // Delete Asset
  const handleDeleteAsset = async (asset: Asset) => {
    if (!confirm(`Are you sure you want to delete asset ${asset.assetCode} (${asset.name || 'Unnamed'})?`)) {
      return;
    }

    try {
      await assetsApi.deleteAsset(asset.id);
      setSuccessMessage(`Asset ${asset.assetCode} deleted successfully.`);
      loadData();
      if (viewingAsset?.id === asset.id) setViewingAsset(null);
      setTimeout(() => setSuccessMessage(''), 4000);
    } catch (err: any) {
      console.error(err);
      alert(err.response?.data?.message || 'Failed to delete asset.');
    }
  };

  // Filtered Assets list
  const filteredAssets = assets.filter((asset) => {
    // Project filter
    if (selectedProjectId && asset.projectId !== selectedProjectId) return false;

    // Type filter
    const typeCode = asset.assetType?.code?.toUpperCase() || 'UNKNOWN';
    if (selectedTypeCode !== 'ALL' && typeCode !== selectedTypeCode) return false;

    // Condition filter
    if (selectedCondition !== 'ALL' && (asset.condition || 'good').toLowerCase() !== selectedCondition.toLowerCase()) return false;

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const codeMatch = asset.assetCode.toLowerCase().includes(q);
      const nameMatch = (asset.name || '').toLowerCase().includes(q);
      const descMatch = (asset.description || '').toLowerCase().includes(q);
      const serialMatch = (asset.serialNumber || '').toLowerCase().includes(q);
      return codeMatch || nameMatch || descMatch || serialMatch;
    }

    return true;
  });

  // Calculate summary metrics
  const totalPoles = assets.filter(a => (a.assetType?.code || '').toUpperCase() === 'POLE').length;
  const totalTransformers = assets.filter(a => (a.assetType?.code || '').toUpperCase() === 'TRANSFORMER').length;
  const totalLines = assets.filter(a => (a.assetType?.code || '').toUpperCase() === 'POWER_LINE').length;
  const totalOther = assets.length - (totalPoles + totalTransformers + totalLines);

  const activeTypeName = assetTypes.find(t => t.id === formAssetTypeId)?.code || 'POLE';

  return (
    <div className="space-y-6">
      {/* Top Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2.5">
            <Layers className="w-7 h-7 text-amber-500" />
            Infrastructure Asset Register
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Define, register, and assign baseline specifications for electricity poles, transformers, and network nodes.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={loadData}
            className="p-2.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-600 rounded-xl transition-all shadow-sm"
            title="Refresh assets"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            onClick={handleOpenCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-sm rounded-xl shadow-md shadow-amber-500/20 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            Define New Asset (Pole / Transformer)
          </button>
        </div>
      </div>

      {/* Success Alert */}
      {successMessage && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold rounded-2xl flex items-center gap-2.5 animate-in fade-in">
          <CheckCircle className="w-5 h-5 text-emerald-600" />
          {successMessage}
        </div>
      )}

      {/* Error Alert */}
      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 text-sm font-semibold rounded-2xl flex items-center gap-2.5">
          <AlertCircle className="w-5 h-5 text-rose-600" />
          {error}
        </div>
      )}

      {/* Overview Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Registered</span>
            <span className="p-1.5 bg-slate-100 rounded-lg text-slate-600">
              <Layers className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">{assets.length}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Across all projects</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Electricity Poles</span>
            <span className="p-1.5 bg-blue-50 text-blue-600 rounded-lg font-bold text-xs">POL</span>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-blue-700">{totalPoles}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Concrete, steel & wood poles</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Transformers</span>
            <span className="p-1.5 bg-amber-50 text-amber-600 rounded-lg font-bold text-xs">TRF</span>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-amber-600">{totalTransformers}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Step-down & step-up units</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Lines & Other</span>
            <span className="p-1.5 bg-emerald-50 text-emerald-600 rounded-lg font-bold text-xs">LINE</span>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-emerald-600">{totalLines + totalOther}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Power lines & stations</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Search box */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by code (e.g. POL-001), name, serial number, or specs..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Project selector */}
          <div className="flex items-center gap-2">
            <FolderOpen className="w-4 h-4 text-slate-400" />
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="px-3 py-2.5 border border-slate-200 rounded-xl text-xs font-semibold bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
            >
              <option value="">All Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>

          {/* Condition selector */}
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-400" />
            <select
              value={selectedCondition}
              onChange={(e) => setSelectedCondition(e.target.value)}
              className="px-3 py-2.5 border border-slate-200 rounded-xl text-xs font-semibold bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
            >
              <option value="ALL">All Conditions</option>
              <option value="good">Good (Operational)</option>
              <option value="fair">Fair (Minor Wear)</option>
              <option value="poor">Poor (Maintenance)</option>
              <option value="critical">Critical (Hazard)</option>
            </select>
          </div>
        </div>

        {/* Type Filter Chips */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider mr-1">Type:</span>
          {['ALL', 'POLE', 'TRANSFORMER', 'POWER_LINE', 'CONSTRUCTION_SITE'].map((code) => {
            const isSelected = selectedTypeCode === code;
            const count = code === 'ALL' 
              ? assets.length 
              : assets.filter(a => (a.assetType?.code || '').toUpperCase() === code).length;
            
            return (
              <button
                key={code}
                onClick={() => setSelectedTypeCode(code)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {code === 'ALL' ? 'All Assets' : code} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Asset Table Listing */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <th className="py-3.5 px-4">Asset Code & Name</th>
                <th className="py-3.5 px-4">Type</th>
                <th className="py-3.5 px-4">Assigned Project</th>
                <th className="py-3.5 px-4">GPS Location</th>
                <th className="py-3.5 px-4">Specifications</th>
                <th className="py-3.5 px-4">Condition</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400 font-medium">
                    <div className="flex items-center justify-center gap-2">
                      <RefreshCw className="w-4 h-4 animate-spin text-amber-500" />
                      Loading asset register...
                    </div>
                  </td>
                </tr>
              ) : filteredAssets.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <div className="max-w-sm mx-auto space-y-2">
                      <Layers className="w-8 h-8 mx-auto text-slate-300" />
                      <p className="font-bold text-slate-700 text-sm">No assets found</p>
                      <p className="text-xs text-slate-400">
                        {searchQuery || selectedProjectId || selectedTypeCode !== 'ALL'
                          ? 'Try adjusting your search filters or selected project.'
                          : 'Click "Define New Asset" above to add your first pole or transformer.'}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredAssets.map((asset) => {
                  const typeCode = (asset.assetType?.code || '').toUpperCase();
                  const proj = projects.find(p => p.id === asset.projectId);
                  const specs = asset.specifications || {};

                  return (
                    <tr key={asset.id} className="hover:bg-slate-50/70 transition-colors">
                      {/* Code & Name */}
                      <td className="py-3 px-4">
                        <div className="font-extrabold text-slate-900">{asset.assetCode}</div>
                        <div className="text-[11px] text-slate-500 truncate max-w-[180px]">
                          {asset.name || 'Unnamed Asset'}
                        </div>
                      </td>

                      {/* Type Badge */}
                      <td className="py-3 px-4">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${
                          typeCode === 'POLE' 
                            ? 'bg-blue-50 text-blue-700 border-blue-200'
                            : typeCode === 'TRANSFORMER'
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}>
                          {asset.assetType?.name || typeCode}
                        </span>
                      </td>

                      {/* Assigned Project */}
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-800 truncate max-w-[160px]">
                          {proj ? proj.name : <span className="text-slate-400 italic">Unassigned</span>}
                        </div>
                        {proj && <div className="text-[10px] text-slate-400">{proj.region}</div>}
                      </td>

                      {/* GPS Location */}
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-600">
                        <div>
                          {asset.location?.coordinates?.[1]?.toFixed(5)}, {asset.location?.coordinates?.[0]?.toFixed(5)}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Alt: {asset.altitudeM ?? 0}m
                        </div>
                      </td>

                      {/* Specs Summary */}
                      <td className="py-3 px-4">
                        {typeCode === 'POLE' ? (
                          <div className="space-y-0.5 text-[11px]">
                            <div>Height: <span className="font-semibold text-slate-800">{specs.pole_height || 11}m</span></div>
                            <div>Material: <span className="font-semibold text-slate-800">{specs.pole_material || 'Concrete'}</span></div>
                          </div>
                        ) : typeCode === 'TRANSFORMER' ? (
                          <div className="space-y-0.5 text-[11px]">
                            <div>Rating: <span className="font-semibold text-slate-800">{specs.rating_kva || 50} kVA</span></div>
                            <div>Voltage: <span className="font-semibold text-slate-800">{specs.voltage_rating || '33kV'}</span></div>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">Standard</span>
                        )}
                      </td>

                      {/* Condition Badge */}
                      <td className="py-3 px-4">
                        <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                          asset.condition === 'good' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                          asset.condition === 'fair' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                          asset.condition === 'poor' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                          'bg-rose-50 text-rose-700 border-rose-200'
                        }`}>
                          {asset.condition || 'good'}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4">
                        <span className="capitalize text-[11px] font-semibold text-slate-700">
                          {asset.status.replace('_', ' ')}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => setViewingAsset(asset)}
                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="View Asset Details"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleOpenEditModal(asset)}
                            className="p-1.5 text-slate-500 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                            title="Edit Asset"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteAsset(asset)}
                            className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                            title="Delete Asset"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Asset Definition / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="relative w-full max-w-2xl bg-white border border-slate-100 rounded-3xl shadow-2xl p-6 md:p-8 animate-in fade-in zoom-in-95 duration-200 my-8">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-amber-500" />
                  {isEditing ? `Edit Asset: ${formAssetCode}` : 'Define New Infrastructure Asset'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Set baseline parameters and specifications. Field officers will automatically see these values pre-filled.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-2 hover:bg-slate-50 border border-slate-200 text-slate-500 hover:text-slate-800 rounded-xl transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="my-4 bg-rose-50 border border-rose-200 text-rose-700 text-xs p-3.5 rounded-xl font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmitAsset} className="space-y-4 pt-4">
              {/* Row 1: Asset Type & Project Assignment */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Asset Type*
                  </label>
                  <select
                    value={formAssetTypeId}
                    onChange={(e) => {
                      const newTypeId = e.target.value;
                      setFormAssetTypeId(newTypeId);
                      const t = assetTypes.find(type => type.id === newTypeId);
                      if (t?.code === 'TRANSFORMER' && formAssetCode.startsWith('POL-')) {
                        setFormAssetCode(formAssetCode.replace('POL-', 'TRF-'));
                      } else if (t?.code === 'POLE' && formAssetCode.startsWith('TRF-')) {
                        setFormAssetCode(formAssetCode.replace('TRF-', 'POL-'));
                      }
                    }}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    required
                  >
                    {assetTypes.map((type) => (
                      <option key={type.id} value={type.id}>
                        {type.name} ({type.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Assign to Project*
                  </label>
                  <select
                    value={formProjectId}
                    onChange={(e) => {
                      setFormProjectId(e.target.value);
                      const p = projects.find(proj => proj.id === e.target.value);
                      if (p?.centroid?.coordinates && !isEditing) {
                        setFormLongitude(p.centroid.coordinates[0].toString());
                        setFormLatitude(p.centroid.coordinates[1].toString());
                      }
                    }}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  >
                    <option value="">-- No Project (Global Standalone) --</option>
                    {projects.map((proj) => (
                      <option key={proj.id} value={proj.id}>
                        {proj.name} ({proj.region})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Row 2: Asset Code & Name */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Asset Tag Code*
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. POL-001 or TRF-102"
                    value={formAssetCode}
                    onChange={(e) => setFormAssetCode(e.target.value.toUpperCase())}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-sm font-mono font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Asset Name / Label (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 33kV Pole near Primary School"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              {/* Row 3: Target GPS Coordinates */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-rose-500" />
                    Target GPS Coordinates
                  </span>
                  <span className="text-[11px] text-slate-400">Pre-defines location for field officers</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">Latitude*</label>
                    <input
                      type="number"
                      step="any"
                      placeholder="-6.1820"
                      value={formLatitude}
                      onChange={(e) => setFormLatitude(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white p-2 text-xs font-mono font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">Longitude*</label>
                    <input
                      type="number"
                      step="any"
                      placeholder="35.7516"
                      value={formLongitude}
                      onChange={(e) => setFormLongitude(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white p-2 text-xs font-mono font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">Altitude (m)</label>
                    <input
                      type="number"
                      step="any"
                      placeholder="1120"
                      value={formAltitude}
                      onChange={(e) => setFormAltitude(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white p-2 text-xs font-mono font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                </div>
              </div>

              {/* Row 4: Status & Condition */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Operational Status*
                  </label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  >
                    <option value="active">Active (Operational)</option>
                    <option value="under_construction">Under Construction</option>
                    <option value="damaged">Damaged / Out of Service</option>
                    <option value="decommissioned">Decommissioned</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Baseline Condition*
                  </label>
                  <select
                    value={formCondition}
                    onChange={(e) => setFormCondition(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  >
                    <option value="good">Good (Normal Condition)</option>
                    <option value="fair">Fair (Minor Wear)</option>
                    <option value="poor">Poor (Requires Maintenance)</option>
                    <option value="critical">Critical (Immediate Hazard)</option>
                  </select>
                </div>
              </div>

              {/* Type Specific Specifications */}
              {activeTypeName === 'POLE' ? (
                <div className="p-4 bg-blue-50/50 border border-blue-200 rounded-2xl space-y-3">
                  <span className="text-xs font-bold text-blue-900 uppercase tracking-wider block">
                    Pole Specifications
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Height (Meters)</label>
                      <input
                        type="number"
                        placeholder="11"
                        value={formPoleHeight}
                        onChange={(e) => setFormPoleHeight(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white p-2 text-xs font-bold text-slate-800 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Material</label>
                      <select
                        value={formPoleMaterial}
                        onChange={(e) => setFormPoleMaterial(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white p-2 text-xs font-bold text-slate-800 focus:outline-none"
                      >
                        <option value="Concrete">Concrete</option>
                        <option value="Steel">Steel Lattice</option>
                        <option value="Wood">Treated Wood</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Grounding Wire</label>
                      <select
                        value={formPoleGrounded ? 'yes' : 'no'}
                        onChange={(e) => setFormPoleGrounded(e.target.value === 'yes')}
                        className="w-full rounded-xl border border-slate-200 bg-white p-2 text-xs font-bold text-slate-800 focus:outline-none"
                      >
                        <option value="yes">Yes (Grounded)</option>
                        <option value="no">No</option>
                      </select>
                    </div>
                  </div>
                </div>
              ) : activeTypeName === 'TRANSFORMER' ? (
                <div className="p-4 bg-amber-50/50 border border-amber-200 rounded-2xl space-y-3">
                  <span className="text-xs font-bold text-amber-900 uppercase tracking-wider block">
                    Transformer Specifications
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Rating (kVA)</label>
                      <input
                        type="number"
                        placeholder="50"
                        value={formTransformerKva}
                        onChange={(e) => setFormTransformerKva(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white p-2 text-xs font-bold text-slate-800 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Voltage Rating</label>
                      <input
                        type="text"
                        placeholder="33kV / 400V"
                        value={formTransformerVoltage}
                        onChange={(e) => setFormTransformerVoltage(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white p-2 text-xs font-bold text-slate-800 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Serial Number</label>
                      <input
                        type="text"
                        placeholder="TRF-SN-99823"
                        value={formTransformerSerial}
                        onChange={(e) => setFormTransformerSerial(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white p-2 text-xs font-bold text-slate-800 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Manufacturer</label>
                      <input
                        type="text"
                        placeholder="e.g. ABB / Siemens"
                        value={formManufacturer}
                        onChange={(e) => setFormManufacturer(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white p-2 text-xs font-bold text-slate-800 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              ) : null}

              {/* Description / Instructions */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Supervisor Notes / Description
                </label>
                <textarea
                  rows={2}
                  placeholder="Additional guidance or specific instructions for the field surveyor..."
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 p-2.5 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              {/* Submit Buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-xl text-xs font-bold transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-amber-500 hover:bg-amber-600 disabled:bg-slate-300 text-slate-950 rounded-xl text-xs font-bold shadow-md shadow-amber-500/20 transition-all cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Saving Asset...
                    </>
                  ) : (
                    <>
                      <CheckCircle className="w-4 h-4" />
                      {isEditing ? 'Save Changes' : 'Register Asset'}
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Asset Detail Viewer Drawer/Modal */}
      {viewingAsset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="relative w-full max-w-lg bg-white border border-slate-100 rounded-3xl shadow-2xl p-6 md:p-8 animate-in fade-in zoom-in-95 duration-200 space-y-5">
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div>
                <span className="text-[10px] font-bold text-amber-600 uppercase tracking-wider block">Asset Record</span>
                <h3 className="text-xl font-black text-slate-900">{viewingAsset.assetCode}</h3>
                <p className="text-xs text-slate-500">{viewingAsset.name || 'Unnamed Asset'}</p>
              </div>
              <button
                onClick={() => setViewingAsset(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-50 border border-slate-200 rounded-xl"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Asset Type</span>
                <span className="font-bold text-slate-800">{viewingAsset.assetType?.name || viewingAsset.assetType?.code}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Condition</span>
                <span className="font-bold text-slate-800 capitalize">{viewingAsset.condition || 'good'}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Latitude</span>
                <span className="font-mono font-bold text-slate-800">{viewingAsset.location?.coordinates?.[1]?.toFixed(6)}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Longitude</span>
                <span className="font-mono font-bold text-slate-800">{viewingAsset.location?.coordinates?.[0]?.toFixed(6)}</span>
              </div>
            </div>

            {viewingAsset.specifications && Object.keys(viewingAsset.specifications).length > 0 && (
              <div className="p-4 bg-amber-50/60 border border-amber-200 rounded-2xl space-y-2">
                <span className="text-xs font-bold text-amber-900 uppercase tracking-wider block">Specifications</span>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {Object.entries(viewingAsset.specifications).map(([k, v]) => (
                    <div key={k}>
                      <span className="text-[10px] text-amber-700 capitalize block">{k.replace('_', ' ')}:</span>
                      <span className="font-bold text-slate-900">{String(v)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {viewingAsset.description && (
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs">
                <span className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Supervisor Notes</span>
                <p className="text-slate-700">{viewingAsset.description}</p>
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <button
                onClick={() => {
                  setViewingAsset(null);
                  handleOpenEditModal(viewingAsset);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all"
              >
                <Edit3 className="w-4 h-4" />
                Edit Asset
              </button>

              <button
                onClick={() => navigate(`/map?projectId=${viewingAsset.projectId || ''}`)}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 rounded-xl text-xs font-bold transition-all"
              >
                <MapPin className="w-4 h-4" />
                View on GIS Map
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
