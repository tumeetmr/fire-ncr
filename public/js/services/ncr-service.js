import { get, post, patch } from "./api-client.js";

export const listNcrs = (filters = {}) =>
  get("/api/ncrs?" + new URLSearchParams(filters));

export const getNcrById = (id) => get(`/api/ncrs/${id}`);

export const createNcr = (quality) => post("/api/ncrs", quality);

export const updateSection = (id, section, data) =>
  patch(`/api/ncrs/${id}/sections/${section}`, data);

export const submitSection = (id, section, data) =>
  post(`/api/ncrs/${id}/sections/${section}/submit`, data);

export const getLookups = () => get("/api/lookups");
export const getStats = () => get("/api/stats");
