# Sensory Memory Log

A little web app for logging memories through every sense — not just a photo,
but what a moment looked, sounded, smelled, tasted, and felt like.

Each memory has a title, date, and location, plus five sense "channels" you
can add to freely:

- **Sight** — upload photos
- **Sound** — upload an audio clip, or record straight from your mic
- **Smell** — a short description, an optional tag, and an intensity (1–5)
- **Taste** — same as smell
- **Touch** — same as smell

You can add or remove as many entries per sense as you want, edit the memory's
core details, or delete the whole thing. Nothing is fixed-shape — a memory
can have five photos and no smell notes, or three smell notes and no photos.

## Stack

Deliberately low-tech so it's easy to poke at and extend:

- **Backend:** Node.js + Express. No database server — memory metadata lives
  in a single JSON file (`data/memories.json`), read/written synchronously.
  Uploaded photos/audio are just files on disk under `uploads/`.
- **Frontend:** Plain HTML/CSS/JS, no build step, no framework. `<template>`
  tags in `index.html` get cloned and filled in by `public/js/app.js`.

See [CLAUDE.md](CLAUDE.md) for a fuller architecture walkthrough (written so
an AI assistant — or you, six months from now — can get oriented fast).

## Running it

```bash
npm install
npm start
```

Then open http://localhost:3000. Use `npm run dev` instead if you want the
server to restart automatically when you edit files.

No environment variables or setup required — the `data/` and `uploads/`
folders are created automatically on first run.

## Project layout

```
server/
  index.js          Express app setup, static file serving
  db.js              JSON-file data layer (all reads/writes go through here)
  routes/memories.js  All /api/memories routes
public/
  index.html         Page shell + <template> blocks for each view
  css/styles.css     Styling (one accent color per sense)
  js/api.js          fetch() wrappers for the backend
  js/recorder.js     MediaRecorder wrapper for in-browser mic recording
  js/app.js          Hash router + rendering logic
data/                memories.json lives here (gitignored)
uploads/
  photos/            uploaded sight images (gitignored)
  audio/              uploaded/recorded sound clips (gitignored)
```

## Extending it

A few natural next steps if you want to keep building:

- More senses aren't hardcoded anywhere special — `SENSE_TYPES` in
  `server/db.js` and `SENSE_META`/`SENSE_ORDER` in `public/js/app.js` are the
  two places a new sense type would need to be registered.
- Swapping the JSON file for a real database later just means rewriting
  `server/db.js` — nothing else touches storage directly.
- There's no auth — it's built for one person's local use. Don't put it on
  the open internet as-is.

## Changes

See [CHANGELOG.md](CHANGELOG.md).
