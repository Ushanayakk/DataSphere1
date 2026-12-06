const mongoose = require("mongoose");
const DatasetSchema = new mongoose.Schema({
  name: String,

  uploadedAt: {
    type: Date,
    default: Date.now,
  },

  expiresAt: {
    type: Date,
    default: null
  },

  type: {
    type: String,
    enum: ["A", "B"],
    required: false
  },

  fileNumber: {
    type: String,
    required: false
  },

  rows: Number,
  columns: [String],

  preview: {
    type: [Object],
    default: []
  },

  filePath: String,

  statistics: Object,
  dataTypes: Object,
  missingValues: Object,
  isVersion: {
    type: Boolean,
    default: false
  },
  derivedFrom: {
    type: String,
    default: null
  },
  isLocked: {
    type: Boolean,
    default: false
  },
  password: {
    type: String,
    default: ""
  }
});

// TTL
DatasetSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0 }
);

module.exports = mongoose.model("Dataset", DatasetSchema);