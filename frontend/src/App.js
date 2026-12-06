import {
  Routes,
  Route,
} from "react-router-dom";

import Dashboard from "./pages/Dashboard";
import DataOverviewPage from "./pages/DataOverviewPage";
import VisualizationPage from "./pages/VisualizationPage";
import SavedDataPage from "./pages/SavedDataPage";
import CleaningPage from "./pages/CleaningPage";
import SettingsPage from "./pages/SettingsPage";
import RecentlyOpenedPage from "./pages/RecentlyOpenedPage";

function App() {

  return (

    <Routes>

      <Route
        path="/"
        element={<Dashboard />}
      />

      <Route path="/overview" element={ <DataOverviewPage /> }/>

      <Route path="/visualization" element={ <VisualizationPage />}/>

      <Route path="/saved-data" element={<SavedDataPage />}/>
      
      <Route path="/cleaning" element={<CleaningPage />} />

      <Route path="/recent" element={<RecentlyOpenedPage />}/>
      
      <Route path="/settings" element={<SettingsPage />} />

    </Routes>

  );
}

export default App;