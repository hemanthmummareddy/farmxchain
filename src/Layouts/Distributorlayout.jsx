import { useEffect, useState } from "react";
import Sidebar from "../components/Distributor/Sidebar";
import Topbar from "../components/Topbar";
import { Outlet, useLocation } from "react-router-dom";

const DistributorLayout = () => {
  const { pathname } = useLocation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    setMobileNavOpen(false);
  }, [pathname]);

  return (
    <div
      className={`dashboard-layout distributor-layout flex h-screen bg-gray-50 dark:bg-gray-900 ${
        mobileNavOpen ? "mobile-nav-open" : ""
      }`}
    >
      {/* Sidebar */}
      <Sidebar />
      {mobileNavOpen && (
        <button
          type="button"
          className="mobile-nav-backdrop"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close distributor navigation"
        />
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <Topbar
          onMobileMenuClick={() => setMobileNavOpen(true)}
          mobileMenuLabel="Open distributor navigation"
        />

        {/* Page Content */}
        <main className="responsive-main flex-1 overflow-y-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default DistributorLayout;
