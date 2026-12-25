const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

function buildUrl(path) {
  return `${API_BASE}${path}`;
}

export class ApiError extends Error {
  constructor(message, status = 500, payload = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.payload = payload;
  }
}

async function parseError(response) {
  try {
    const data = await response.json();
    if (typeof data?.detail === "string") {
      return { message: data.detail, payload: data };
    }
    if (data?.detail?.message) {
      return { message: data.detail.message, payload: data.detail };
    }
    if (data?.message) {
      return { message: data.message, payload: data };
    }
    return { message: `Request failed (${response.status})`, payload: data };
  } catch {
    return { message: `Request failed (${response.status})`, payload: null };
  }
}

async function request(path, { method = "GET", token = null, body = null, isFormData = false } = {}) {
  const headers = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (body && !isFormData) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(buildUrl(path), {
    method,
    headers,
    body: body ? (isFormData ? body : JSON.stringify(body)) : undefined,
  });

  if (!response.ok) {
    const err = await parseError(response);
    throw new ApiError(err.message, response.status, err.payload);
  }
  return response.json();
}

async function requestBlob(path, { method = "POST", token = null, body = null } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(buildUrl(path), {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    const err = await parseError(response);
    throw new ApiError(err.message, response.status, err.payload);
  }

  const blob = await response.blob();
  const headerName = response.headers.get("X-Generated-Filename");
  const disposition = response.headers.get("Content-Disposition") || "";
  let filename = headerName || "download";
  if (!headerName && disposition.includes("filename=")) {
    const match = disposition.match(/filename="?([^"]+)"?/i);
    if (match?.[1]) filename = match[1];
  }
  return { blob, filename, mimeType: blob.type };
}

export const api = {
  getHealth: () => request("/api/health"),

  getModels: (token = null) => request("/api/models", { token }),

  verifyModels: (token) => request("/api/models/verify", { token }),

  getMe: (token) => request("/api/auth/me", { token }),

  updateProfile: (token, payload) =>
    request("/api/auth/profile", { method: "PUT", token, body: payload }),

  getUsage: (token) => request("/api/usage", { token }),

  listChats: (token) => request("/api/chats", { token }),

  createChat: (token, payload) =>
    request("/api/chats", { method: "POST", token, body: payload }),

  getChat: (token, conversationId) => request(`/api/chats/${conversationId}`, { token }),

  renameChat: (token, conversationId, title) =>
    request(`/api/chats/${conversationId}`, {
      method: "PATCH",
      token,
      body: { title },
    }),

  deleteChat: (token, conversationId) =>
    request(`/api/chats/${conversationId}`, { method: "DELETE", token }),

  sendMessage: (token, { message, modelId, conversationId, files = [] }) => {
    const formData = new FormData();
    formData.append("message", message || "");
    formData.append("model_id", modelId);
    if (conversationId) formData.append("conversation_id", conversationId);
    for (const file of files) {
      formData.append("files", file);
    }
    return request("/api/chat", {
      method: "POST",
      token,
      body: formData,
      isFormData: true,
    });
  },

  parseFile: (token, file) => {
    const formData = new FormData();
    formData.append("file", file);
    return request("/api/files/parse", {
      method: "POST",
      token,
      body: formData,
      isFormData: true,
    });
  },

  generatePdf: (token, payload) =>
    requestBlob("/api/generate/pdf", { method: "POST", token, body: payload }),

  generateDocx: (token, payload) =>
    requestBlob("/api/generate/docx", { method: "POST", token, body: payload }),

  generateImage: (token, payload) =>
    requestBlob("/api/generate/image", { method: "POST", token, body: payload }),
};
