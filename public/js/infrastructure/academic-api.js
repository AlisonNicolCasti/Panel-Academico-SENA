import { DELETE_DEPENDENCIES, RESOURCES } from "../domain/academic.js";

const API_URL = location.protocol.startsWith("http") && location.port === "3000"
  ? location.origin
  : "http://localhost:3000";

async function requestJson(url, options = {}) {
  const response = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

export async function fetchAllData(baseUrl = API_URL) {
  const entries = await Promise.all(RESOURCES.map(async (resource) => {
    const data = await requestJson(`${baseUrl}/${resource}`);
    if (!Array.isArray(data)) throw new Error(`Respuesta inválida: ${resource}`);
    return [resource, data];
  }));
  return Object.fromEntries(entries);
}

export function createRecord(resource, payload, baseUrl = API_URL) {
  return requestJson(`${baseUrl}/${resource}`, { method: "POST", body: JSON.stringify(payload) });
}

export function updateRecord(resource, id, payload, baseUrl = API_URL) {
  return requestJson(`${baseUrl}/${resource}/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

/** Prevents deleting records referenced by dependent academic records. */
export async function deleteRecord(resource, id, baseUrl = API_URL) {
  for (const [collection, field] of DELETE_DEPENDENCIES[resource] || []) {
    const relatedRecords = await requestJson(`${baseUrl}/${collection}`);
    if (!Array.isArray(relatedRecords)) throw new Error("No se pudieron verificar las relaciones.");
    if (relatedRecords.some((record) => String(record[field]) === String(id))) {
      throw new Error(`El registro tiene relaciones en ${collection}. No se puede eliminar.`);
    }
  }

  const response = await fetch(`${baseUrl}/${resource}/${encodeURIComponent(id)}`, { method: "DELETE" });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
}
