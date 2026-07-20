import { useState, useEffect } from 'react';
import { 
  Folder, 
  Plus, 
  Search, 
  Users, 
  MapPin, 
  Calendar, 
  Trash2, 
  X, 
  ChevronRight,
  Map as MapIcon
} from 'lucide-react';
import { projectsApi } from '../../api/projects.api';
import type { Project, ProjectOfficer } from '../../api/projects.api';
import { assetsApi } from '../../api/assets.api';
import type { Asset } from '../../api/assets.api';
import { usersApi } from '../../api/users.api';
import type { User } from '../../api/users.api';
import GisMap from '../../components/map/GisMap';

export default function ProjectsPage() {
  // Page states
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [projectAssets, setProjectAssets] = useState<Asset[]>([]);
  const [projectOfficers, setProjectOfficers] = useState<ProjectOfficer[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newProject, setNewProject] = useState({
    projectCode: '',
    name: '',
    description: '',
    region: '',
    district: '',
    ward: '',
    status: 'planning',
    startDate: '',
    endDate: '',
    targetPoles: 100,
    targetTransformers: 10,
    targetKmLines: 15.5,
    centroidLng: 35.75, // Dodoma default
    centroidLat: -6.18,
    boundaryGeoJsonString: '',
  });

  // Assign Officer form state
  const [selectedOfficerId, setSelectedOfficerId] = useState('');
  const [officerRole, setOfficerRole] = useState('field_officer');

  // Load projects & users
  const loadData = async () => {
    try {
      setLoading(true);
      const projList = await projectsApi.getProjects();
      setProjects(projList);
      
      const userList = await usersApi.getUsers();
      setUsers(userList);

      if (projList.length > 0 && !selectedProject) {
        setSelectedProject(projList[0]);
      }
    } catch (err: any) {
      setError('Failed to load projects metadata');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Load detail items when selected project changes
  useEffect(() => {
    if (!selectedProject) return;

    const loadProjectDetails = async () => {
      try {
        const assets = await assetsApi.getAssets(selectedProject.id);
        setProjectAssets(assets);

        const officers = await projectsApi.getOfficers(selectedProject.id);
        setProjectOfficers(officers);
      } catch (err) {
        console.error('Error loading project details', err);
      }
    };

    loadProjectDetails();
  }, [selectedProject]);

  // Handle create project
  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setError('');
      // Parse boundary
      let boundary: any = null;
      if (newProject.boundaryGeoJsonString.trim()) {
        try {
          boundary = JSON.parse(newProject.boundaryGeoJsonString);
        } catch {
          setError('Invalid GeoJSON boundary format. Please correct it or leave it blank.');
          return;
        }
      } else {
        // Generate a small square boundary around centroid if none provided
        const lng = Number(newProject.centroidLng);
        const lat = Number(newProject.centroidLat);
        const offset = 0.05; // ~5.5km
        boundary = {
          type: 'Polygon',
          coordinates: [[
            [lng - offset, lat - offset],
            [lng + offset, lat - offset],
            [lng + offset, lat + offset],
            [lng - offset, lat + offset],
            [lng - offset, lat - offset],
          ]],
        };
      }

      const centroid = {
        type: 'Point',
        coordinates: [Number(newProject.centroidLng), Number(newProject.centroidLat)],
      };

      await projectsApi.createProject({
        projectCode: newProject.projectCode,
        name: newProject.name,
        description: newProject.description,
        region: newProject.region,
        district: newProject.district,
        ward: newProject.ward,
        status: newProject.status,
        startDate: newProject.startDate || undefined,
        endDate: newProject.endDate || undefined,
        targetPoles: Number(newProject.targetPoles) || undefined,
        targetTransformers: Number(newProject.targetTransformers) || undefined,
        targetKmLines: Number(newProject.targetKmLines) || undefined,
        boundary,
        centroid,
      });

      // Reset
      setIsModalOpen(false);
      setNewProject({
        projectCode: '',
        name: '',
        description: '',
        region: '',
        district: '',
        ward: '',
        status: 'planning',
        startDate: '',
        endDate: '',
        targetPoles: 100,
        targetTransformers: 10,
        targetKmLines: 15.5,
        centroidLng: 35.75,
        centroidLat: -6.18,
        boundaryGeoJsonString: '',
      });
      loadData();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to create project');
    }
  };

  // Assign Officer
  const handleAssignOfficer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject || !selectedOfficerId) return;

    try {
      await projectsApi.assignOfficer(selectedProject.id, {
        officerId: selectedOfficerId,
        role: officerRole,
        isActive: true,
      });
      // Refresh assignments
      const officers = await projectsApi.getOfficers(selectedProject.id);
      setProjectOfficers(officers);
      setSelectedOfficerId('');
    } catch (err) {
      console.error(err);
      alert('Failed to assign officer');
    }
  };

  // Remove Officer
  const handleRemoveOfficer = async (officerId: string) => {
    if (!selectedProject) return;
    if (!confirm('Are you sure you want to remove this officer assignment?')) return;

    try {
      await projectsApi.removeOfficer(selectedProject.id, officerId);
      setProjectOfficers(projectOfficers.filter((o) => o.officerId !== officerId));
    } catch (err) {
      console.error(err);
      alert('Failed to remove officer');
    }
  };

  // Helper to generate bbox string
  const handleGenerateBBox = () => {
    const lng = Number(newProject.centroidLng);
    const lat = Number(newProject.centroidLat);
    const offset = 0.05; // ~5.5km
    const bbox = {
      type: 'Polygon',
      coordinates: [[
        [lng - offset, lat - offset],
        [lng + offset, lat - offset],
        [lng + offset, lat + offset],
        [lng - offset, lat + offset],
        [lng - offset, lat - offset],
      ]],
    };
    setNewProject({
      ...newProject,
      boundaryGeoJsonString: JSON.stringify(bbox, null, 2),
    });
  };

  // Filter projects
  const filteredProjects = projects.filter((p) =>
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.projectCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.region.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Asset counts by type
  const polesCount = projectAssets.filter((a) => a.assetType?.code === 'POLE').length;
  const transformersCount = projectAssets.filter((a) => a.assetType?.code === 'TRANSFORMER').length;
  const linesCount = projectAssets.filter((a) => a.assetType?.code === 'POWER_LINE').length;

  const getStatusBadge = (status: string) => {
    const classes: Record<string, string> = {
      planning: 'bg-slate-100 text-slate-700 border-slate-200',
      active: 'bg-green-50 text-green-700 border-green-200',
      paused: 'bg-amber-50 text-amber-700 border-amber-200',
      completed: 'bg-blue-50 text-blue-700 border-blue-200',
    };
    return (
      <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider ${classes[status] || 'bg-slate-100 text-slate-700'}`}>
        {status}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Top action row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-800">Projects Administration</h1>
          <p className="text-sm text-slate-500 mt-1">Configure project scopes, boundaries, and field officer assignments</p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-4 py-2.5 text-sm font-semibold transition shadow-md"
        >
          <Plus className="h-4.5 w-4.5 stroke-[2.5]" />
          <span>New Project</span>
        </button>
      </div>

      {/* Main Split-Pane Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Side: Projects Listing */}
        <div className="lg:col-span-4 flex flex-col gap-4">
          {/* Search bar */}
          <div className="relative rounded-xl border border-slate-200 bg-white p-1.5 shadow-sm">
            <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search projects..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-transparent pl-10 pr-4 py-2 text-sm text-slate-800 placeholder-slate-400 focus:outline-none"
            />
          </div>

          {/* List Card */}
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden flex-1 max-h-[650px] overflow-y-auto">
            {loading ? (
              <div className="flex h-60 items-center justify-center">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-900 border-t-transparent" />
              </div>
            ) : filteredProjects.length === 0 ? (
              <div className="flex h-60 flex-col items-center justify-center text-slate-400 gap-2">
                <Folder className="h-10 w-10 stroke-[1.5]" />
                <span className="text-sm">No projects found</span>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredProjects.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => setSelectedProject(p)}
                    className={`flex w-full items-center justify-between p-5 text-left transition ${
                      selectedProject?.id === p.id ? 'bg-slate-50' : 'hover:bg-slate-50/50'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-slate-800">{p.name}</h3>
                        {getStatusBadge(p.status)}
                      </div>
                      <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                        Code: {p.projectCode} · {p.region}
                      </p>
                    </div>
                    <ChevronRight className="h-5 w-5 text-slate-400" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Side: Selected Project Details */}
        <div className="lg:col-span-8 space-y-6">
          {selectedProject ? (
            <div className="space-y-6">
              {/* Header Details Card */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between border-b border-slate-100 pb-5">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-3">
                      <h2 className="text-xl font-bold text-slate-800">{selectedProject.name}</h2>
                      {getStatusBadge(selectedProject.status)}
                    </div>
                    <p className="text-sm text-slate-500">{selectedProject.description || 'No description provided.'}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-500 font-medium">
                    <div className="flex items-center gap-1.5">
                      <MapPin className="h-4.5 w-4.5 text-slate-400" />
                      <span>{selectedProject.region}, {selectedProject.district || 'N/A'}</span>
                    </div>
                    {selectedProject.startDate && (
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-4.5 w-4.5 text-slate-400" />
                        <span>Started: {new Date(selectedProject.startDate).toLocaleDateString()}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Progress Indicators & Targets */}
                <div className="grid grid-cols-1 gap-6 md:grid-cols-3 mt-6">
                  {/* Poles Target */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-semibold text-slate-500">Electricity Poles</span>
                      <span className="font-bold text-slate-700">
                        {polesCount} / {selectedProject.targetPoles || 0}
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full bg-amber-500 rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.min(100, (polesCount / (selectedProject.targetPoles || 1)) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>

                  {/* Transformers Target */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-semibold text-slate-500">Transformers</span>
                      <span className="font-bold text-slate-700">
                        {transformersCount} / {selectedProject.targetTransformers || 0}
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full bg-red-500 rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.min(100, (transformersCount / (selectedProject.targetTransformers || 1)) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>

                  {/* Lines Target */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-semibold text-slate-500">Line Segments Registered</span>
                      <span className="font-bold text-slate-700">
                        {linesCount} / {selectedProject.targetKmLines || 0}
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full bg-blue-500 rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.min(100, (linesCount / (selectedProject.targetKmLines || 1)) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Map View */}
              {selectedProject.centroid && (
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex items-center gap-2 mb-3.5 px-2">
                    <MapIcon className="h-5 w-5 text-slate-600" />
                    <span className="font-bold text-slate-800">Project Boundary & Asset Map</span>
                  </div>
                  <GisMap
                    center={[
                      selectedProject.centroid.coordinates[0],
                      selectedProject.centroid.coordinates[1],
                    ]}
                    zoom={13}
                    boundaryGeoJson={selectedProject.boundary}
                    assets={projectAssets}
                    height="320px"
                  />
                </div>
              )}

              {/* Assignment Controls */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Officers Assignment Card */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-4">
                      <h3 className="font-bold text-slate-800 flex items-center gap-2">
                        <Users className="h-5 w-5 text-slate-500" />
                        <span>Assigned Officers ({projectOfficers.length})</span>
                      </h3>
                    </div>

                    <div className="space-y-3 max-h-[200px] overflow-y-auto pr-1">
                      {projectOfficers.length === 0 ? (
                        <p className="text-sm text-slate-400 italic py-4">No officers assigned yet.</p>
                      ) : (
                        projectOfficers.map((assignment) => (
                          <div
                            key={assignment.officerId}
                            className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/50 p-3"
                          >
                            <div>
                              <p className="text-sm font-bold text-slate-800">
                                {assignment.officer?.fullName || 'Field Officer'}
                              </p>
                              <p className="text-xs text-slate-500">
                                {assignment.officer?.employeeNumber || 'REA-0000'}
                              </p>
                            </div>
                            <button
                              onClick={() => handleRemoveOfficer(assignment.officerId)}
                              className="text-slate-400 hover:text-red-500 p-1.5 transition rounded-lg hover:bg-red-50"
                            >
                              <Trash2 className="h-4.5 w-4.5" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>

                {/* Add Assignment Card */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h3 className="font-bold text-slate-800 mb-4 border-b border-slate-100 pb-4">
                    Assign Officer to Project
                  </h3>
                  <form onSubmit={handleAssignOfficer} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                        Field Officer
                      </label>
                      <select
                        required
                        value={selectedOfficerId}
                        onChange={(e) => setSelectedOfficerId(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-800 focus:border-slate-800 focus:outline-none"
                      >
                        <option value="">Select an officer...</option>
                        {users
                          .filter(
                            (u) =>
                              u.isActive &&
                              u.roles.includes('field_officer') &&
                              !projectOfficers.some((po) => po.officerId === u.id)
                          )
                          .map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.fullName} ({u.employeeNumber})
                            </option>
                          ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                        Assignment Role
                      </label>
                      <select
                        value={officerRole}
                        onChange={(e) => setOfficerRole(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-800 focus:border-slate-800 focus:outline-none"
                      >
                        <option value="field_officer">Field Officer</option>
                        <option value="lead_officer">Lead Officer</option>
                        <option value="supervisor">Project Supervisor</option>
                      </select>
                    </div>

                    <button
                      type="submit"
                      disabled={!selectedOfficerId}
                      className="w-full text-center rounded-xl bg-slate-900 disabled:bg-slate-200 text-white font-semibold py-2.5 text-sm transition hover:bg-slate-800 shadow-sm"
                    >
                      Assign Selected Officer
                    </button>
                  </form>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-slate-400 shadow-sm min-h-[400px] flex flex-col items-center justify-center">
              <Folder className="h-12 w-12 text-slate-300 stroke-[1.5] mb-2" />
              <span>Select a project from the left panel to manage details.</span>
            </div>
          )}
        </div>
      </div>

      {/* New Project Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-2xl flex flex-col overflow-hidden max-h-[90vh]">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 p-5">
              <h3 className="text-lg font-bold text-slate-800">Register New REA Project</h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 transition rounded-lg hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleCreateProject} className="flex-1 overflow-y-auto p-6 space-y-6">
              {error && (
                <div className="rounded-xl bg-red-50 border border-red-100 p-4 text-xs font-semibold text-red-600">
                  {error}
                </div>
              )}

              {/* Code & Name */}
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                    Project Code (Unique)
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="REA-DODOMA-01"
                    value={newProject.projectCode}
                    onChange={(e) => setNewProject({ ...newProject, projectCode: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-800 focus:border-slate-800 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                    Project Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Dodoma Rural Grid Extension"
                    value={newProject.name}
                    onChange={(e) => setNewProject({ ...newProject, name: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-800 focus:border-slate-800 focus:outline-none"
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                  Project Description
                </label>
                <textarea
                  placeholder="Details about project electrification goals..."
                  rows={2}
                  value={newProject.description}
                  onChange={(e) => setNewProject({ ...newProject, description: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-800 focus:border-slate-800 focus:outline-none resize-none"
                />
              </div>

              {/* Geo Boundaries Centroid */}
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                    Region
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Dodoma"
                    value={newProject.region}
                    onChange={(e) => setNewProject({ ...newProject, region: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-800 focus:border-slate-800 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                    District
                  </label>
                  <input
                    type="text"
                    placeholder="Chamwino"
                    value={newProject.district}
                    onChange={(e) => setNewProject({ ...newProject, district: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-800 focus:border-slate-800 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                    Ward
                  </label>
                  <input
                    type="text"
                    placeholder="Msanga"
                    value={newProject.ward}
                    onChange={(e) => setNewProject({ ...newProject, ward: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-800 focus:border-slate-800 focus:outline-none"
                  />
                </div>
              </div>

              {/* Centroid coordinates & Date ranges */}
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                    Center Longitude
                  </label>
                  <input
                    type="number"
                    step="0.000001"
                    required
                    value={newProject.centroidLng}
                    onChange={(e) => setNewProject({ ...newProject, centroidLng: parseFloat(e.target.value) || 0 })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-800 focus:border-slate-800 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                    Center Latitude
                  </label>
                  <input
                    type="number"
                    step="0.000001"
                    required
                    value={newProject.centroidLat}
                    onChange={(e) => setNewProject({ ...newProject, centroidLat: parseFloat(e.target.value) || 0 })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-800 focus:border-slate-800 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={newProject.startDate}
                    onChange={(e) => setNewProject({ ...newProject, startDate: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-800 focus:border-slate-800 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                    End Date
                  </label>
                  <input
                    type="date"
                    value={newProject.endDate}
                    onChange={(e) => setNewProject({ ...newProject, endDate: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-800 focus:border-slate-800 focus:outline-none"
                  />
                </div>
              </div>

              {/* Target scopes */}
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                    Target Poles
                  </label>
                  <input
                    type="number"
                    required
                    value={newProject.targetPoles}
                    onChange={(e) => setNewProject({ ...newProject, targetPoles: parseInt(e.target.value, 10) || 0 })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-800 focus:border-slate-800 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                    Target Transformers
                  </label>
                  <input
                    type="number"
                    required
                    value={newProject.targetTransformers}
                    onChange={(e) => setNewProject({ ...newProject, targetTransformers: parseInt(e.target.value, 10) || 0 })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-800 focus:border-slate-800 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                    Target Lines (KM)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    required
                    value={newProject.targetKmLines}
                    onChange={(e) => setNewProject({ ...newProject, targetKmLines: parseFloat(e.target.value) || 0 })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-800 focus:border-slate-800 focus:outline-none"
                  />
                </div>
              </div>

              {/* Boundary GeoJSON */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    Boundary GeoJSON Polygon (Optional)
                  </label>
                  <button
                    type="button"
                    onClick={handleGenerateBBox}
                    className="text-xs text-blue-600 font-bold hover:underline"
                  >
                    Generate Box around Centroid
                  </button>
                </div>
                <textarea
                  placeholder='Pasted GeoJSON Polygon: e.g. {"type": "Polygon", "coordinates": [[[35.7, -6.2], ...]]}'
                  rows={4}
                  value={newProject.boundaryGeoJsonString}
                  onChange={(e) => setNewProject({ ...newProject, boundaryGeoJsonString: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 font-mono text-xs text-slate-800 focus:border-slate-800 focus:outline-none"
                />
              </div>

              {/* Submit Buttons */}
              <div className="flex items-center justify-end gap-3.5 border-t border-slate-100 pt-5">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 font-semibold px-4.5 py-2.5 text-sm transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold px-4.5 py-2.5 text-sm transition shadow-sm"
                >
                  Create Project
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
