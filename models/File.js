const mongoose = require("mongoose");

const fileSchema = new mongoose.Schema({
  fileId: String,
  uniqueId: String,
  uploadedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model("File", fileSchema);