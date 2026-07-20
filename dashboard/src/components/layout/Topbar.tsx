import { useAuthStore } from '../../store/auth.store';
import { User, Bell, Shield } from 'lucide-react';

export default function Topbar() {
  const user = useAuthStore((state) => state.user);

  const formatRole = (roles: string[]) => {
    return roles.map(r => r.toUpperCase().replace('_', ' ')).join(', ');
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .substring(0, 2);
  };

  return (
    <header className="fixed top-0 right-0 left-64 z-10 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-8">
      {/* Search Bar / Context Info */}
      <div>
        <h2 className="text-sm font-semibold text-slate-500">Tanzania Rural Energy Agency (REA)</h2>
      </div>

      {/* User Information */}
      <div className="flex items-center gap-6">
        {/* Notification Bell */}
        <button className="relative rounded-lg p-2 text-slate-400 hover:bg-slate-50 hover:text-slate-600">
          <Bell className="h-5.5 w-5.5 stroke-[2]" />
          <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-red-500 ring-2 ring-white" />
        </button>

        {/* Vertical Divider */}
        <div className="h-6 w-px bg-slate-200" />

        {/* User Card */}
        <div className="flex items-center gap-3.5">
          <div className="text-right">
            <h3 className="text-sm font-bold text-slate-800">{user?.fullName}</h3>
            <div className="flex items-center justify-end gap-1.5 mt-0.5">
              <Shield className="h-3.5 w-3.5 text-primary-600" />
              <span className="text-xs font-semibold text-slate-400">{formatRole(user?.roles || [])}</span>
            </div>
          </div>
          
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-100 text-sm font-bold text-primary-700">
            {user ? getInitials(user.fullName) : <User className="h-5 w-5" />}
          </div>
        </div>
      </div>
    </header>
  );
}
