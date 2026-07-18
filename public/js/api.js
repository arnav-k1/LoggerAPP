// Thin wrapper around fetch() for talking to /api/memories. Kept separate
// from app.js so the rendering code never has to think about HTTP details.
const Api = (() => {
  async function request(url, options = {}) {
    const res = await fetch(url, options);
    if (!res.ok) {
      let message = `Request failed (${res.status})`;
      try {
        const body = await res.json();
        if (body.error) message = body.error;
      } catch (_) {
        /* response wasn't JSON, keep default message */
      }
      throw new Error(message);
    }
    if (res.status === 204) return null;
    return res.json();
  }

  const json = (body) => ({
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  return {
    listMemories: () => request("/api/memories"),
    getMemory: (id) => request(`/api/memories/${id}`),
    createMemory: (data) => request("/api/memories", { method: "POST", ...json(data) }),
    updateMemory: (id, data) => request(`/api/memories/${id}`, { method: "PUT", ...json(data) }),
    deleteMemory: (id) => request(`/api/memories/${id}`, { method: "DELETE" }),

    uploadMedia: (id, sense, file, caption) => {
      const form = new FormData();
      form.append("file", file);
      if (caption) form.append("caption", caption);
      return request(`/api/memories/${id}/${sense}`, { method: "POST", body: form });
    },

    addTextEntry: (id, sense, data) =>
      request(`/api/memories/${id}/${sense}`, { method: "POST", ...json(data) }),
    updateTextEntry: (id, sense, entryId, data) =>
      request(`/api/memories/${id}/${sense}/${entryId}`, { method: "PUT", ...json(data) }),

    removeSenseEntry: (id, sense, entryId) =>
      request(`/api/memories/${id}/${sense}/${entryId}`, { method: "DELETE" }),
  };
})();
