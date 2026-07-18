// Entry point: wires up static file serving, JSON body parsing, the /api
// routes, and starts listening. Run with `npm start` (or `npm run dev` to
// auto-restart on file changes).
"use strict";

const express = require("express");
const path = require("path");
const memoriesRouter = require("./routes/memories");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve the frontend (plain HTML/CSS/JS, no build step).
app.use(express.static(path.join(__dirname, "..", "public")));

// Serve uploaded photos/audio directly so <img>/<audio> tags can hit them by URL.
app.use("/uploads", express.static(path.join(__dirname, "..", "uploads")));

app.use("/api/memories", memoriesRouter);

// Multer/generic error handler -- keeps upload failures (bad file type, too
// large, etc.) from crashing the process and returns them as JSON.
app.use((err, req, res, next) => {
  console.error(err);
  res.status(400).json({ error: err.message || "Something went wrong" });
});

app.listen(PORT, () => {
  console.log(`Sensory Memory Log running at http://localhost:${PORT}`);
});
