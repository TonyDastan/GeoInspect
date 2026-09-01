import { useState, useEffect } from 'react';
import { 
  Clock, 
  Plus, 
  Search, 
  User as UserIcon, 
  Calendar, 
  Zap, 
  MapPin, 
  Trash2, 
  X,
  Filter,
  CheckCircle,
  PlayCircle,
  XCircle,
} from 'lucide-react';
import { tasksApi } from '../../api/tasks.api';
import type { Task, CreateTaskPayload } from '../../api/tasks.api';
import { projectsApi } from '../../api/projects.api';
import type { Project, ProjectOfficer } from '../../api/projects.api';
import { assetsApi } from '../../api/assets.api';
import type { Asset } from '../../api/assets.api';
import { usersApi } from '../../api/users.api';
import type { User } from '../../api/users.api';

export default function TasksPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [projectFilter, setProjectFilter] = useState<string>('all');

  // New Task Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [modalProjectAssets, setModalProjectAssets] = useState<Asset[]>([]);
  const [modalProjectOfficers, setModalProjectOfficers] = useState<ProjectOfficer[]>([]);
  const [loadingAssets, setLoadingAssets] = useState(false);

  const [newTask, setNewTask] = useState<CreateTaskPayload>({
    projectId: '',
    assignedToUserId: '',
    title: '',
    description: '',
    taskType: 'inspection',
    assetId: '',
    priority: 'normal',
    dueDate: '',
    notes: '',
  });

  const loadData = async () => {
    try {
      setLoading(true);
      setError('');
      const [fetchedTasks, fetchedProjects, fetchedUsers] = await Promise.all([
        tasksApi.getTasks(),
        projectsApi.getProjects(),
        usersApi.getUsers(),
      ]);
      setTasks(fetchedTasks);
      setProjects(fetchedProjects);
      setUsers(fetchedUsers);
    } catch (err: any) {
      console.error('Failed to load tasks data:', err);
      setError(err.response?.data?.message || 'Failed to load task operations data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // When project changes in New Task modal, load its assets & assigned officers
  const handleModalProjectChange = async (projectId: string) => {
    setNewTask((prev) => ({ ...prev, projectId, assetId: '', assignedToUserId: '' }));
    if (!projectId) {
      setModalProjectAssets([]);
      setModalProjectOfficers([]);
      return;
    }

    try {
      setLoadingAssets(true);
      const [assets, officers] = await Promise.all([
        assetsApi.getAssets(projectId),
        projectsApi.getOfficers(projectId),
      ]);
      setModalProjectAssets(assets);
      setModalProjectOfficers(officers);

      // Auto-select first officer if available
      if (officers.length > 0) {
        setNewTask((prev) => ({ ...prev, assignedToUserId: officers[0].officerId }));
      }
    } catch (err) {
      console.error('Failed to load project assets/officers:', err);
    } finally {
      setLoadingAssets(false);
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTask.projectId || !newTask.assignedToUserId || !newTask.title.trim()) {
      alert('Please fill in the project, assigned officer, and task title.');
      return;
    }

    try {
      setCreating(true);
      await tasksApi.createTask({
        ...newTask,
        assetId: newTask.assetId || undefined,
        dueDate: newTask.dueDate || undefined,
      });
      setIsModalOpen(false);
      setNewTask({
        projectId: '',
        assignedToUserId: '',
        title: '',
        description: '',
        taskType: 'inspection',
        assetId: '',
        priority: 'normal',
        dueDate: '',
        notes: '',
      });
      await loadData();
    } catch (err: any) {
      console.error('Failed to create task:', err);
      alert(err.response?.data?.message || 'Failed to create task');
    } finally {
      setCreating(false);
    }
  };

  const handleStatusUpdate = async (taskId: string, status: 'pending' | 'in_progress' | 'completed' | 'cancelled') => {
    try {
      await tasksApi.updateStatus(taskId, { status });
      await loadData();
    } catch (err: any) {
      console.error('Failed to update status:', err);
      alert(err.response?.data?.message || 'Failed to update task status');
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    if (!confirm('Are you sure you want to delete this task?')) return;
    try {
      await tasksApi.deleteTask(taskId);
      await loadData();
    } catch (err: any) {
      console.error('Failed to delete task:', err);
      alert(err.response?.data?.message || 'Failed to delete task');
    }
  };

  // Filtered tasks
  const filteredTasks = tasks.filter((task) => {
    const matchesSearch =
      task.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      task.project?.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      task.assignedToUser?.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      task.asset?.assetCode.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus = statusFilter === 'all' || task.status === statusFilter;
    const matchesPriority = priorityFilter === 'all' || task.priority === priorityFilter;
    const matchesProject = projectFilter === 'all' || task.projectId === projectFilter;

    return matchesSearch && matchesStatus && matchesPriority && matchesProject;
  });

  const counts = {
    total: tasks.length,
    pending: tasks.filter((t) => t.status === 'pending').length,
    in_progress: tasks.filter((t) => t.status === 'in_progress').length,
    completed: tasks.filter((t) => t.status === 'completed').length,
    urgent: tasks.filter((t) => t.priority === 'urgent' && t.status !== 'completed').length,
  };

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case 'urgent':
        return <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-red-100 text-red-700">Urgent</span>;
      case 'high':
        return <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-orange-100 text-orange-700">High</span>;
      case 'normal':
        return <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-700">Normal</span>;
      case 'low':
        return <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-600">Low</span>;
      default:
        return <span className="inline-flex items-center px-2 py-0.5 rounded text-xs bg-slate-100 text-slate-700">{priority}</span>;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200"><Clock size={12} /> Pending</span>;
      case 'in_progress':
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200"><PlayCircle size={12} /> In Progress</span>;
      case 'completed':
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200"><CheckCircle size={12} /> Completed</span>;
      case 'cancelled':
        return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-600"><XCircle size={12} /> Cancelled</span>;
      default:
        return <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs bg-slate-100 text-slate-700">{status}</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Field Operations & Tasks</h1>
          <p className="text-sm text-slate-500 mt-1">
            Dispatch, assign targeted assets (poles & transformers), and monitor field officer inspection duties
          </p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 text-slate-900 font-bold hover:bg-amber-400 transition-all shadow-sm shadow-amber-500/20 active:scale-95"
        >
          <Plus size={18} />
          <span>New Task Assignment</span>
        </button>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Total Tasks</span>
          <p className="text-2xl font-bold text-slate-800 mt-1">{counts.total}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
          <span className="text-xs font-semibold uppercase tracking-wider text-amber-500">Pending</span>
          <p className="text-2xl font-bold text-slate-800 mt-1">{counts.pending}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
          <span className="text-xs font-semibold uppercase tracking-wider text-blue-500">In Progress</span>
          <p className="text-2xl font-bold text-slate-800 mt-1">{counts.in_progress}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
          <span className="text-xs font-semibold uppercase tracking-wider text-emerald-500">Completed</span>
          <p className="text-2xl font-bold text-slate-800 mt-1">{counts.completed}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
          <span className="text-xs font-semibold uppercase tracking-wider text-red-500">Urgent Attention</span>
          <p className="text-2xl font-bold text-red-600 mt-1">{counts.urgent}</p>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input
            type="text"
            placeholder="Search by task title, project, asset code or officer..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-600">
            <Filter size={14} className="text-slate-400" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-transparent border-none outline-none text-slate-700 font-medium cursor-pointer"
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-600">
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="bg-transparent border-none outline-none text-slate-700 font-medium cursor-pointer"
            >
              <option value="all">All Priorities</option>
              <option value="urgent">Urgent</option>
              <option value="high">High</option>
              <option value="normal">Normal</option>
              <option value="low">Low</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-600">
            <select
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
              className="bg-transparent border-none outline-none text-slate-700 font-medium cursor-pointer max-w-[160px] truncate"
            >
              <option value="all">All Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Task List Content */}
      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-slate-400">
          <div className="animate-spin w-8 h-8 border-2 border-amber-500 border-t-transparent rounded-full mx-auto mb-3" />
          Loading tasks and assigned assets...
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-red-600">
          {error}
        </div>
      ) : filteredTasks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Zap className="mx-auto text-slate-300 mb-3" size={40} />
          <h3 className="text-base font-bold text-slate-700">No tasks found</h3>
          <p className="text-sm text-slate-400 mt-1">
            {searchQuery || statusFilter !== 'all' ? 'Try adjusting your search or filters' : 'Create your first field task assignment to get started.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredTasks.map((task) => (
            <div
              key={task.id}
              className="bg-white rounded-2xl border border-slate-200/90 shadow-sm hover:shadow-md transition-all p-5 flex flex-col justify-between"
            >
              <div className="space-y-3">
                {/* Header: Project name + Priority */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider truncate">
                    {task.project?.name || 'Project'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {getPriorityBadge(task.priority)}
                    {getStatusBadge(task.status)}
                  </div>
                </div>

                {/* Title & Type */}
                <div>
                  <h3 className="font-bold text-slate-900 text-base leading-snug">{task.title}</h3>
                  {task.description && (
                    <p className="text-xs text-slate-500 mt-1 line-clamp-2">{task.description}</p>
                  )}
                </div>

                {/* Target Asset Highlight */}
                {task.asset ? (
                  <div className="bg-amber-50/70 border border-amber-200/80 rounded-xl p-2.5 flex items-center justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-700 flex items-center justify-center font-bold text-xs shrink-0">
                        <MapPin className="w-3.5 h-3.5" />
                      </span>
                      <div className="truncate">
                        <div className="text-xs font-bold text-slate-800 truncate">
                          {task.asset.name || task.asset.assetCode}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          Tag: <span className="font-mono">{task.asset.assetCode}</span> • {task.asset.village || task.asset.region || 'Site'}
                        </div>
                      </div>
                    </div>
                    <span className="text-[11px] font-semibold uppercase px-1.5 py-0.5 bg-white rounded text-slate-600 border border-amber-200 shrink-0">
                      {task.asset.condition || 'Active'}
                    </span>
                  </div>
                ) : (
                  <div className="bg-slate-50 border border-slate-100 rounded-xl p-2 text-xs text-slate-500 flex items-center gap-1.5">
                    <MapPin size={13} className="text-slate-400" />
                    <span>General Project Area Inspection</span>
                  </div>
                )}

                {/* Assignee & Due Date */}
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-xs text-slate-600">
                  <div className="flex items-center gap-1.5 truncate">
                    <UserIcon size={14} className="text-slate-400 shrink-0" />
                    <span className="truncate font-medium">{task.assignedToUser?.fullName || 'Unassigned'}</span>
                  </div>
                  <div className="flex items-center gap-1.5 justify-end">
                    <Calendar size={14} className="text-slate-400 shrink-0" />
                    <span>{task.dueDate ? new Date(task.dueDate).toLocaleDateString() : 'No Deadline'}</span>
                  </div>
                </div>
              </div>

              {/* Action Controls */}
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  {task.status === 'pending' && (
                    <button
                      onClick={() => handleStatusUpdate(task.id, 'in_progress')}
                      className="px-2.5 py-1 text-xs font-semibold bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-lg transition-all"
                    >
                      Start Task
                    </button>
                  )}
                  {task.status === 'in_progress' && (
                    <button
                      onClick={() => handleStatusUpdate(task.id, 'completed')}
                      className="px-2.5 py-1 text-xs font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-lg transition-all"
                    >
                      Mark Done
                    </button>
                  )}
                  {task.status !== 'completed' && task.status !== 'cancelled' && (
                    <button
                      onClick={() => handleStatusUpdate(task.id, 'cancelled')}
                      className="px-2 py-1 text-xs text-slate-500 hover:text-red-600 rounded-lg transition-all"
                    >
                      Cancel
                    </button>
                  )}
                </div>

                <button
                  onClick={() => handleDeleteTask(task.id)}
                  className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                  title="Delete Task"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* New Task Assignment Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-slate-100 my-8">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-lg font-bold text-slate-900">New Task Assignment</h2>
                <p className="text-xs text-slate-500">Dispatch an inspection task with target asset to a field officer</p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-all"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateTask} className="space-y-4 mt-4">
              {/* Project Selection */}
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  1. Target Project <span className="text-red-500">*</span>
                </label>
                <select
                  required
                  value={newTask.projectId}
                  onChange={(e) => handleModalProjectChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none"
                >
                  <option value="">Select Project...</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.projectCode}) - {p.region}
                    </option>
                  ))}
                </select>
              </div>

              {/* Assigned Officer */}
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  2. Assigned Field Officer <span className="text-red-500">*</span>
                </label>
                <select
                  required
                  value={newTask.assignedToUserId}
                  onChange={(e) => setNewTask({ ...newTask, assignedToUserId: e.target.value })}
                  disabled={!newTask.projectId}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none disabled:bg-slate-100 disabled:text-slate-400"
                >
                  <option value="">Select Field Officer...</option>
                  {modalProjectOfficers.length > 0
                    ? modalProjectOfficers.map((po) => (
                        <option key={po.officerId} value={po.officerId}>
                          {po.officer?.fullName || po.officerId} ({po.role || 'Officer'})
                        </option>
                      ))
                    : users.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.fullName} ({u.email})
                        </option>
                      ))}
                </select>
              </div>

              {/* Target Asset Selection (Poles / Transformers) */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold uppercase text-slate-600">
                    3. Target Asset (Optional)
                  </label>
                  {loadingAssets && <span className="text-[11px] text-amber-600 font-semibold animate-pulse">Loading assets...</span>}
                </div>
                <select
                  value={newTask.assetId || ''}
                  onChange={(e) => setNewTask({ ...newTask, assetId: e.target.value })}
                  disabled={!newTask.projectId || loadingAssets}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none disabled:bg-slate-100 disabled:text-slate-400"
                >
                  <option value="">-- General Project Inspection (No Specific Asset) --</option>
                  {modalProjectAssets.map((asset) => (
                    <option key={asset.id} value={asset.id}>
                      [{asset.assetType?.code || 'ASSET'}] {asset.assetCode} - {asset.name || 'Unnamed'} ({asset.village || asset.ward || 'Site'})
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-400 mt-1">
                  Selecting a specific pole or transformer will prompt the officer to inspect this exact asset first.
                </p>
              </div>

              {/* Title & Task Type */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                    Task Title <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Inspect Transformer TRF-001 & grounding"
                    value={newTask.title}
                    onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                    Task Type
                  </label>
                  <select
                    value={newTask.taskType}
                    onChange={(e) => setNewTask({ ...newTask, taskType: e.target.value })}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none"
                  >
                    <option value="inspection">Inspection</option>
                    <option value="maintenance">Maintenance</option>
                    <option value="survey">Survey</option>
                    <option value="re_inspection">Re-Inspection</option>
                  </select>
                </div>
              </div>

              {/* Priority & Due Date */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                    Priority
                  </label>
                  <select
                    value={newTask.priority}
                    onChange={(e) => setNewTask({ ...newTask, priority: e.target.value })}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none"
                  >
                    <option value="low">Low</option>
                    <option value="normal">Normal</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                    Due Date
                  </label>
                  <input
                    type="date"
                    value={newTask.dueDate || ''}
                    onChange={(e) => setNewTask({ ...newTask, dueDate: e.target.value })}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none"
                  />
                </div>
              </div>

              {/* Instructions / Recommendations for field worker */}
              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 mb-1">
                  Instructions & Special Recommendations
                </label>
                <textarea
                  rows={2}
                  placeholder="Special instructions for the officer (e.g. check oil leakage, verify grounding depth, capture high-angle photo)..."
                  value={newTask.description || ''}
                  onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none resize-none"
                />
              </div>

              {/* Submit Buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2 rounded-xl bg-amber-500 text-slate-900 font-bold hover:bg-amber-400 transition-all shadow-sm disabled:opacity-50"
                >
                  {creating ? 'Assigning Task...' : 'Dispatch Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
