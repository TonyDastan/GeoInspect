import { useState, useEffect } from 'react';
import { usersApi } from '../../api/users.api';
import type { AuditLog, User } from '../../api/users.api';
import { 
  ShieldAlert, 
  Activity, 
  RefreshCw, 
  User as UserIcon, 
  Lock, 
  Database, 
  CheckCircle, 
  Smartphone,
  Globe,
  BellRing,
  Settings,
  FileCheck2,
  Server,
  Plus,
  X,
  Search,
  Edit
} from 'lucide-react';

export default function AdminPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Notification form state
  const [selectedUser, setSelectedUser] = useState('');
  const [notifTitle, setNotifTitle] = useState('New Project Assignment');
  const [notifBody, setNotifBody] = useState('Dodoma Phase 2 survey task has been assigned to you.');
  const [sendingNotif, setSendingNotif] = useState(false);
  const [notifStatus, setNotifStatus] = useState<{ type: 'success' | 'error', message: string } | null>(null);

  // User registration states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formEmployeeNumber, setFormEmployeeNumber] = useState('');
  const [formFullName, setFormFullName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formRegion, setFormRegion] = useState('');
  const [formRoles, setFormRoles] = useState<string[]>(['field_officer']);
  const [submittingUser, setSubmittingUser] = useState(false);
  const [submitError, setSubmitError] = useState('');

  // User editing states
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingUserId, setEditingUserId] = useState('');
  const [editEmployeeNumber, setEditEmployeeNumber] = useState('');
  const [editFullName, setEditFullName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editRegion, setEditRegion] = useState('');
  const [editRoles, setEditRoles] = useState<string[]>([]);
  const [editIsActive, setEditIsActive] = useState(true);
  const [editingSubmitError, setEditingSubmitError] = useState('');
  const [submittingEdit, setSubmittingEdit] = useState(false);

  // Staff search state
  const [staffSearchQuery, setStaffSearchQuery] = useState('');

  const handleRoleToggle = (role: string) => {
    if (formRoles.includes(role)) {
      setFormRoles(formRoles.filter((r) => r !== role));
    } else {
      setFormRoles([...formRoles, role]);
    }
  };

  const handleEditRoleToggle = (role: string) => {
    if (editRoles.includes(role)) {
      setEditRoles(editRoles.filter((r) => r !== role));
    } else {
      setEditRoles([...editRoles, role]);
    }
  };

  const loadAdminData = async () => {
    try {
      setLoading(true);
      setError('');
      const [fetchedLogs, fetchedUsers] = await Promise.all([
        usersApi.getAuditLogs(),
        usersApi.getUsers(),
      ]);
      setLogs(fetchedLogs);
      setUsers(fetchedUsers);
      if (fetchedUsers.length > 0) {
        setSelectedUser(fetchedUsers[0].id);
      }
    } catch (err) {
      console.error(err);
      setError('Failed to fetch admin audit logs or user directory.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    try {
      setSendingNotif(true);
      setNotifStatus(null);
      
      const response = await usersApi.sendNotification(selectedUser, notifTitle, notifBody);
      
      if (response.success) {
        setNotifStatus({
          type: 'success',
          message: 'Push notification simulated successfully. Check NestJS server logs!'
        });
      } else {
        setNotifStatus({
          type: 'error',
          message: 'Notification trigger skipped (no active device token registered for this user).'
        });
      }
    } catch (err) {
      console.error(err);
      setNotifStatus({
        type: 'error',
        message: 'Network error triggering push notification assignment.'
      });
    } finally {
      setSendingNotif(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    
    if (formRoles.length === 0) {
      setSubmitError('Tafadhali chagua angalau jukumu moja (Select at least one role).');
      return;
    }

    if (formPassword.length < 6) {
      setSubmitError('Nenosiri lazima liwe na herufi 6 au zaidi (Password must be at least 6 characters).');
      return;
    }
    
    try {
      setSubmittingUser(true);
      await usersApi.createUser({
        employeeNumber: formEmployeeNumber,
        fullName: formFullName,
        email: formEmail,
        phone: formPhone || undefined,
        password: formPassword,
        region: formRegion || undefined,
        roles: formRoles,
      });
      
      // Reset form fields
      setFormEmployeeNumber('');
      setFormFullName('');
      setFormEmail('');
      setFormPhone('');
      setFormPassword('');
      setFormRegion('');
      setFormRoles(['field_officer']);
      setIsModalOpen(false);
      
      // Reload admin users list
      loadAdminData();
    } catch (err: any) {
      console.error(err);
      setSubmitError(
        err.response?.data?.message || 
        'Imeshindwa kusajili mtumiaji mpya. Tafadhali jaribu tena.'
      );
    } finally {
      setSubmittingUser(false);
    }
  };

  const handleEditUserClick = (user: User) => {
    setEditingUserId(user.id);
    setEditEmployeeNumber(user.employeeNumber);
    setEditFullName(user.fullName);
    setEditEmail(user.email);
    setEditPhone(user.phone || '');
    setEditPassword('');
    setEditRegion(user.region || '');
    setEditRoles(user.roles || []);
    setEditIsActive(user.isActive);
    setEditingSubmitError('');
    setIsEditModalOpen(true);
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditingSubmitError('');

    if (editRoles.length === 0) {
      setEditingSubmitError('Tafadhali chagua angalau jukumu moja (Select at least one role).');
      return;
    }

    if (editPassword && editPassword.length < 6) {
      setEditingSubmitError('Nenosiri jipya lazima liwe na herufi 6 au zaidi.');
      return;
    }

    try {
      setSubmittingEdit(true);
      await usersApi.updateUser(editingUserId, {
        employeeNumber: editEmployeeNumber,
        fullName: editFullName,
        email: editEmail,
        phone: editPhone || undefined,
        password: editPassword || undefined,
        region: editRegion || undefined,
        roles: editRoles,
        isActive: editIsActive,
      });

      setIsEditModalOpen(false);
      loadAdminData();
    } catch (err: any) {
      console.error(err);
      setEditingSubmitError(
        err.response?.data?.message || 
        'Imeshindwa kusasisha taarifa za mtumiaji.'
      );
    } finally {
      setSubmittingEdit(false);
    }
  };

  const handleToggleUserActive = async (user: User) => {
    try {
      await usersApi.updateUser(user.id, { isActive: !user.isActive });
      loadAdminData();
    } catch (err) {
      console.error(err);
      alert('Imeshindwa kubadili hali ya mtumiaji.');
    }
  };

  const getActionIcon = (action: string) => {
    switch (action.toUpperCase()) {
      case 'SYNC':
        return <RefreshCw className="w-4 h-4 text-emerald-600" />;
      case 'LOGIN':
        return <Lock className="w-4 h-4 text-blue-600" />;
      case 'APPROVE_RECORD':
        return <CheckCircle className="w-4 h-4 text-teal-600" />;
      case 'AI_VALIDATION':
        return <ShieldAlert className="w-4 h-4 text-rose-600" />;
      case 'EXPORT_REPORT':
        return <Globe className="w-4 h-4 text-indigo-600" />;
      case 'UPDATE_RECORD':
        return <Settings className="w-4 h-4 text-amber-600" />;
      default:
        return <Activity className="w-4 h-4 text-slate-600" />;
    }
  };

  const getActionBadgeColor = (action: string) => {
    switch (action.toUpperCase()) {
      case 'SYNC':
        return 'bg-emerald-50 text-emerald-700 border-emerald-100';
      case 'LOGIN':
        return 'bg-blue-50 text-blue-700 border-blue-100';
      case 'APPROVE_RECORD':
        return 'bg-teal-50 text-teal-700 border-teal-100';
      case 'AI_VALIDATION':
        return 'bg-rose-50 text-rose-700 border-rose-100';
      case 'EXPORT_REPORT':
        return 'bg-indigo-50 text-indigo-700 border-indigo-100';
      case 'UPDATE_RECORD':
        return 'bg-amber-50 text-amber-700 border-amber-100';
      default:
        return 'bg-slate-50 text-slate-700 border-slate-100';
    }
  };

  const getStatusDotColor = (status?: string) => {
    switch (status?.toLowerCase()) {
      case 'success':
        return 'bg-emerald-500';
      case 'flagged':
        return 'bg-rose-500';
      case 'info':
        return 'bg-blue-500';
      default:
        return 'bg-slate-400';
    }
  };

  const filteredUsers = users.filter((usr) => {
    const query = staffSearchQuery.toLowerCase();
    return (
      usr.fullName.toLowerCase().includes(query) ||
      usr.email.toLowerCase().includes(query) ||
      usr.employeeNumber.toLowerCase().includes(query) ||
      (usr.region && usr.region.toLowerCase().includes(query))
    );
  });

  if (loading) {
    return (
      <div className="p-12 text-center text-slate-500">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-slate-800 mx-auto mb-4" />
        Loading administration portal...
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">System Administration & Audit Logs</h1>
          <p className="text-sm text-slate-500 mt-1">
            Configure system settings, register users, and monitor live audit logs.
          </p>
        </div>
        <div className="flex gap-2 self-start sm:self-center">
          <button 
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm shadow-blue-500/10 hover:shadow-md"
          >
            <Plus className="w-3.5 h-3.5" /> Register New Staff
          </button>
          <button 
            onClick={loadAdminData}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all shadow-sm"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Reload Data
          </button>
        </div>
      </div>

      {/* System Health Overview */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-100 rounded-2xl p-4 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl border border-emerald-100">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">PostGIS Database</span>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="h-2 w-2 rounded-full bg-emerald-500"></span>
              <span className="text-sm font-semibold text-slate-950">Connected</span>
            </div>
          </div>
        </div>
        
        <div className="bg-white border border-slate-100 rounded-2xl p-4 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-blue-50 text-blue-600 rounded-xl border border-blue-100">
            <Server className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Redis Server</span>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="h-2 w-2 rounded-full bg-emerald-500"></span>
              <span className="text-sm font-semibold text-slate-950">Online</span>
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-100 rounded-2xl p-4 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-amber-50 text-amber-600 rounded-xl border border-amber-100">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">BullMQ AI Engine</span>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="h-2 w-2 rounded-full bg-emerald-500"></span>
              <span className="text-sm font-semibold text-slate-950">Active Queue</span>
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-100 rounded-2xl p-4 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl border border-indigo-100">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">FCM Push Gateway</span>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="h-2 w-2 rounded-full bg-emerald-500"></span>
              <span className="text-sm font-semibold text-slate-950">Ready</span>
            </div>
          </div>
        </div>
      </div>

      {/* Staff Directory Table */}
      <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-950">Staff Directory</h2>
            <p className="text-xs text-slate-500">View and manage system users, roles, and status</p>
          </div>
          
          {/* Search bar */}
          <div className="relative w-full sm:w-80">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
              <Search className="h-4 w-4 text-slate-400" />
            </div>
            <input
              type="text"
              placeholder="Search by name, email, employee number..."
              value={staffSearchQuery}
              onChange={(e) => setStaffSearchQuery(e.target.value)}
              className="block w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-4 text-sm text-slate-800 placeholder-slate-400 outline-none transition focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Table container */}
        <div className="overflow-x-auto border border-slate-100 rounded-xl">
          <table className="w-full text-left text-sm text-slate-700">
            <thead className="bg-slate-50 text-xs font-bold text-slate-500 uppercase border-b border-slate-100">
              <tr>
                <th className="px-6 py-3.5">Staff Member</th>
                <th className="px-6 py-3.5">Employee ID</th>
                <th className="px-6 py-3.5">Region</th>
                <th className="px-6 py-3.5">Roles</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-slate-400 italic">
                    No staff members matched your search query.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((usr) => (
                  <tr key={usr.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4 flex items-center gap-3">
                      <div className="h-9 w-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-sm border border-blue-100">
                        {usr.fullName.substring(0, 1).toUpperCase()}
                      </div>
                      <div>
                        <div className="font-bold text-slate-800">{usr.fullName}</div>
                        <div className="text-xs text-slate-400">{usr.email}</div>
                      </div>
                    </td>
                    <td className="px-6 py-4 font-mono text-xs text-slate-600">{usr.employeeNumber}</td>
                    <td className="px-6 py-4 text-xs font-semibold text-slate-600">{usr.region || 'N/A'}</td>
                    <td className="px-6 py-4">
                      <div className="flex flex-wrap gap-1">
                        {usr.roles?.map((role) => (
                          <span 
                            key={role} 
                            className={`px-2 py-0.5 text-[10px] font-bold rounded border ${
                              role === 'admin' 
                                ? 'bg-rose-50 text-rose-700 border-rose-100' 
                                : role === 'supervisor' 
                                ? 'bg-blue-50 text-blue-700 border-blue-100' 
                                : role === 'manager' 
                                ? 'bg-purple-50 text-purple-700 border-purple-100'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-100'
                            }`}
                          >
                            {role}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                        usr.isActive 
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' 
                          : 'bg-slate-100 text-slate-600 border border-slate-200'
                      }`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${usr.isActive ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                        {usr.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleUserActive(usr)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                            usr.isActive
                              ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                          }`}
                        >
                          {usr.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEditUserClick(usr)}
                          className="p-1.5 text-slate-400 hover:text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-xl transition"
                        >
                          <Edit className="w-4.5 h-4.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Side: Audit logs timeline */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-sm">
            <div className="flex justify-between items-center mb-6">
              <div>
                <h2 className="text-lg font-bold text-slate-950">Audit Trails & Activity Stream</h2>
                <p className="text-xs text-slate-500">Kumbukumbu ya shughuli zote muhimu zilizotokea hivi karibuni</p>
              </div>
              <span className="text-xs font-semibold px-2.5 py-1 bg-slate-100 text-slate-600 rounded-full border border-slate-200">
                {logs.length} events
              </span>
            </div>

            {error && (
              <div className="mb-4 bg-rose-50 text-rose-700 text-sm p-4 rounded-xl border-l-4 border-rose-500">
                {error}
              </div>
            )}

            {logs.length === 0 ? (
              <div className="text-center p-12 text-slate-400 text-sm">
                Hakuna kumbukumbu za matukio zilizopatikana.
              </div>
            ) : (
              <div className="flow-root">
                <ul className="-mb-8">
                  {logs.map((log, logIdx) => (
                    <li key={log.id}>
                      <div className="relative pb-8">
                        {logIdx !== logs.length - 1 ? (
                          <span className="absolute left-4.5 top-4.5 -ml-px h-full w-0.5 bg-slate-200" aria-hidden="true" />
                        ) : null}
                        
                        <div className="relative flex space-x-3 items-start">
                          <div>
                            <span className="h-9 w-9 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center ring-8 ring-white">
                              {getActionIcon(log.action)}
                            </span>
                          </div>
                          
                          <div className="flex-1 min-w-0 pt-1">
                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                              <div>
                                <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-bold rounded-md border ${getActionBadgeColor(log.action)}`}>
                                  {log.action}
                                </span>
                                <span className="text-xs font-medium text-slate-400 ml-2">
                                  {log.entityType} ({log.deviceId || 'System'})
                                </span>
                              </div>
                              <span className="text-xs text-slate-400 shrink-0">
                                {new Date(log.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })} - {new Date(log.createdAt).toLocaleDateString()}
                              </span>
                            </div>

                            <p className="text-sm font-medium text-slate-800 mt-2 flex items-start gap-2">
                              <span className={`h-2 w-2 rounded-full mt-1.5 shrink-0 ${getStatusDotColor(log.newValue?.status)}`} />
                              <span>{log.newValue?.message || 'Matendo ya mfumo yamekamilika'}</span>
                            </p>

                            {/* User details */}
                            {log.user && (
                              <div className="mt-2 text-xs text-slate-500 flex items-center gap-1">
                                <UserIcon className="w-3.5 h-3.5 inline" />
                                <span>
                                  {log.user.fullName} ({log.user.employeeNumber}) — IP: {log.ipAddress || 'N/A'}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* Right Side: Admin controls */}
        <div className="space-y-6">
          {/* Mock notification sender */}
          <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-sm">
            <div className="flex items-center gap-2.5 mb-4">
              <BellRing className="w-5 h-5 text-blue-600" />
              <div>
                <h2 className="text-lg font-bold text-slate-950">Simulate Assignment</h2>
                <p className="text-xs text-slate-500">Send simulated task assignment push notifications to field officers.</p>
              </div>
            </div>

            <form onSubmit={handleSendNotification} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                  Select Field Officer*
                </label>
                <select
                  value={selectedUser}
                  onChange={(e) => setSelectedUser(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 p-2.5 text-sm bg-white font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  required
                >
                  <option value="" disabled>Select...</option>
                  {users.map((usr) => (
                    <option key={usr.id} value={usr.id}>
                      {usr.fullName} ({usr.employeeNumber})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                  Notification Title*
                </label>
                <input
                  type="text"
                  value={notifTitle}
                  onChange={(e) => setNotifTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 p-2.5 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                  Notification Body*
                </label>
                <textarea
                  value={notifBody}
                  onChange={(e) => setNotifBody(e.target.value)}
                  rows={3}
                  className="w-full rounded-xl border border-slate-200 p-2.5 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  required
                />
              </div>

              {notifStatus && (
                <div className={`p-3 text-xs rounded-xl border ${
                  notifStatus.type === 'success' 
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-100' 
                    : 'bg-amber-50 text-amber-700 border-amber-100'
                }`}>
                  {notifStatus.message}
                </div>
              )}

              <button
                type="submit"
                disabled={sendingNotif}
                className="w-full flex items-center justify-center gap-2 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white rounded-xl text-sm font-bold shadow-md shadow-blue-500/10 hover:shadow-lg transition-all"
              >
                {sendingNotif ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <BellRing className="w-4 h-4" />
                    Send Notification
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Survey form templates status */}
          <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-sm">
            <div className="flex items-center gap-2.5 mb-4">
              <FileCheck2 className="w-5 h-5 text-amber-600" />
              <div>
                <h2 className="text-lg font-bold text-slate-950">Survey Form Templates</h2>
                <p className="text-xs text-slate-500">Status of active REA digital survey forms</p>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex justify-between items-center p-3 bg-slate-50 rounded-xl border border-slate-100 hover:bg-slate-100/70 transition-colors">
                <div>
                  <h4 className="text-sm font-bold text-slate-800">POLE</h4>
                  <p className="text-[10px] text-slate-400">4 fields configuration</p>
                </div>
                <span className="text-xs px-2.5 py-1 bg-emerald-50 text-emerald-700 font-bold rounded-full border border-emerald-100">
                  Active
                </span>
              </div>

              <div className="flex justify-between items-center p-3 bg-slate-50 rounded-xl border border-slate-100 hover:bg-slate-100/70 transition-colors">
                <div>
                  <h4 className="text-sm font-bold text-slate-800">TRANSFORMER</h4>
                  <p className="text-[10px] text-slate-400">3 fields configuration</p>
                </div>
                <span className="text-xs px-2.5 py-1 bg-emerald-50 text-emerald-700 font-bold rounded-full border border-emerald-100">
                  Active
                </span>
              </div>

              <div className="flex justify-between items-center p-3 bg-slate-50 rounded-xl border border-slate-100 hover:bg-slate-100/70 transition-colors">
                <div>
                  <h4 className="text-sm font-bold text-slate-800">GENERIC</h4>
                  <p className="text-[10px] text-slate-400">2 fields configuration</p>
                </div>
                <span className="text-xs px-2.5 py-1 bg-emerald-50 text-emerald-700 font-bold rounded-full border border-emerald-100">
                  Active
                </span>
              </div>
            </div>

            {/* Shortcut to Asset Register */}
            <a
              href="/assets"
              className="mt-4 flex items-center justify-center gap-2 w-full py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs rounded-xl transition-all shadow-sm shadow-amber-500/20"
            >
              <Database className="w-4 h-4" />
              Open Asset Register — Define Poles &amp; Transformers
            </a>
          </div>
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="relative w-full max-w-lg bg-white border border-slate-100 rounded-2xl shadow-2xl p-6 md:p-8 animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between mb-6 pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Register New Staff</h3>
                <p className="text-xs text-slate-500 mt-0.5">Fill out the details below to register a new REA system user.</p>
              </div>
              <button 
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 hover:bg-slate-50 border border-slate-200 text-slate-500 hover:text-slate-800 rounded-xl transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Error Alert */}
            {submitError && (
              <div className="mb-4 bg-rose-50 text-rose-700 text-xs p-3.5 rounded-xl border border-rose-100 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{submitError}</span>
              </div>
            )}

            {/* Modal Form */}
            <form onSubmit={handleCreateUser} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                    Employee Number*
                  </label>
                  <input
                    type="text"
                    placeholder="REA-0123"
                    value={formEmployeeNumber}
                    onChange={(e) => setFormEmployeeNumber(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                    Full Name*
                  </label>
                  <input
                    type="text"
                    placeholder="E.g., Hamisi Juma"
                    value={formFullName}
                    onChange={(e) => setFormFullName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                    Email Address*
                  </label>
                  <input
                    type="email"
                    placeholder="email@rea.go.tz"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                    Phone Number
                  </label>
                  <input
                    type="text"
                    placeholder="+255700000000"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                    Password*
                  </label>
                  <input
                    type="password"
                    placeholder="At least 6 characters"
                    value={formPassword}
                    onChange={(e) => setFormPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                    Region
                  </label>
                  <input
                    type="text"
                    placeholder="E.g., Dodoma"
                    value={formRegion}
                    onChange={(e) => setFormRegion(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                  Assigned Roles*
                </label>
                <div className="grid grid-cols-2 gap-2 p-3 bg-slate-50 border border-slate-100 rounded-xl">
                  {[
                    { key: 'field_officer', name: 'Field Officer' },
                    { key: 'supervisor', name: 'Supervisor' },
                    { key: 'manager', name: 'REA Manager' },
                    { key: 'admin', name: 'Administrator' },
                  ].map((role) => (
                    <label key={role.key} className="flex items-center gap-2 text-sm text-slate-700 font-medium cursor-pointer py-1">
                      <input
                        type="checkbox"
                        checked={formRoles.includes(role.key)}
                        onChange={() => handleRoleToggle(role.key)}
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 h-4.5 w-4.5"
                      />
                      <span>{role.name}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex gap-3 justify-end pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl text-sm font-bold transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingUser}
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white rounded-xl text-sm font-bold flex items-center gap-1.5 shadow-md shadow-blue-500/10 transition-all"
                >
                  {submittingUser ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" /> Registering...
                    </>
                  ) : (
                    <>
                      <UserIcon className="w-4 h-4" /> Register User
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="relative w-full max-w-lg bg-white border border-slate-100 rounded-2xl shadow-2xl p-6 md:p-8 animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between mb-6 pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Edit Staff Profile</h3>
                <p className="text-xs text-slate-500 mt-0.5">Modify profile details, account status, or system roles.</p>
              </div>
              <button 
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                className="p-1.5 hover:bg-slate-50 border border-slate-200 text-slate-500 hover:text-slate-800 rounded-xl transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Error Alert */}
            {editingSubmitError && (
              <div className="mb-4 bg-rose-50 text-rose-700 text-xs p-3.5 rounded-xl border border-rose-100 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{editingSubmitError}</span>
              </div>
            )}

            {/* Modal Form */}
            <form onSubmit={handleUpdateUser} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                    Employee Number*
                  </label>
                  <input
                    type="text"
                    placeholder="REA-0123"
                    value={editEmployeeNumber}
                    onChange={(e) => setEditEmployeeNumber(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                    Full Name*
                  </label>
                  <input
                    type="text"
                    placeholder="E.g., Hamisi Juma"
                    value={editFullName}
                    onChange={(e) => setEditFullName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                    Email Address*
                  </label>
                  <input
                    type="email"
                    placeholder="email@rea.go.tz"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                    Phone Number
                  </label>
                  <input
                    type="text"
                    placeholder="+255700000000"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                    New Password
                  </label>
                  <input
                    type="password"
                    placeholder="Leave blank to keep unchanged"
                    value={editPassword}
                    onChange={(e) => setEditPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                    Region
                  </label>
                  <input
                    type="text"
                    placeholder="E.g., Dodoma"
                    value={editRegion}
                    onChange={(e) => setEditRegion(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                  Assigned Roles*
                </label>
                <div className="grid grid-cols-2 gap-2 p-3 bg-slate-50 border border-slate-100 rounded-xl">
                  {[
                    { key: 'field_officer', name: 'Field Officer' },
                    { key: 'supervisor', name: 'Supervisor' },
                    { key: 'manager', name: 'REA Manager' },
                    { key: 'admin', name: 'Administrator' },
                  ].map((role) => (
                    <label key={role.key} className="flex items-center gap-2 text-sm text-slate-700 font-medium cursor-pointer py-1">
                      <input
                        type="checkbox"
                        checked={editRoles.includes(role.key)}
                        onChange={() => handleEditRoleToggle(role.key)}
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 h-4.5 w-4.5"
                      />
                      <span>{role.name}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Toggle user active status */}
              <div className="flex items-center justify-between p-3.5 bg-slate-50 rounded-xl border border-slate-100">
                <div>
                  <h4 className="text-sm font-bold text-slate-800">Account Status</h4>
                  <p className="text-[10px] text-slate-400">Allow or restrict user login to the system</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={editIsActive}
                    onChange={(e) => setEditIsActive(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-blue-500 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                </label>
              </div>

              <div className="flex gap-3 justify-end pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-4 py-2.5 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl text-sm font-bold transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingEdit}
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white rounded-xl text-sm font-bold flex items-center gap-1.5 shadow-md shadow-blue-500/10 transition-all"
                >
                  {submittingEdit ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" /> Saving...
                    </>
                  ) : (
                    <>
                      <UserIcon className="w-4 h-4" /> Save Changes
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
