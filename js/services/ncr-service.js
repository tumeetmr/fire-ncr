import { get, post, patch, del } from "./api-client.js";

export const listNcrs = (filters = {}) =>
  get("/api/ncrs?" + new URLSearchParams(filters));

export const getNcrById = (id) => get(`/api/ncrs/${encodeURIComponent(id)}`);

export const closeNcr = (id, data) =>
  post(`/api/ncrs/${encodeURIComponent(id)}/close`, data);

// Administrators only; data is { reason }
export const cancelNcr = (id, data) =>
  post(`/api/ncrs/${encodeURIComponent(id)}/cancel`, data);

export const createNcr = (quality) => post("/api/ncrs", quality);

export const deleteNcr = (id) => del(`/api/ncrs/${encodeURIComponent(id)}`);

export const updateSection = (id, section, data) =>
  patch(`/api/ncrs/${encodeURIComponent(id)}/sections/${section}`, data);

// Half-finished save: the server skips the required-field check
export const saveSectionDraft = (id, section, data) =>
  patch(`/api/ncrs/${encodeURIComponent(id)}/sections/${section}?draft=true`, data);

export const submitSection = (id, section, data) =>
  post(`/api/ncrs/${encodeURIComponent(id)}/sections/${section}/submit`, data);

export const getLookups = () => get("/api/lookups");
export const getStats = () => get("/api/stats");
