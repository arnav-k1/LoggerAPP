// Tiny JSON-file "database". No native modules, no build step -- just read/write
// a JSON file on disk. This app is single-user and low-traffic, so synchronous
// fs calls are fine and keep the read-modify-write cycle simple (no interleaving
// between requests since sync calls block the event loop for their duration).
"use strict";

const fs = require("fs");
const path = require("path");
const { nanoid } = require("nanoid");

const DATA_DIR = path.join(__dirname, "..", "data");
const DATA_FILE = path.join(DATA_DIR, "memories.json");

const SENSE_TYPES = ["sight", "sound", "smell", "taste", "touch"];

function ensureDataFile() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify({ memories: [] }, null, 2));
  }
}

function readData() {
  ensureDataFile();
  const raw = fs.readFileSync(DATA_FILE, "utf-8");
  try {
    return JSON.parse(raw);
  } catch (err) {
    // Corrupt file shouldn't crash the whole app -- start fresh but keep the
    // broken file around (renamed) so nothing is silently destroyed.
    const backupPath = `${DATA_FILE}.corrupt-${Date.now()}`;
    fs.copyFileSync(DATA_FILE, backupPath);
    return { memories: [] };
  }
}

function writeData(data) {
  ensureDataFile();
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

function emptySenses() {
  const senses = {};
  for (const s of SENSE_TYPES) senses[s] = [];
  return senses;
}

function listMemories() {
  const data = readData();
  // Newest first by date, falling back to createdAt.
  return [...data.memories].sort((a, b) => {
    const dateA = a.date || a.createdAt;
    const dateB = b.date || b.createdAt;
    return dateB.localeCompare(dateA);
  });
}

function getMemory(id) {
  const data = readData();
  return data.memories.find((m) => m.id === id) || null;
}

function createMemory({ title, date, location, notes, tags }) {
  const data = readData();
  const now = new Date().toISOString();
  const memory = {
    id: nanoid(10),
    title: title || "Untitled memory",
    date: date || now.slice(0, 10),
    location: location || "",
    notes: notes || "",
    tags: Array.isArray(tags) ? tags : [],
    senses: emptySenses(),
    createdAt: now,
    updatedAt: now,
  };
  data.memories.push(memory);
  writeData(data);
  return memory;
}

function updateMemory(id, fields) {
  const data = readData();
  const memory = data.memories.find((m) => m.id === id);
  if (!memory) return null;
  const allowed = ["title", "date", "location", "notes", "tags"];
  for (const key of allowed) {
    if (fields[key] !== undefined) memory[key] = fields[key];
  }
  memory.updatedAt = new Date().toISOString();
  writeData(data);
  return memory;
}

function deleteMemory(id) {
  const data = readData();
  const idx = data.memories.findIndex((m) => m.id === id);
  if (idx === -1) return null;
  const [removed] = data.memories.splice(idx, 1);
  writeData(data);
  return removed;
}

// Media senses (sight/sound) store an uploaded file's name alongside a caption.
function addMediaEntry(memoryId, senseType, { filename, originalName, caption }) {
  const data = readData();
  const memory = data.memories.find((m) => m.id === memoryId);
  if (!memory) return null;
  const entry = {
    id: nanoid(8),
    filename,
    originalName: originalName || filename,
    caption: caption || "",
    createdAt: new Date().toISOString(),
  };
  memory.senses[senseType].push(entry);
  memory.updatedAt = entry.createdAt;
  writeData(data);
  return entry;
}

// Text senses (smell/taste/touch) are description + intensity (1-5) + a short tag.
function addTextEntry(memoryId, senseType, { description, intensity, tag }) {
  const data = readData();
  const memory = data.memories.find((m) => m.id === memoryId);
  if (!memory) return null;
  const entry = {
    id: nanoid(8),
    description: description || "",
    intensity: clampIntensity(intensity),
    tag: tag || "",
    createdAt: new Date().toISOString(),
  };
  memory.senses[senseType].push(entry);
  memory.updatedAt = entry.createdAt;
  writeData(data);
  return entry;
}

function updateTextEntry(memoryId, senseType, entryId, { description, intensity, tag }) {
  const data = readData();
  const memory = data.memories.find((m) => m.id === memoryId);
  if (!memory) return null;
  const entry = memory.senses[senseType].find((e) => e.id === entryId);
  if (!entry) return null;
  if (description !== undefined) entry.description = description;
  if (intensity !== undefined) entry.intensity = clampIntensity(intensity);
  if (tag !== undefined) entry.tag = tag;
  memory.updatedAt = new Date().toISOString();
  writeData(data);
  return entry;
}

function removeSenseEntry(memoryId, senseType, entryId) {
  const data = readData();
  const memory = data.memories.find((m) => m.id === memoryId);
  if (!memory) return null;
  const list = memory.senses[senseType];
  const idx = list.findIndex((e) => e.id === entryId);
  if (idx === -1) return null;
  const [removed] = list.splice(idx, 1);
  memory.updatedAt = new Date().toISOString();
  writeData(data);
  return removed;
}

function clampIntensity(value) {
  const n = Number(value);
  if (Number.isNaN(n)) return 3;
  return Math.min(5, Math.max(1, Math.round(n)));
}

module.exports = {
  SENSE_TYPES,
  listMemories,
  getMemory,
  createMemory,
  updateMemory,
  deleteMemory,
  addMediaEntry,
  addTextEntry,
  updateTextEntry,
  removeSenseEntry,
};
