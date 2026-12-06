function applyMean(data, cols) {

  cols.forEach(col => {

    const values = data
      .map(r => Number(r[col]))
      .filter(v => !isNaN(v));

    const mean =
      values.reduce((a, b) => a + b, 0) / values.length;

    data = data.map(row => ({
      ...row,
      [col]:
        row[col] === null ||
        row[col] === "" ||
        row[col] === undefined
          ? mean
          : row[col]
    }));

  });

  return data;
}

function applyMedian(data, cols) {

  cols.forEach(col => {

    const values = data
      .map(r => Number(r[col]))
      .filter(v => !isNaN(v))
      .sort((a, b) => a - b);

    const median =
      values[Math.floor(values.length / 2)];

    data = data.map(row => ({
      ...row,
      [col]:
        row[col] === null ||
        row[col] === "" ||
        row[col] === undefined
          ? median
          : row[col]
    }));

  });

  return data;
}

function applyMode(data, cols) {

  cols.forEach(col => {

    const freq = {};

    data.forEach(row => {
      const v = row[col];
      if (v !== null && v !== "" && v !== undefined) {
        freq[v] = (freq[v] || 0) + 1;
      }
    });

    const mode =
      Object.keys(freq).reduce((a, b) =>
        freq[a] > freq[b] ? a : b
      );

    data = data.map(row => ({
      ...row,
      [col]:
        row[col] === null ||
        row[col] === "" ||
        row[col] === undefined
          ? mode
          : row[col]
    }));

  });

  return data;
}

function removeDuplicateRows(data) {

  const seen = new Set();

  return data.filter(row => {

    const key = JSON.stringify(row);

    if (seen.has(key)) return false;

    seen.add(key);

    return true;
  });
}

function removeNullRows(data, cols) {

  return data.filter(row =>
    cols.every(col =>
      row[col] !== null &&
      row[col] !== "" &&
      row[col] !== undefined
    )
  );
}

function dropColumn(data, cols) {

  const newCols = cols;

  return data.map(row => {

    const newRow = {};

    Object.keys(row).forEach(k => {
      if (!newCols.includes(k)) {
        newRow[k] = row[k];
      }
    });

    return newRow;
  });
}

function renameColumn(data, oldCol, newCol) {

  return data.map(row => {

    const newRow = {};

    Object.keys(row).forEach(k => {

      if (k === oldCol) {
        newRow[newCol] = row[k];
      } else {
        newRow[k] = row[k];
      }

    });

    return newRow;
  });
}

function convertDatatype(data, col, type) {

  return data.map(row => {

    let value = row[col];

    if (type === "int") {
      value = parseInt(value);
      if (isNaN(value)) value = null;
    }

    if (type === "float") {
      value = parseFloat(value);
      if (isNaN(value)) value = null;
    }

    if (type === "string") {
      value = String(value);
    }

    return {
      ...row,
      [col]: value
    };
  });
}

function featureEngineering(data, extra) {

  const { col1, col2, operation, newColumn } = extra;

  return data.map(row => {

    const a = Number(row[col1]);
    const b = Number(row[col2]);

    let result = 0;

    if (operation === "+") result = a + b;
    if (operation === "-") result = a - b;
    if (operation === "*") result = a * b;
    if (operation === "/") result = b !== 0 ? a / b : 0;

    return {
      ...row,
      [newColumn]: result
    };
  });
}

module.exports = {
  applyMean,
  applyMedian,
  removeDuplicateRows,
  removeNullRows
};

//THEN IMPORT IN server.js
const {
  applyMean,
  applyMedian,
  removeDuplicateRows,
  removeNullRows
} = require("./services/cleanOperations");