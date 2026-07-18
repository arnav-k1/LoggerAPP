// App entry point: a tiny hash router + render functions. No framework/build
// step on purpose -- everything here is plain DOM manipulation using the
// <template> tags declared in index.html, so it's easy to poke at in devtools
// or extend later without a compile step.

const SENSE_META = {
  sight: { icon: "👁️", label: "Sight", kind: "media", accept: "image/*", capture: "environment" },
  sound: { icon: "👂", label: "Sound", kind: "media", accept: "audio/*" },
  smell: { icon: "👃", label: "Smell", kind: "text" },
  taste: { icon: "👅", label: "Taste", kind: "text" },
  touch: { icon: "✋", label: "Touch", kind: "text" },
};
const SENSE_ORDER = ["sight", "sound", "smell", "taste", "touch"];

const app = document.getElementById("app");
let memoriesCache = []; // last list fetched, reused for client-side search/filter

// ---------- Routing ----------

function route() {
  const hash = location.hash || "#/";
  const newMatch = hash.match(/^#\/new$/);
  const editMatch = hash.match(/^#\/memory\/([^/]+)\/edit$/);
  const detailMatch = hash.match(/^#\/memory\/([^/]+)$/);

  if (newMatch) return renderForm(null);
  if (editMatch) return renderForm(editMatch[1]);
  if (detailMatch) return renderDetail(detailMatch[1]);
  return renderList();
}

window.addEventListener("hashchange", route);
window.addEventListener("DOMContentLoaded", route);

function mount(templateId) {
  const tpl = document.getElementById(templateId);
  const node = tpl.content.cloneNode(true);
  app.innerHTML = "";
  app.appendChild(node);
}

// ---------- List view ----------

async function renderList() {
  mount("tpl-list");
  const grid = document.getElementById("memory-grid");
  const emptyState = document.getElementById("empty-state");
  const searchInput = document.getElementById("search-input");
  const senseFilter = document.getElementById("sense-filter");

  try {
    memoriesCache = await Api.listMemories();
  } catch (err) {
    grid.innerHTML = `<p class="error-text">Couldn't load memories: ${escapeHtml(err.message)}</p>`;
    return;
  }

  function applyFilters() {
    const q = searchInput.value.trim().toLowerCase();
    const sense = senseFilter.value;
    const filtered = memoriesCache.filter((m) => {
      const matchesQuery =
        !q ||
        m.title.toLowerCase().includes(q) ||
        (m.notes || "").toLowerCase().includes(q) ||
        (m.location || "").toLowerCase().includes(q) ||
        (m.tags || []).some((t) => t.toLowerCase().includes(q));
      const matchesSense = !sense || (m.senses[sense] && m.senses[sense].length > 0);
      return matchesQuery && matchesSense;
    });
    renderCards(filtered, grid);
    emptyState.hidden = memoriesCache.length > 0;
  }

  searchInput.addEventListener("input", applyFilters);
  senseFilter.addEventListener("change", applyFilters);
  applyFilters();
}

function renderCards(memories, grid) {
  grid.innerHTML = "";
  const cardTpl = document.getElementById("tpl-card");
  for (const memory of memories) {
    const node = cardTpl.content.cloneNode(true);
    const link = node.querySelector(".memory-card");
    link.href = `#/memory/${memory.id}`;

    const photo = memory.senses.sight[0];
    const photoDiv = node.querySelector(".card-photo");
    if (photo) {
      photoDiv.style.backgroundImage = `url(/uploads/photos/${encodeURIComponent(photo.filename)})`;
    } else {
      photoDiv.classList.add("card-photo-placeholder");
      photoDiv.textContent = "✦";
    }

    node.querySelector(".card-title").textContent = memory.title;
    node.querySelector(".card-meta").textContent = [memory.date, memory.location]
      .filter(Boolean)
      .join(" • ");

    const sensesDiv = node.querySelector(".card-senses");
    for (const sense of SENSE_ORDER) {
      const has = memory.senses[sense] && memory.senses[sense].length > 0;
      const span = document.createElement("span");
      span.className = "sense-chip" + (has ? " sense-chip-active" : "");
      span.title = SENSE_META[sense].label;
      span.textContent = SENSE_META[sense].icon;
      sensesDiv.appendChild(span);
    }

    grid.appendChild(node);
  }
}

// ---------- Create / edit form ----------

async function renderForm(memoryId) {
  mount("tpl-form");
  const heading = document.querySelector(".form-heading");
  const form = document.getElementById("memory-form");
  heading.textContent = memoryId ? "Edit memory details" : "New memory";

  let memory = null;
  if (memoryId) {
    try {
      memory = await Api.getMemory(memoryId);
    } catch (err) {
      app.innerHTML = `<p class="error-text">${escapeHtml(err.message)}</p>`;
      return;
    }
    form.title.value = memory.title;
    form.date.value = memory.date;
    form.location.value = memory.location;
    form.notes.value = memory.notes;
    form.tags.value = (memory.tags || []).join(", ");
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
      title: form.title.value.trim(),
      date: form.date.value,
      location: form.location.value.trim(),
      notes: form.notes.value.trim(),
      tags: form.tags.value
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
    };
    try {
      if (memory) {
        await Api.updateMemory(memory.id, payload);
        location.hash = `#/memory/${memory.id}`;
      } else {
        const created = await Api.createMemory(payload);
        location.hash = `#/memory/${created.id}`;
      }
    } catch (err) {
      alert(`Couldn't save memory: ${err.message}`);
    }
  });
}

// ---------- Detail view ----------

async function renderDetail(memoryId) {
  mount("tpl-detail");
  let memory;
  try {
    memory = await Api.getMemory(memoryId);
  } catch (err) {
    app.innerHTML = `<p class="error-text">${escapeHtml(err.message)}</p>`;
    return;
  }

  document.getElementById("detail-title").textContent = memory.title;
  document.getElementById("detail-meta").textContent = [memory.date, memory.location]
    .filter(Boolean)
    .join(" • ");
  document.getElementById("detail-notes").textContent = memory.notes || "";

  const tagList = document.getElementById("detail-tags");
  tagList.innerHTML = "";
  for (const tag of memory.tags || []) {
    const span = document.createElement("span");
    span.className = "tag-pill";
    span.textContent = tag;
    tagList.appendChild(span);
  }

  document.getElementById("edit-memory-btn").addEventListener("click", () => {
    location.hash = `#/memory/${memory.id}/edit`;
  });
  document.getElementById("delete-memory-btn").addEventListener("click", async () => {
    if (!confirm(`Delete "${memory.title}" and everything logged for it? This can't be undone.`)) return;
    try {
      await Api.deleteMemory(memory.id);
      location.hash = "#/";
    } catch (err) {
      alert(`Couldn't delete memory: ${err.message}`);
    }
  });

  const container = document.getElementById("sense-sections");
  container.innerHTML = "";
  for (const sense of SENSE_ORDER) {
    const meta = SENSE_META[sense];
    if (meta.kind === "media") {
      container.appendChild(buildMediaSection(memory, sense));
    } else {
      container.appendChild(buildTextSection(memory, sense));
    }
  }
}

function buildMediaSection(memory, sense) {
  const meta = SENSE_META[sense];
  const node = document.getElementById("tpl-sense-media").content.cloneNode(true);
  const section = node.querySelector(".sense-section");
  section.dataset.sense = sense;
  node.querySelector("h3").textContent = `${meta.icon} ${meta.label}`;

  const grid = node.querySelector(".media-grid");
  for (const entry of memory.senses[sense]) {
    grid.appendChild(buildMediaItem(memory.id, sense, entry));
  }

  const fileInput = node.querySelector('input[type="file"]');
  fileInput.accept = meta.accept;
  const captionInput = node.querySelector(".caption-input");
  const form = node.querySelector(".media-upload-form");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const file = fileInput.files[0];
    if (!file) return;
    await uploadAndRefresh(memory.id, sense, file, captionInput.value.trim());
  });

  // Sound gets an extra "record from mic" button as an alternative to file upload.
  if (sense === "sound") {
    const recordBtn = node.querySelector(".record-btn");
    if (MicRecorder.isSupported()) {
      recordBtn.hidden = false;
      let recorder = null;
      recordBtn.addEventListener("click", async () => {
        if (!recorder) {
          try {
            recorder = new MicRecorder();
            await recorder.start();
            recordBtn.textContent = "■ Stop recording";
            recordBtn.classList.add("recording");
          } catch (err) {
            alert(`Couldn't access microphone: ${err.message}`);
            recorder = null;
          }
        } else {
          const file = await recorder.stop();
          recorder = null;
          recordBtn.textContent = "● Record";
          recordBtn.classList.remove("recording");
          await uploadAndRefresh(memory.id, sense, file, captionInput.value.trim());
        }
      });
    }
  }

  return node;
}

async function uploadAndRefresh(memoryId, sense, file, caption) {
  try {
    await Api.uploadMedia(memoryId, sense, file, caption);
    renderDetail(memoryId);
  } catch (err) {
    alert(`Couldn't add ${sense} entry: ${err.message}`);
  }
}

function buildMediaItem(memoryId, sense, entry) {
  const isPhoto = sense === "sight";
  const tpl = document.getElementById(isPhoto ? "tpl-media-item-photo" : "tpl-media-item-audio");
  const node = tpl.content.cloneNode(true);
  const subfolder = isPhoto ? "photos" : "audio";
  const url = `/uploads/${subfolder}/${encodeURIComponent(entry.filename)}`;

  if (isPhoto) {
    node.querySelector("img").src = url;
  } else {
    node.querySelector("audio").src = url;
  }
  node.querySelector("figcaption").textContent = entry.caption || "";
  node.querySelector(".remove-btn").addEventListener("click", async () => {
    if (!confirm("Remove this entry?")) return;
    try {
      await Api.removeSenseEntry(memoryId, sense, entry.id);
      renderDetail(memoryId);
    } catch (err) {
      alert(`Couldn't remove entry: ${err.message}`);
    }
  });
  return node;
}

function buildTextSection(memory, sense) {
  const meta = SENSE_META[sense];
  const node = document.getElementById("tpl-sense-text").content.cloneNode(true);
  const section = node.querySelector(".sense-section");
  section.dataset.sense = sense;
  node.querySelector("h3").textContent = `${meta.icon} ${meta.label}`;

  const list = node.querySelector(".text-entry-list");
  for (const entry of memory.senses[sense]) {
    list.appendChild(buildTextEntryItem(memory.id, sense, entry));
  }

  const form = node.querySelector(".text-entry-form");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const description = form.querySelector(".desc-input").value.trim();
    const tag = form.querySelector(".tag-input").value.trim();
    const intensity = form.querySelector(".intensity-input").value;
    if (!description) return;
    try {
      await Api.addTextEntry(memory.id, sense, { description, tag, intensity });
      renderDetail(memory.id);
    } catch (err) {
      alert(`Couldn't add ${sense} entry: ${err.message}`);
    }
  });

  return node;
}

function buildTextEntryItem(memoryId, sense, entry) {
  const node = document.getElementById("tpl-text-entry").content.cloneNode(true);
  const tagSpan = node.querySelector(".entry-tag");
  if (entry.tag) {
    tagSpan.textContent = entry.tag;
  } else {
    tagSpan.remove();
  }
  node.querySelector(".entry-desc").textContent = entry.description;
  node.querySelector(".entry-intensity").textContent = "●".repeat(entry.intensity) + "○".repeat(5 - entry.intensity);
  node.querySelector(".remove-btn").addEventListener("click", async () => {
    if (!confirm("Remove this entry?")) return;
    try {
      await Api.removeSenseEntry(memoryId, sense, entry.id);
      renderDetail(memoryId);
    } catch (err) {
      alert(`Couldn't remove entry: ${err.message}`);
    }
  });
  return node;
}

// ---------- Utilities ----------

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}
