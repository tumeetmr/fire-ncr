export async function request(path, options = {}) {
  try {
    const res = await fetch(path, {
      headers: { "Content-Type": "application/json" },
      ...options
    });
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
