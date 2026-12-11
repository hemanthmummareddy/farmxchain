import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";

const FarmerLayout = ({ children }) => {
  const { pathname } = useLocation();
  const isAIAdvisor = pathname === "/farmer/ai-advisor";
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    setMobileNavOpen(false);
  }, [pathname]);

  return (
    <div
      className={`dashboard-layout farmer-layout flex h-screen bg-gray-100 ${
        isAIAdvisor ? "farmer-layout-ai-advisor" : ""
      } ${mobileNavOpen ? "mobile-nav-open" : ""}`}
    >
      {/* Sidebar */}
      <Sidebar />
      {mobileNavOpen && (
        <button
          type="button"
          className="mobile-nav-backdrop"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close farmer navigation"
        />
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <Topbar
          onMobileMenuClick={() => setMobileNavOpen(true)}
          mobileMenuLabel="Open farmer navigation"
        />

        {/* Page Content */}
        <main
          className={`responsive-main flex-1 overflow-y-auto p-6 ${
            isAIAdvisor ? "ai-farmer-main" : ""
          }`}
        >
          {children}
        </main>
      </div>
    </div>
  );
};

export default FarmerLayout;
