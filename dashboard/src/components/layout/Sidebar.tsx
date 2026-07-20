import { NavLink } from 'react-router-dom';
import { useAuthStore } from '../../store/auth.store';
import { 
  LayoutDashboard, 
  FolderOpen,
  Map, 
  CheckSquare, 
  ClipboardList, 
  Layers, 
  FileText, 
  Settings, 
  LogOut, 
  Zap 
} from 'lucide-react';

export default function Sidebar() {
  const logout = useAuthStore((state) => state.logout);
  const user = useAuthStore((state) => state.user);

  const navItems = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/projects', label: 'Projects', icon: FolderOpen },
    { to: '/map', label: 'GIS Mapping', icon: Map },
    { to: '/tasks', label: 'Field Tasks', icon: CheckSquare },
    { to: '/inspections', label: 'Inspections', icon: ClipboardList },
    { to: '/assets', label: 'REA Assets', icon: Layers },
    { to: '/reports', label: 'Analytics Reports', icon: FileText },
  ];

  // Admins get settings link
  if (user?.roles.includes('admin')) {
    navItems.push({ to: '/admin', label: 'Admin Portal', icon: Settings });
  }

  return (
    <aside className="fixed bottom-0 top-0 left-0 z-20 flex w-64 flex-col border-r border-slate-200 bg-white">
      {/* Brand Header */}
      <div className="flex h-16 items-center gap-3.5 px-6 border-b border-slate-100">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-tr from-primary-500 to-amber-400 text-slate-950 shadow-md">
          <Zap className="h-5 w-5 stroke-[2.5]" />
        </div>
        <span className="text-lg font-bold tracking-wider text-slate-800">GEOINSPECT</span>
      </div>

      {/* Nav Links */}
      <nav className="flex-1 space-y-1.5 px-4 py-6">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-3.5 rounded-xl px-4 py-3 text-sm font-semibold transition-all ${
                  isActive
                    ? 'bg-primary-50 text-primary-700 shadow-sm'
                    : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
                }`
              }
            >
              <Icon className="h-5 w-5 shrink-0 stroke-[2]" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Log Out Box */}
      <div className="border-t border-slate-100 p-4">
        <button
          onClick={logout}
          className="flex w-full items-center gap-3.5 rounded-xl px-4 py-3 text-sm font-semibold text-slate-500 transition hover:bg-red-50 hover:text-red-600"
        >
          <LogOut className="h-5 w-5 shrink-0 stroke-[2]" />
          <span>Logout Session</span>
        </button>
      </div>
    </aside>
  );
}
