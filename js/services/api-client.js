import { isPublicPage, redirectToLogin } from "./access.js";

export async function request(path, options = {}) {
  try {
    // Only claim JSON when there is a body: Fastify rejects an empty body marked as JSON (a bodyless DELETE)
    const headers = options.body == null ? {} : { "Content-Type": "application/json" };
    const res = await fetch(path, { ...options, headers: { ...headers, ...options.headers } });
    // The session ended while the page was open: back to the login page (the auth calls handle their own 401)
    if (res.status === 401 && !path.startsWith("/api/auth/") && !isPublicPage(window.location.pathname)) {
      redirectToLogin();
    }
    const body = await res.json();
    return body;               // already { ok, data } or { ok, errors }
  } catch (err) {
    return { ok: false, errors: { network: "Could not reach the server" } };
  }
}

export const get = (path) => request(path);
export const post = (path, data) =>
  request(path, { method: "POST", body: JSON.stringify(data) });
export const patch = (path, data) =>
  request(path, { method: "PATCH", body: JSON.stringify(data) });
export const del = (path) =>
  request(path, { method: "DELETE" });
