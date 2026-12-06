
import Sidebar from "./Sidebar";
import Navbar from "./Navbar";
import { useDataset } from "../context/DatasetContext";

function DashboardLayout({ children }) {
  const { rawDataset } = useDataset();

  return (
    <div className="bg-slate-950 min-h-screen">
      <Sidebar />
      <div className="ml-64">
        <Navbar />
        {/* Header Badge */}
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}
export default DashboardLayout;