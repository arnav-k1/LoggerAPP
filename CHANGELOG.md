# Changelog

All notable changes to this project. Newest entries at the top.

## 2026-07-18 — Initial build

First working version of the Sensory Memory Log.

- Backend: Express server, JSON-file data layer (`server/db.js`) instead of a
  database — better-sqlite3 was tried first but failed to install (no
  Visual Studio C++ build tools on this machine); a dependency-free JSON
  store is simpler for a single-user app anyway.
- API: full CRUD for memories, plus per-sense sub-routes:
  - `sight`/`sound` accept file uploads (multer, disk storage under
    `uploads/`)
  - `smell`/`taste`/`touch` accept structured text (description + 1-5
    intensity + optional tag)
  - Deleting a memory cleans up any files it owned.
- Frontend: no build step — plain HTML/CSS/JS, `<template>` tags cloned by
  `public/js/app.js`, hash-based routing (`#/`, `#/new`, `#/memory/:id`,
  `#/memory/:id/edit`).
- Sound entries can be uploaded as a file *or* recorded live from the
  microphone (`public/js/recorder.js`, MediaRecorder API).
- List view supports free-text search and filtering by which senses have
  entries.
- Fixed during testing (via an automated Playwright pass):
  - Sticky top bar could intercept clicks on far-scrolled elements —
    added `scroll-padding-top` on `html`.
  - `.remove-btn` on text-sense entries (smell/taste/touch) was inheriting
    `position: absolute` meant for photo thumbnails, with no positioned
    ancestor to anchor to — it rendered near the top of the page instead of
    inline in its row. Fixed with a `.text-entry .remove-btn` override.
- Used multer 2.x instead of 1.x (1.x has published vulnerabilities that
  are patched in 2.x).
