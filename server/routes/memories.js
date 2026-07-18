// All /api/memories routes: CRUD for memories themselves, plus per-sense
// sub-routes for adding/removing entries under sight/sound/smell/taste/touch.
"use strict";

const express = require("express");
const fs = require("fs");
const path = require("path");
const multer = require("multer");
const { nanoid } = require("nanoid");
const db = require("../db");

const router = express.Router();

const UPLOAD_ROOT = path.join(__dirname, "..", "..", "uploads");
const MEDIA_SENSES = ["sight", "sound"]; // senses backed by an uploaded file
const TEXT_SENSES = ["smell", "taste", "touch"]; // senses backed by description only

// --- Multer storage: photos and audio land in separate subfolders, each file
// gets a random name so uploads never collide or leak the original filename. ---
function storageFor(subfolder) {
  return multer.diskStorage({
    destination: (req, file, cb) => {
      const dir = path.join(UPLOAD_ROOT, subfolder);
      fs.mkdirSync(dir, { recursive: true });
      cb(null, dir);
    },
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname) || "";
      cb(null, `${nanoid(12)}${ext}`);
    },
  });
}

const uploadPhoto = multer({
  storage: storageFor("photos"),
  limits: { fileSize: 15 * 1024 * 1024 }, // 15MB
  fileFilter: (req, file, cb) => {
    cb(null, file.mimetype.startsWith("image/"));
  },
});

const uploadAudio = multer({
  storage: storageFor("audio"),
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB
  fileFilter: (req, file, cb) => {
    cb(null, file.mimetype.startsWith("audio/") || file.mimetype.startsWith("video/webm"));
  },
});

function notFound(res, what) {
  return res.status(404).json({ error: `${what} not found` });
}

// ---------- Memory CRUD ----------

router.get("/", (req, res) => {
  res.json(db.listMemories());
});

router.post("/", (req, res) => {
  const { title, date, location, notes, tags } = req.body;
  const memory = db.createMemory({ title, date, location, notes, tags });
  res.status(201).json(memory);
});

router.get("/:id", (req, res) => {
  const memory = db.getMemory(req.params.id);
  if (!memory) return notFound(res, "Memory");
  res.json(memory);
});

router.put("/:id", (req, res) => {
  const memory = db.updateMemory(req.params.id, req.body);
  if (!memory) return notFound(res, "Memory");
  res.json(memory);
});

router.delete("/:id", (req, res) => {
  const memory = db.deleteMemory(req.params.id);
  if (!memory) return notFound(res, "Memory");
  // Clean up any files this memory owned so uploads/ doesn't accumulate orphans.
  for (const sense of MEDIA_SENSES) {
    for (const entry of memory.senses[sense] || []) {
      const filePath = path.join(UPLOAD_ROOT, sense === "sight" ? "photos" : "audio", entry.filename);
      fs.unlink(filePath, () => {}); // best-effort; ignore missing files
    }
  }
  res.json({ ok: true });
});

// ---------- Media senses: sight (photos), sound (audio) ----------

router.post("/:id/sight", uploadPhoto.single("file"), (req, res) => {
  if (!db.getMemory(req.params.id)) return notFound(res, "Memory");
  if (!req.file) return res.status(400).json({ error: "No image file uploaded" });
  const entry = db.addMediaEntry(req.params.id, "sight", {
    filename: req.file.filename,
    originalName: req.file.originalname,
    caption: req.body.caption,
  });
  res.status(201).json(entry);
});

router.post("/:id/sound", uploadAudio.single("file"), (req, res) => {
  if (!db.getMemory(req.params.id)) return notFound(res, "Memory");
  if (!req.file) return res.status(400).json({ error: "No audio file uploaded" });
  const entry = db.addMediaEntry(req.params.id, "sound", {
    filename: req.file.filename,
    originalName: req.file.originalname,
    caption: req.body.caption,
  });
  res.status(201).json(entry);
});

for (const sense of MEDIA_SENSES) {
  router.delete(`/:id/${sense}/:entryId`, (req, res) => {
    const memory = db.getMemory(req.params.id);
    if (!memory) return notFound(res, "Memory");
    const removed = db.removeSenseEntry(req.params.id, sense, req.params.entryId);
    if (!removed) return notFound(res, "Entry");
    const subfolder = sense === "sight" ? "photos" : "audio";
    fs.unlink(path.join(UPLOAD_ROOT, subfolder, removed.filename), () => {});
    res.json({ ok: true });
  });
}

// ---------- Text senses: smell, taste, touch ----------

for (const sense of TEXT_SENSES) {
  router.post(`/:id/${sense}`, (req, res) => {
    if (!db.getMemory(req.params.id)) return notFound(res, "Memory");
    const { description, intensity, tag } = req.body;
    if (!description || !description.trim()) {
      return res.status(400).json({ error: "Description is required" });
    }
    const entry = db.addTextEntry(req.params.id, sense, { description, intensity, tag });
    res.status(201).json(entry);
  });

  router.put(`/:id/${sense}/:entryId`, (req, res) => {
    if (!db.getMemory(req.params.id)) return notFound(res, "Memory");
    const { description, intensity, tag } = req.body;
    const entry = db.updateTextEntry(req.params.id, sense, req.params.entryId, {
      description,
      intensity,
      tag,
    });
    if (!entry) return notFound(res, "Entry");
    res.json(entry);
  });

  router.delete(`/:id/${sense}/:entryId`, (req, res) => {
    if (!db.getMemory(req.params.id)) return notFound(res, "Memory");
    const removed = db.removeSenseEntry(req.params.id, sense, req.params.entryId);
    if (!removed) return notFound(res, "Entry");
    res.json({ ok: true });
  });
}

module.exports = router;
