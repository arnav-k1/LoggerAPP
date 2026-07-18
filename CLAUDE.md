# CLAUDE.md — context for picking this project back up

This file exists so that after a chat autocompacts (or in a fresh session),
Claude can read this one file and understand the project without re-deriving
everything from scratch. Keep it updated as the project evolves — if you
(Claude) make a structural change, update this doc in the same session.

## What this app is

**Sensory Memory Log.** The user's idea: memories aren't just photos — a
moment also has a smell, a sound, a taste, a feel. This app lets you log a
"memory" (a beach day, a dinner, whatever) and attach entries to it across
five senses: sight, sound, smell, taste, touch. Sight and sound are actual
media (photo upload, audio upload/mic recording). Smell/taste/touch can't be
captured as files, so they're structured text: a short description, an
optional one-word tag, and a 1–5 intensity slider.

Design principle the user asked for explicitly: **creative freedom** — a
memory can have any number of entries in any sense, added or removed freely.
Nothing is required beyond a title. Don't add rigid schemas or force every
sense to be filled in.

## Current status (as of 2026-07-18)

Fully working first version. Built, tested end-to-end with an automated
browser pass (Playwright), two real bugs found and fixed (see CHANGELOG.md),
and pushed to GitHub at https://github.com/arnav-k1/LoggerAPP.

Nothing is half-finished. If you're picking this up cold: `npm install &&
npm start`, then http://localhost:3000, and everything in the README should
just work.

## Architecture, in one pass

- **No build step, anywhere.** Frontend is plain HTML/CSS/JS served
  statically by Express. Backend is plain Node/Express. `npm start` is the
  entire deploy story.
- **No database.** `server/db.js` is a hand-rolled JSON-file store
  (`data/memories.json`). Reads/writes are synchronous (`fs.readFileSync` /
  `writeFileSync`) — fine for a single-user, low-traffic app, and it means
  there's no risk of two requests interleaving a read-modify-write (Node's
  single-threaded event loop won't preempt a sync call).
  - **Why not SQLite:** `better-sqlite3` was the first choice but failed to
    `npm install` on this machine — it needs native compilation via
    node-gyp, and there's no Visual Studio C++ build tools installed. Rather
    than fight the toolchain, switched to JSON. If you ever add build tools
    and want real SQLite, `server/db.js` is the *only* file that would need
    to change — routes call its exported functions, not raw file I/O.
- **Uploads** go to `uploads/photos/` and `uploads/audio/` with randomly
  generated filenames (multer diskStorage). The JSON store only keeps the
  filename + original name + caption, not the file itself.
- **Frontend rendering:** `public/index.html` has a pile of `<template>`
  tags (one per view/component). `public/js/app.js` is a tiny hash router
  (`route()` function, no library) that clones the right template into
  `#app` and wires up event listeners. `public/js/api.js` is a thin fetch()
  wrapper. `public/js/recorder.js` wraps `MediaRecorder` for the mic-record
  button on the Sound section.

## Data model

One JSON file, shape:

```json
{
  "memories": [
    {
      "id": "abc1234567",
      "title": "Beach sunset",
      "date": "2026-07-18",
      "location": "Galveston, TX",
      "notes": "free text",
      "tags": ["beach", "summer"],
      "senses": {
        "sight": [{ "id": "...", "filename": "...", "originalName": "...", "caption": "...", "createdAt": "..." }],
        "sound": [ /* same shape as sight */ ],
        "smell": [{ "id": "...", "description": "...", "intensity": 4, "tag": "salty", "createdAt": "..." }],
        "taste": [ /* same shape as smell */ ],
        "touch": [ /* same shape as smell */ ]
      },
      "createdAt": "...",
      "updatedAt": "..."
    }
  ]
}
```

## API routes (all under `/api/memories`, see `server/routes/memories.js`)

- `GET /` — list all memories
- `POST /` — create `{title, date, location, notes, tags}`
- `GET /:id`, `PUT /:id`, `DELETE /:id` — read/update/delete a memory
  (delete also removes any files it owned)
- `POST /:id/sight` and `POST /:id/sound` — multipart upload, field `file`
  (+ optional `caption`)
- `DELETE /:id/sight/:entryId` / `.../sound/:entryId` — remove one media
  entry + its file
- `POST /:id/smell` / `taste` / `touch` — JSON `{description, intensity, tag}`
- `PUT` and `DELETE` on the same `/:id/<sense>/:entryId` paths for text senses

## Known quirks / gotchas worth remembering

- **git-bash + curl on this Windows machine:** `curl -F file=@/c/path/...`
  (POSIX-style path) fails with "Failed to open/read local data from file" —
  had to use a Windows-style path (`C:/Users/...`) instead. Not an app bug,
  just a curl/git-bash interaction on this machine.
- **`.remove-btn` CSS is shared** between photo/audio thumbnails (where it's
  `position: absolute` to float over a small image) and text-sense entries
  (smell/taste/touch rows). `.text-entry .remove-btn` overrides it back to
  `position: static` — if you add a new place that reuses `.remove-btn`,
  check whether it needs a similar override or a `position: relative`
  ancestor.
- **Sticky topbar** (`position: sticky; top: 0`) can intercept clicks on
  anything that gets scrolled to the very top of the page. `html { scroll-padding-top: 80px }` guards against this generally.
- No auth, no HTTPS, no rate limiting — intentional, this is a local
  single-user tool, not something to expose on the open internet.

## How to verify changes still work

There's no permanent test suite (deliberately kept minimal for a personal
project), but here's the manual/scripted check used during the initial
build — reuse this pattern rather than reinventing it:

1. Start the server: `npm start` (or `node server/index.js`).
2. Backend smoke test via curl: create a memory, add one entry per sense
   (upload a real small PNG for sight, any small file for sound with the
   right mimetype), confirm `GET /api/memories/:id` reflects everything,
   then delete the memory and confirm the uploaded files are gone from
   `uploads/`.
3. Browser smoke test: a Playwright script was used (not committed — it was
   scratch tooling) that drives the full flow: create memory → upload photo
   → add smell/taste/touch entries → verify list card shows sense icons →
   search/filter → delete an entry → delete the memory → confirm empty
   state. If you need to redo this, `npm install playwright` in a scratch
   dir (not this repo) and `npx playwright install chromium`, since adding
   Playwright as a project dependency would defeat the "no build step" goal.
4. Reset test data before committing: `data/memories.json` and
   `uploads/photos|audio/*` are gitignored, so leftover test memories won't
   get committed — but wipe them locally anyway so `npm start` on a fresh
   clone looks empty, not full of test junk.

## Extending

See the "Extending it" section of README.md — the short version is:
new sense types register in `SENSE_TYPES` (`server/db.js`) and
`SENSE_META`/`SENSE_ORDER` (`public/js/app.js`); storage backend swaps
live entirely inside `server/db.js`.
