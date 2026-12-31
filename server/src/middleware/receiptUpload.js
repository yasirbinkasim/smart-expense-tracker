import multer from "multer";
import AppError from "../utils/AppError.js";

const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);

const receiptUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 }, // phone photos of receipts are bigger than avatars
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME.has(file.mimetype)) return cb(null, true);
    cb(new AppError("Only JPEG, PNG or WebP images are allowed", 415));
  },
});

export default receiptUpload;
