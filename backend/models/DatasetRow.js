const mongoose =
  require("mongoose");

const DatasetRowSchema =
  new mongoose.Schema({

    // =========================
    // MAIN DATASET
    // =========================

    datasetId: {
      type:
        mongoose.Schema.Types.ObjectId,

      ref: "Dataset",

      required: true
    },

    // =========================
    // ROW POSITION
    // =========================

    rowIndex: Number,

    // =========================
    // ACTUAL ROW DATA
    // =========================

    data: Object

  });

module.exports =
  mongoose.model(
    "DatasetRow",
    DatasetRowSchema
  );
