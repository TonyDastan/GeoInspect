import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import Topbar from './Topbar';

export default function Layout() {
  return (
    <div className="min-h-screen bg-slate-50">
      <Sidebar />
      <div className="pl-64">
        <Topbar />
        <main className="pt-16 min-h-[calc(100vh-4rem)] p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
