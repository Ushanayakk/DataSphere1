const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const multer = require("multer");
const fs = require("fs");
const csvParser = require("csv-parser");
const ExcelJS = require("exceljs");
const pdfParse = require("pdf-parse");

const Dataset = require("./models/Dataset");
const DatasetRow = require("./models/DatasetRow");
//const fileNumber = Number(req.body.fileNumber);
const app = express();

app.use(cors());
app.use(express.json({ limit: "100mb" }));
app.use(express.urlencoded({ extended: true, limit: "100mb" }));

mongoose
  .connect("mongodb://127.0.0.1:27017/datasphere")
  .then(() => console.log("MongoDB Connected"))
  .catch(console.log);

/* =========================
   MULTER CONFIG
========================= */
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, "uploads/"),
  filename: (req, file, cb) =>
    cb(null, Date.now() + "-" + file.originalname),
});

const upload = multer({

  storage,

  fileFilter: (req, file, cb) => {

    const allowedTypes = [

      "text/csv",

      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",

      "text/plain",

      "application/pdf"

    ];

    if (allowedTypes.includes(file.mimetype)) {

      cb(null, true);

    } else {

      cb(new Error("Unsupported file type"));

    }

  }

});

/* =========================
   STATS FUNCTION
========================= */
function computeStats(nums) {
  nums.sort((a, b) => a - b);

  const n = nums.length;
  const mean = nums.reduce((a, b) => a + b, 0) / n;

  const variance =
    nums.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / n;

  const std = Math.sqrt(variance);

  const q1 = nums[Math.floor(n * 0.25)];
  const median = nums[Math.floor(n * 0.5)];
  const q3 = nums[Math.floor(n * 0.75)];

  const skewness =
    nums.reduce(
      (acc, v) => acc + Math.pow((v - mean) / (std || 1), 3),
      0
    ) / n;

  const kurtosis =
    nums.reduce(
      (acc, v) => acc + Math.pow((v - mean) / (std || 1), 4),
      0
    ) / n - 3;

  return {
    count: n,
    mean,
    min: nums[0],
    max: nums[n - 1],
    range: nums[n - 1] - nums[0],
    variance,
    std,
    q1,
    median,
    q3,
    iqr: q3 - q1,
    skewness,
    kurtosis,
  };
}

function detectType(values) {
  const sample = values.slice(0, 50).filter(v => v !== undefined && v !== "");

  let numeric = 0;
  let date = 0;
  let bool = 0;

  sample.forEach(v => {
    if (!isNaN(Number(v))) numeric++;

    else if (v === "true" || v === "false") bool++;

    else if (// Standard date
      !isNaN(Date.parse(v))

      ||

      // HH:MM:SS
      /^\d{2}:\d{2}:\d{2}$/.test(v)

      ||

      // HH:MM:SS:MS
      /^\d{2}:\d{2}:\d{2}:\d+$/.test(v)

      ||

      // YYYY-MM-DD
      /^\d{4}-\d{2}-\d{2}$/.test(v)

      ||

      // DD/MM/YYYY
      /^\d{2}\/\d{2}\/\d{4}$/.test(v)

    ) {

      date++;
    }
  });

  if (numeric > sample.length * 0.7) return "Numeric";
  if (date > sample.length * 0.7) return "DateTime";
  if (bool > sample.length * 0.7) return "Boolean";

  return "Categorical";
}
/* =========================
   UPLOAD API
========================= */

app.post("/upload", upload.single("file"), async (req, res) => {
  
  try {
    const filePath = req.file.path;
    const fileNumber = req.body.fileNumber;
const type = req.body.type;
const loadType =
  req.body.loadType || "full";
  
const startRow =
  parseInt(req.body.startRow) || 1;

const endRow =
  parseInt(req.body.endRow) || Infinity;

const sampleSize =
  parseInt(req.body.sampleSize) || 5000;
    let columns = [];

const selectedColumns =
  req.body.selectedColumns
    ? JSON.parse(req.body.selectedColumns)
    : [];

if (
  selectedColumns.length > 0
) {

  columns = selectedColumns;

}
    let preview = [];
    let totalRows = 0;
    let loadedRows = 0;
    let sampledCount = 0;
    const stats = {};
    const missing = {};
    const dataTypes = {};

    const rowsBuffer = [];

    /* ================= CSV ================= */
    if (req.file.originalname.toLowerCase().endsWith(".csv")) {
      await new Promise((resolve, reject) => {
        fs.createReadStream(filePath)
          .pipe(csvParser())

          .on("headers", (headers) => {

  // IF USER DID NOT SELECT
  // USE ALL COLUMNS

  if (selectedColumns.length === 0) {

    columns = headers;

  }

  columns.forEach((col) => {

    stats[col] = {
      sum: 0,
      min: Infinity,
      max: -Infinity
    };

    missing[col] = 0;

  });

})

          .on("data", (row) => {

  // ORIGINAL FILE POSITION
  totalRows++;

  /* RANGE FILTER */

  if (
    loadType === "range" &&
    (
      totalRows < startRow ||
      totalRows > endRow
    )
  ) {
    return;
  }

if (
  loadType === "sample" &&
  sampledCount >= sampleSize
) {
  return;
}

if (loadType === "sample") {

  if (Math.random() > 0.1) {
    return;
  }

  sampledCount++;

}
loadedRows++;
  // CREATE FILTERED ROW FIRST
  const filteredRow = {};

const colsToUse =
  selectedColumns.length > 0
    ? selectedColumns
    : columns;

colsToUse.forEach((col) => {

  filteredRow[col] = row[col];

});

  // STATS
  colsToUse.forEach((col) => {

    const value = filteredRow[col];

    if (!value || value === "") {

      missing[col]++;

      return;

    }

    const num = Number(value);

    if (!isNaN(num)) {

      stats[col].sum += num;

      stats[col].min =
        Math.min(stats[col].min, num);

      stats[col].max =
        Math.max(stats[col].max, num);

    }

  });

  // PREVIEW
  if (preview.length < 100) {

    preview.push(filteredRow);

  }

  rowsBuffer.push(filteredRow);

})
          .on("end", async () => {
            resolve();
          })

          .on("error", reject);
      });
    }

    /* ================= text ================= */

else if (req.file.originalname.toLowerCase().endsWith(".txt")) {

  const text = fs.readFileSync(filePath, "utf-8");

  const lines = text
    .split("\n")
    .map(l => l.trim())
    .filter(l => l !== "");

  if (lines.length === 0) {
    return res.status(400).json({ message: "Empty TXT file" });
  }

  // detect delimiter safely
  let delimiter = lines[0].includes(",") ? "," : /\s+/;

  columns = lines[0]
    .split(delimiter)
    .map(c => c.trim())
    .filter(Boolean);

  if (columns.length === 0) {
    return res.status(400).json({ message: "Invalid TXT header" });
  }

  columns.forEach(col => {
    stats[col] = { sum: 0, min: Infinity, max: -Infinity };
    missing[col] = 0;
  });

  for (let i = 1; i < lines.length; i++) {

    const values = lines[i].split(delimiter);

    const rowData = {};

    columns.forEach((col, index) => {
      const val = values[index];
      rowData[col] = val !== undefined ? val : "";
    });

    columns.forEach(col => {
      const value = rowData[col];

      if (value === "" || value === null || value === undefined) {
        missing[col]++;
        return;
      }

      const num = Number(value);

      if (!isNaN(num)) {
        stats[col].sum += num;
        stats[col].min = Math.min(stats[col].min, num);
        stats[col].max = Math.max(stats[col].max, num);
      }
    });

    totalRows++;

    if (preview.length < 100) {
      preview.push(rowData);
    }

    rowsBuffer.push(rowData);
  }
}
/* =================unstructured dataset(paragraph texts) TXT ================= */

// else if (
//   req.file.originalname.toLowerCase().endsWith(".txt")
// ) {

//   const text =
//     fs.readFileSync(filePath, "utf-8");

//   const lines =
//     text.split("\n").filter(Boolean);

//   columns = ["content"];

//   lines.forEach((line) => {

//     totalRows++;

//     const rowData = {
//       content: line
//     };

//     if (preview.length < 100) {
//       preview.push(rowData);
//     }

//     rowsBuffer.push({

//       datasetId: savedDataset._id,

//       rowIndex: totalRows,

//       data: rowData

//     });

//   });

//   await DatasetRow.insertMany(rowsBuffer);

// }

/* ================= PDF ================= */

else if (req.file.originalname.toLowerCase().endsWith(".pdf")) {

  const buffer = fs.readFileSync(filePath);

  const pdfData = await pdfParse(buffer);

  const text = (pdfData?.text || "").trim();

  if (!text) {
    return res.status(400).json({ message: "Empty PDF or unreadable text" });
  }

  const lines = text
    .split("\n")
    .map(l => l.trim())
    .filter(l => l !== "");

  columns = ["content"];

  stats["content"] = { sum: 0, min: Infinity, max: -Infinity };
  missing["content"] = 0;

  for (let i = 0; i < lines.length; i++) {

    const line = lines[i];

    const rowData = {
      content: line
    };

    totalRows++;

    // optional numeric stats (rare for PDF but safe)
    const num = Number(line);
    if (!isNaN(num)) {
      stats["content"].sum += num;
      stats["content"].min = Math.min(stats["content"].min, num);
      stats["content"].max = Math.max(stats["content"].max, num);
    }

    if (preview.length < 100) {
      preview.push(rowData);
    }

    rowsBuffer.push(rowData);
  }
}
/* ================= EXCEL ================= */

else if (
  req.file.originalname.toLowerCase().endsWith(".xlsx") ||
  req.file.originalname.toLowerCase().endsWith(".xls")
) {
try{
  const workbookReader =
    new ExcelJS.stream.xlsx.WorkbookReader(filePath);

  let isHeader = true;

  for await (const sheet of workbookReader) {

    for await (const row of sheet) {

      if (isHeader) {

        columns =
          row.values
            .slice(1)
            .map(String);

        columns.forEach((col) => {

          stats[col] = {

            sum: 0,

            min: Infinity,

            max: -Infinity

          };

          missing[col] = 0;

        });

        isHeader = false;

        continue;
      }

      totalRows++;

      const rowData = {};

      columns.forEach((col, i) => {

        rowData[col] =
          row.values[i + 1];

      });

      if (preview.length < 100) {

        preview.push(rowData);

      }

      rowsBuffer.push(rowData);

    }

  }

}catch (err) {

    console.log("❌ Excel parsing failed:", err.message);

    return res.status(400).json({
      message: "Invalid or corrupted Excel file. Please upload a valid .xlsx file"
    });

  }
}else {
  return res.status(400).json({
    message: "Unsupported file type for Excel parser"
  });
}

    /* ================= FINAL STATS ================= */
    columns.forEach((col) => {
  const values = rowsBuffer
  .map((r) => r[col])
    .filter((v) => v !== undefined && v !== "");
 // FORCE SENSOR TIME COLUMNS
  if (

    col.toLowerCase().includes("time") ||

    col.toLowerCase().includes("date") ||

    col.toLowerCase().includes("timestamp") ||

    col.toLowerCase() === "seconds"

  ) {

    dataTypes[col] = "DateTime";

  }

  else {
  dataTypes[col] = detectType(values);
  }
});

    const finalStats = {};

    columns.forEach((col) => {
      const values = rowsBuffer
        .map((r) => r[col])
        .filter((v) => v !== undefined && v !== "");

      const nums = values.map(Number).filter((v) => !isNaN(v));

      if (nums.length > 0) {
        finalStats[col] = computeStats(nums);
      } else {
        finalStats[col] = { count: values.length };
      }
    });

const dataset = await Dataset.create({

  name: req.file.originalname,
  type,                // ✅ A or B
  fileNumber,
  rows:
    loadType === "full"
      ? totalRows
      : loadedRows,

  columns,

  preview,

  statistics: finalStats,

  dataTypes,

  missingValues: missing,

  filePath,
expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000)
});

const chunkSize = 1000;
for (let i = 0; i < rowsBuffer.length; i += chunkSize) {
  const chunk = rowsBuffer.slice(i, i + chunkSize).map((row, index) => ({
    datasetId: dataset._id,
    rowIndex: i + index + 1,
    data: row
  }));
  await DatasetRow.insertMany(chunk);
}

res.json({

  _id: dataset._id,

  name: dataset.name,

  rows: dataset.rows,

  columns: dataset.columns,

  preview: dataset.preview,

  statistics: dataset.statistics,

  dataTypes: dataset.dataTypes,

  missingValues: dataset.missingValues

});

  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Upload failed" });
  }
});

app.post("/feature-formula",
  async (req, res) => {

    try {

      const {
        datasetId,
        formula,
        newColumn
      } = req.body;

      const rows =
        await DatasetRow.find({
          datasetId
        });

      for (const row of rows) {

        let expression =
          formula;

        Object.keys(row.data)
          .forEach((col) => {

            const value =
              Number(
                row.data[col]
              ) || 0;

            const regex =
              new RegExp(
                `\\b${col}\\b`,
                "g"
              );

            expression =
              expression.replace(
                regex,
                value
              );

          });

        let result = null;

        try {

          result = eval(
            expression
          );

        } catch {

          result = null;

        }

        row.data[newColumn] =
          result;

        await row.save();

      }

      res.json({
        success: true
      });

    } catch (err) {

      console.log(err);

      res.status(500).json({
        message:
          "Feature engineering failed"
      });

    }

  }
);
/* =========================
   POWER BI STATS API
========================= */
app.get("/datasets/:id/stats", async (req, res) => {
  try {
    const datasetId = new mongoose.Types.ObjectId(req.params.id);

    const data = await DatasetRow.aggregate([
      { $match: { datasetId } },
      { $project: { kv: { $objectToArray: "$data" } } },
      { $unwind: "$kv" },
      {
        $group: {
          _id: "$kv.k",
          values: { $push: "$kv.v" },
        },
      },
    ]);

    const result = {};

    data.forEach((col) => {
      const nums = col.values
        .map(Number)
        .filter((v) => !isNaN(v));

      if (!nums.length) return;

      result[col._id] = computeStats(nums);
    });

    res.json(result);
  } catch (err) {
    console.log(err);
    res.status(500).json({ error: "stats failed" });
  }
});

/* =========================
   DATASET LIST
========================= */
app.get("/datasets", async (req, res) => {
  try {

    const { type, fileNumber, search, sort = "latest" } = req.query;

    const filter = {
      expiresAt: null
    };

    // LEVEL 1: TYPE FILTER (A / B)
    if (type) {
      filter.type = type;
    }

    // LEVEL 2: FILE NUMBER FILTER (IMPORTANT FIX)
    if (fileNumber) {
  filter.fileNumber = fileNumber;
}

    // SEARCH FILTER (DO NOT OVERWRITE OTHER FILTERS)
    if (search) {
      filter.name = {
        $regex: search,
        $options: "i"
      };
    }

    let query = Dataset.find(filter).select("-password");

    // SORTING
    if (sort === "latest") {
      query = query.sort({ uploadedAt: -1 });
    }

    if (sort === "oldest") {
      query = query.sort({ uploadedAt: 1 });
    }

    if (sort === "fileNumber") {
      query = query.sort({ fileNumber: 1 });
    }

    const data = await query;

    res.json(data);

  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Filter failed" });
  }
});

app.get("/datasets/recent", async (req, res) => {
  const data = await Dataset.find({
    expiresAt: { $ne: null }
  }).select("-password").sort({ uploadedAt: -1 });

  res.json(data);
});
/* =========================
   SINGLE DATASET
========================= */
app.get("/datasets/:id", async (req, res) => {
  try {
    const dataset = await Dataset.findById(req.params.id).lean();
    if (!dataset) return res.status(404).json({ message: "Dataset not found" });

    if (dataset.isLocked) {
      const pwd = req.headers["x-dataset-password"] || req.query.password;
      if (pwd !== dataset.password) {
        return res.status(403).json({ error: "locked", message: "This dataset is locked. Enter password." });
      }
    }

    const rows = await DatasetRow.find({ datasetId: dataset._id })
      .limit(100)
      .lean();

    res.json({
      ...dataset,
      preview: rows.map((r) => r.data),
    });
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch dataset" });
  }
});

//====================================
//full dataset 
app.get("/datasets/:id/full", async (req, res) => {
  try {
    const dataset = await Dataset.findById(req.params.id).lean();
    if (!dataset) {
      return res.status(404).json({
        message: "Dataset not found"
      });
    }

    if (dataset.isLocked) {
      const pwd = req.headers["x-dataset-password"] || req.query.password;
      if (pwd !== dataset.password) {
        return res.status(403).json({ error: "locked", message: "This dataset is locked. Enter password." });
      }
    }

    const query = {
      datasetId: req.params.id
    };

    const rows = await DatasetRow.find(query).lean();

    res.json({
      ...dataset,
      data: rows.map(r => r.data)
    });

  } catch (err) {
    console.log(err);
    res.status(500).json({
      message: "Failed to load dataset"
    });
  }
});

/* =========================
   DELETE DATASET
========================= */
app.delete("/datasets/:id", async (req, res) => {
  try {
    const datasetId = req.params.id;
    const dataset = await Dataset.findById(datasetId);
    if (dataset && dataset.isLocked) {
      const pwd = req.headers["x-dataset-password"] || req.query.password;
      if (pwd !== dataset.password) {
        return res.status(403).json({ error: "locked", message: "This dataset is locked. Enter password." });
      }
    }
    
    // Also delete disk file
    if (dataset && dataset.filePath && fs.existsSync(dataset.filePath)) {
      try {
        fs.unlinkSync(dataset.filePath);
      } catch (e) {
        console.log("File deletion error:", e.message);
      }
    }

    await Dataset.findByIdAndDelete(datasetId);
    await DatasetRow.deleteMany({ datasetId });

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: "Delete failed" });
  }
});

/* =========================
   LOCK / UNLOCK / VERIFY APIS
========================= */
app.post("/datasets/:id/lock", async (req, res) => {
  try {
    const { password } = req.body;
    if (!password) {
      return res.status(400).json({ message: "Password is required" });
    }
    const dataset = await Dataset.findByIdAndUpdate(req.params.id, {
      isLocked: true,
      password: password
    }, { new: true });
    res.json({ success: true, isLocked: true });
  } catch (err) {
    res.status(500).json({ message: "Lock failed" });
  }
});

app.post("/datasets/:id/unlock", async (req, res) => {
  try {
    const { password } = req.body;
    const dataset = await Dataset.findById(req.params.id);
    if (!dataset) return res.status(404).json({ message: "Dataset not found" });
    
    if (dataset.password !== password) {
      return res.status(403).json({ message: "Incorrect password" });
    }
    
    dataset.isLocked = false;
    dataset.password = "";
    await dataset.save();
    
    res.json({ success: true, isLocked: false });
  } catch (err) {
    res.status(500).json({ message: "Unlock failed" });
  }
});

app.post("/datasets/:id/verify-lock", async (req, res) => {
  try {
    const { password } = req.body;
    const dataset = await Dataset.findById(req.params.id);
    if (!dataset) return res.status(404).json({ message: "Dataset not found" });
    
    if (dataset.isLocked && dataset.password !== password) {
      return res.status(403).json({ success: false, message: "Incorrect password" });
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: "Verification failed" });
  }
});


app.post("/save-cleaned", async (req, res) => {

  try {

    const { name, data, columns } = req.body;

    const dataset = await Dataset.create({
      name,
      rows: data.length,
      columns,
      preview: data.slice(0, 100),
      uploadedAt: new Date()
    });

    const chunkSize = 1000;

    for (let i = 0; i < data.length; i += chunkSize) {

      const chunk = data.slice(i, i + chunkSize);

      const rows = chunk.map((row, index) => ({
        datasetId: dataset._id,
        rowIndex: i + index + 1,
        data: row
      }));

      await DatasetRow.insertMany(rows);

    }

    res.json({ success: true });

  } catch (err) {
    console.log(err);
    res.status(500).json({ error: "Save failed" });
  }

});

/* =========================
   PAGINATED DATASET
========================= */

app.get("/datasets/:id/page", async (req, res) => {

  try {

    const datasetId =
      req.params.id;

    const page =
      parseInt(req.query.page) || 1;

    const limit =
      parseInt(req.query.limit) || 100;

    const skip =
      (page - 1) * limit;

    let dataset =
      await Dataset.findById(datasetId).lean();

    let query = {};

    let columns = [];

    let totalRows = 0;

    if (!dataset) {

      return res.status(404).json({
        message: "Dataset not found"
      });

    }

    query = {
      datasetId: dataset._id
    };

    columns =
      dataset.columns || [];

    totalRows =
      dataset.rows || 0;

    const rows =
      await DatasetRow.find(query)
        .skip(skip)
        .limit(limit)
        .lean();

    res.json({

      columns,

      rows:
        rows.map(r => r.data),

      totalRows,

      currentPage: page,

      totalPages:
        Math.ceil(totalRows / limit)

    });

  } catch (err) {

    console.log(err);

    res.status(500).json({
      message: "Pagination failed"
    });

  }

});
app.post(
  "/upload/headers",
  upload.single("file"),
  async (req, res) => {

    try {

      const filePath = req.file.path;

      let columns = [];

      const fileName =
        req.file.originalname.toLowerCase();

      /* ================= CSV ================= */

      if (fileName.endsWith(".csv")) {

        await new Promise((resolve, reject) => {

          fs.createReadStream(filePath)
            .pipe(csvParser())

            .on("headers", (headers) => {

              columns = headers;

              resolve();

            })

            .on("error", reject);

        });

      }

      /* ================= TXT ================= */

      else if (fileName.endsWith(".txt")) {

        const text =
          fs.readFileSync(filePath, "utf-8");

        const lines =
          text
            .split("\n")
            .map(l => l.trim())
            .filter(Boolean);

        if (lines.length === 0) {

          return res.status(400).json({
            message: "Empty TXT file"
          });

        }

        let delimiter =
          lines[0].includes(",")
            ? ","
            : /\s+/;

        columns =
          lines[0]
            .split(delimiter)
            .map(c => c.trim())
            .filter(Boolean);

      }

      /* ================= EXCEL ================= */

      else if (
        fileName.endsWith(".xlsx") ||
        fileName.endsWith(".xls")
      ) {

        const workbook =
          new ExcelJS.Workbook();

        await workbook.xlsx.readFile(filePath);

        const sheet =
          workbook.worksheets[0];

        columns =
          sheet.getRow(1)
            .values
            .slice(1);

      }

      else {

        return res.status(400).json({
          message: "Unsupported file type"
        });

      }

      fs.unlinkSync(filePath);

      res.json({ columns });

    } catch (err) {

      console.log(err);

      res.status(500).json({
        message: "Failed to read headers"
      });

    }

  }
);
/* =========================
   GRAPH DATA API
========================= */

app.get("/datasets/:id/graph", async (req, res) => {
  try {
    const datasetId = req.params.id;
    const query = {datasetId:
      new mongoose.Types.ObjectId(datasetId)
    };

    const rows = await DatasetRow.find(query)
      .sort({ rowIndex: 1 })
      .lean();

    res.json({
      rows: rows.map(r => r.data)
    });

  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Graph data failed" });
  }
});

//save to mongo 
app.post("/datasets/:id/permanent", async (req, res) => {
  try {
    const { type, fileNumber, name } = req.body;

    if (!type || fileNumber === undefined) {
      return res.status(400).json({
        message: "type and fileNumber are required"
      });
    }
      const safeFileNumber = String(fileNumber);
    const existing = await Dataset.findOne({ type,
      fileNumber: safeFileNumber });

    if (existing) {
      return res.status(400).json({
        message: "Dataset already exists"
      });
    }

    const dataset = await Dataset.findByIdAndUpdate(
      req.params.id,
      {
        type,
        fileNumber,
        name,
        expiresAt: null
      },
      {  returnDocument: "after" }
    );

    if (!dataset) {
      return res.status(404).json({ message: "Dataset not found" });
    }

    res.json({
      success: true,
      message: "Dataset saved permanently"
    });

  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Permanent save failed" });
  }
});

app.get("/datasets/fileNumbers", async (req, res) => {
  const { type } = req.query;

  const filter = {};
  if (type) filter.type = type;

  const data = await Dataset.find(filter).select("fileNumber name");

  res.json(data);
});

// NEW ENDPOINT: Generates a completely new version document from cleaned data state
app.post("/datasets/:id/version", async (req, res) => {
  try {
    const { type, fileNumber, name, cleanedData, cleanedColumns } = req.body;

    if (!type || fileNumber === undefined || !cleanedData || !Array.isArray(cleanedData)) {
      return res.status(400).json({
        message: "Missing parameters or cleaned data array"
      });
    }

    const safeFileNumber = String(fileNumber);
    const alreadyExists = await Dataset.findOne({ type, fileNumber: safeFileNumber });

    if (alreadyExists) {
      return res.status(400).json({ message: "Dataset version reference already exists" });
    }

    // 1. Read metadata parameters from original source to inherit fields safely
    const originalDoc = await Dataset.findById(req.params.id).lean();
    if (!originalDoc) {
      return res.status(404).json({ message: "Original source template not found" });
    }

    // 2. Instantiate a brand new independent master metadata block
    const newVersionDataset = await Dataset.create({
      name: name,
      type: type,
      fileNumber: safeFileNumber,
      rows: cleanedData.length,
      columns: cleanedColumns || originalDoc.columns,
      preview: cleanedData.slice(0, 100),
      statistics: originalDoc.statistics, // server-side upload generates these, cloned for structure
      dataTypes: originalDoc.dataTypes,
      missingValues: originalDoc.missingValues,
      filePath: originalDoc.filePath,
      expiresAt: null,
      isVersion: true,
      derivedFrom: req.params.id // Never expires because it's a confirmed saved action
    });

    // 3. Form and stream row documents targeting our new schema parent ID block
    const chunkSize = 1000;
    for (let i = 0; i < cleanedData.length; i += chunkSize) {
      const chunk = cleanedData.slice(i, i + chunkSize).map((row, index) => ({
        datasetId: newVersionDataset._id,
        rowIndex: i + index + 1,
        data: row
      }));
      await DatasetRow.insertMany(chunk);
    }

    res.json({
      success: true,
      message: "New independent dataset version written successfully",
      _id: newVersionDataset._id
    });

  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Version isolation pipeline failure" });
  }
});


// Background Cleanup Scheduler for Expired Datasets
const cleanupExpiredDatasets = async () => {
  try {
    const expired = await Dataset.find({
      expiresAt: { $ne: null, $lt: new Date() }
    });
    
    if (expired.length > 0) {
      console.log(`[Scheduler] Found ${expired.length} expired datasets. Cleaning up...`);
      for (const ds of expired) {
        if (ds.filePath && fs.existsSync(ds.filePath)) {
          try {
            fs.unlinkSync(ds.filePath);
            console.log(`[Scheduler] Deleted file: ${ds.filePath}`);
          } catch (e) {
            console.error(`[Scheduler] File deletion failed for ${ds.filePath}:`, e.message);
          }
        }
        await DatasetRow.deleteMany({ datasetId: ds._id });
        await Dataset.findByIdAndDelete(ds._id);
        console.log(`[Scheduler] Purged dataset from database: ${ds.name}`);
      }
    }
  } catch (err) {
    console.error("[Scheduler] Error in dataset cleanup job:", err);
  }
};

cleanupExpiredDatasets();
setInterval(cleanupExpiredDatasets, 60 * 60 * 1000);

app.listen(5000, () => {
  console.log("Server running on port 5000");
});
