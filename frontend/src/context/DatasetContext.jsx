import { createContext, useContext, useState, useEffect } from "react";

const DatasetContext = createContext();

export function DatasetProvider({ children }) {
  const [rawDataset, setRawDataset] = useState(() => {
    return JSON.parse(sessionStorage.getItem("rawDataset")) || null;
  });
  const [cleanDataset, setCleanDataset] = useState(null);
  const [activeDatasetType, setActiveDatasetType] = useState("temp");
  const [history, setHistory] = useState([]);
  const [comparisonDatasets, setComparisonDatasets] = useState([]);
  const [redoStack, setRedoStack] = useState([]);
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem("theme") || "dark";
  });

  const addDatasetToComparison = (dataset) => {
    if (!comparisonDatasets.find(d => d._id === dataset._id)) {
      setComparisonDatasets(prev => [...prev, dataset]);
    }
  };

  const removeDatasetFromComparison = (id) => {
    setComparisonDatasets(prev => prev.filter(d => d._id !== id));
  };

   const saveHistory = (dataset) => {
  setHistory(prev => [...prev, dataset]);
  setRedoStack([]); // Clear redo when a new operation is performed
  };

   const undo = () => {
  if (history.length > 0) {
    const previous = history[history.length - 1];
    setRedoStack(prev => [cleanDataset, ...prev]);
    setCleanDataset(previous);
    setHistory(prev => prev.slice(0, -1));
  }
};

const redo = () => {
  if (redoStack.length > 0) {
    const next = redoStack[0];
    setHistory(prev => [...prev, cleanDataset]);
    setCleanDataset(next);
    setRedoStack(prev => prev.slice(1));
  }
};

  useEffect(() => {
    localStorage.setItem("theme", theme);
    const root = window.document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
      root.classList.remove("light");
    } else {
      root.classList.add("light");
      root.classList.remove("dark");
    }
  }, [theme]);

  useEffect(() => {
    sessionStorage.setItem("rawDataset", JSON.stringify(rawDataset));
  }, [rawDataset]);

  // The single point of truth for renaming
  const updateActiveDatasetName = (newName) => {
    const updatedRaw = { ...rawDataset, name: newName };
    const updatedClean = { ...cleanDataset, name: newName };
    setRawDataset(updatedRaw);
    setCleanDataset(updatedClean);
  };

  return (
    <DatasetContext.Provider
      value={{
        rawDataset,
        setRawDataset,
        cleanDataset,
        setCleanDataset,
        activeDatasetType,
        setActiveDatasetType,
        updateActiveDatasetName, // Expose this to any page
        theme,
        setTheme,
        comparisonDatasets,
        setComparisonDatasets,
        addDatasetToComparison,
        removeDatasetFromComparison,
        saveHistory,
        undo,
        redo,
        history,
        redoStack
      }}
    >
      {children}
    </DatasetContext.Provider>
  );
}

export function useDataset() {
  return useContext(DatasetContext);
}