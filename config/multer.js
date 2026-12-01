import multer from "multer";
import { ValidationError } from "../helperFunctions/apiError.js";
import path from "path";

const MB = 1024 * 1024;
const ALLOWED_MIME_TYPES = ["text/csv"];

const upload = multer({
  dest: "uploads/",
  limits: {
    fileSize: 20 * MB,
  },
  fileFilter: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();

    if (extension !== ".csv") {
      return cb(new ValidationError("Only CSV files are allowed"));
    }

    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      return cb(new ValidationError("Invalid MIME type"));
    }

    if (file.originalname.length > 255) {
      return cb(new ValidationError("Filename is too long"));
    }

    cb(null, true);
  },
});

export { upload };
