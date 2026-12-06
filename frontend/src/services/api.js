const API_BASE_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api";
const TOKEN_KEY = "autoflow_token"; // sessionStorage: cleared when the tab closes

// Turn a DRF error payload into one readable sentence.
function describe(data) {
  if (!data) return "";
  if (typeof data === "string") return data;
  if (Array.isArray(data)) return describe(data[0]);
  if (typeof data === "object") {
    const [k, v] = Object.entries(data)[0] || [];
    const m = describe(v);
    return k && !["non_field_errors", "detail"].includes(k) ? `${k.replace(/_/g, " ")}: ${m}` : m;
  }
  return "";
}

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.status = status;
    this.data = data;
    this.detail = describe(data); // specific server message, when there is one
  }
}

async function request(path, options = {}) {
  let res;
  try {
    const token = sessionStorage.getItem(TOKEN_KEY);
    res = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    });
  } catch {
    throw new ApiError("Cannot reach the server. Check that Django is running on port 8000.", 0, null);
  }
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (res.status === 401 && !path.startsWith("/auth/")) {
    logout();
    window.dispatchEvent(new Event("autoflow:logout"));
    throw new ApiError("Session expired. Please sign in again.", 401, data);
  }
  if (!res.ok) {
    const msg =
      res.status === 404 ? "Record not found."
      : res.status >= 500 ? "Server error. Please try again."
      : "Please correct the highlighted fields.";
    throw new ApiError(msg, res.status, data);
  }
  return data;
}

const send = (method, body) => ({ method, body: JSON.stringify(body) });

export const getServices = () => request("/services/");
export const listRequests = () => request("/requests/");
export const getRequest = (id) => request(`/requests/${id}/`);
export const createRequest = (body) => request("/requests/", send("POST", body));
export const updateRequest = (id, body) => request(`/requests/${id}/`, send("PATCH", body));
export const updateRequestStatus = (id, status) => updateRequest(id, { status });

export const listTechnicians = () => request("/technicians/");
export const createTechnician = (b) => request("/technicians/", send("POST", b));
export const updateTechnician = (id, b) => request(`/technicians/${id}/`, send("PATCH", b));

export const listInventory = () => request("/inventory/");
export const createItem = (b) => request("/inventory/", send("POST", b));
export const updateItem = (id, b) => request(`/inventory/${id}/`, send("PATCH", b));

export const listParts = (requestId) => request(`/parts-used/?service_request=${requestId}`);
export const addPart = (b) => request("/parts-used/", send("POST", b));
export const removePart = (id) => request(`/parts-used/${id}/`, { method: "DELETE" });

export const listInvoices = () => request("/invoices/");
export const getInvoice = (id) => request(`/invoices/${id}/`);
export const createInvoice = (b) => request("/invoices/", send("POST", b));
export const updateInvoice = (id, b) => request(`/invoices/${id}/`, send("PATCH", b));

export const hasToken = () => !!sessionStorage.getItem(TOKEN_KEY);
export const logout = () => sessionStorage.removeItem(TOKEN_KEY);
export async function login(password) {
  const data = await request("/auth/login/", send("POST", { password }));
  sessionStorage.setItem(TOKEN_KEY, data.token);
}
