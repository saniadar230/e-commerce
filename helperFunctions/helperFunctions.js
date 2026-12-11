import { ValidationError } from "./apiError.js";

export const removeResponseFields = (data) => {
  let newUpdatedArr = [];

  if (typeof data === "object" && data !== null && !Array.isArray(data)) {
    newUpdatedArr.push(data);
  } else {
    newUpdatedArr = data;
  }

  const fieldsToRemove = [
    "is_deleted",
    "deleted_at",
    "deleted_by",
    "created_at",
    "created_by",
    "updated_at",
    "updated_by",
  ];

  if (Array.isArray(newUpdatedArr)) {
    for (let i = 0; i < newUpdatedArr.length; i++) {
      for (let j = 0; j < fieldsToRemove.length; j++) {
        delete newUpdatedArr[i][fieldsToRemove[j]];
      }
    }
  }

  return data;
};

export const validateCsvHeaders = (content, allowedHeaders) => {
  let headersString = "";

  for (let i = 0; i < content.length; i++) {
    if (content[i] === "\n") {
      headersString = content.slice(0, i);
      break;
    }
  }

  const currentHeaders = headersString.split(",").map((h) => h.trim());

  // check for unexpected headers
  for (const header of currentHeaders) {
    if (!allowedHeaders.includes(header)) {
      throw new ValidationError(`Unexpected CSV header: ${header}`);
    }
  }

  // check for required headers
  for (const header of allowedHeaders) {
    if (!currentHeaders.includes(header)) {
      throw new ValidationError(`Missing required header: ${header}`);
    }
  }

  // check for duplicate headers
  const uniqueHeaders = new Set(currentHeaders);
  if (uniqueHeaders.size !== currentHeaders.length) {
    throw new ValidationError("Duplicate CSV headers are not allowed.");
  }

  // check for empty headers
  if (currentHeaders.some((header) => header === "")) {
    throw new ValidationError("CSV contains empty headers.");
  }
};

export const validateRowValues = (content, schema) => {
  const rowStrings = [];

  let start = 0;

  for (let i = 0; i < content.length; i++) {
    if (content[i] === "\n") {
      rowStrings.push(content.slice(start, i));
      start = i + 1;
    }
  }

  // last row in the csv since it is missed due to having no newline(\n)
  if (start < content.length) {
    rowStrings.push(content.slice(start));
  }

  // Extract headers
  const headers = rowStrings[0].split(",").map((header) => header.trim());

  const rows = [];

  // Validate each row
  for (let i = 1; i < rowStrings.length; i++) {
    // skip blank lines
    if (rowStrings[i].trim() === "") continue;

    // trim every value
    const row = rowStrings[i].split(",").map((cell) => cell.trim());

    // Convert row into an object
    const rowData = {};

    for (let j = 0; j < headers.length; j++) {
      // headers[j] is the column name, row[j] is the cell in that column
      rowData[headers[j]] = row[j];
    }

    // Validate object against Joi schema
    const { error, value } = schema.validate(rowData);

    if (error) {
      throw new ValidationError(`Row ${i + 1}: ${error.details[0].message}`);
    }

    rows.push({ ...value, line: i + 1 });
  }

  return rows;
};
