import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import AdminTopbar from "../components/Admin/AdminTopbar";

const AdminLayout = () => {
  const { pathname } = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    setMobileNavOpen(false);
  }, [pathname]);

  const link = ({ isActive }) =>
    `block px-4 py-2 rounded-lg font-semibold transition ${
      isActive
        ? "bg-indigo-600 text-white"
        : "text-gray-700 hover:bg-indigo-100 dark:text-gray-200 dark:hover:bg-gray-700"
    }`;

  return (
    <div
      className={`dashboard-layout admin-layout flex min-h-screen bg-gray-100 dark:bg-gray-900 ${
        mobileNavOpen ? "mobile-nav-open" : ""
      }`}
    >
      {/* Sidebar */}
      <aside className="admin-sidebar w-64 bg-white dark:bg-gray-800 shadow-lg">
        <h2 className="text-xl font-black text-indigo-600 p-6">
          FarmX Admin
        </h2>

        <nav className="space-y-2 px-3">
          <NavLink to="/admin/dashboard" className={link}>
            📊 Dashboard
          </NavLink>
          <NavLink to="/admin/users" className={link}>
            👥 Users
          </NavLink>
          <NavLink to="/admin/products" className={link}>
            🛒 Products
          </NavLink>
          <NavLink to="/admin/orders" className={link}>
            📦 Orders
          </NavLink>
          
        </nav>
      </aside>
      {mobileNavOpen && (
        <button
          type="button"
          className="mobile-nav-backdrop"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close admin navigation"
        />
      )}

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <AdminTopbar
          onMobileMenuClick={() => setMobileNavOpen(true)}
        />
        <main className="responsive-main flex-1 p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
