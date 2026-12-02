import {
  COLUMNS_BY_RESOURCE,
  FIELD_LABELS,
  getFieldDefinitions,
  getRawRecordById,
  getRowsForResource,
  RESOURCE_LABELS,
  RESOURCES,
} from "../domain/academic.js";

export const dom = {
  tabsContainer: document.getElementById("tabsContainer"),
  topMenu: document.querySelector(".top-menu"),
  menuToggle: document.getElementById("menuToggle"),
  menuLabel: document.getElementById("menuLabel"),
  tableHead: document.getElementById("tableHead"),
  tableBody: document.getElementById("tableBody"),
  recordList: document.getElementById("recordList"),
  countLabel: document.getElementById("countLabel"),
  searchInput: document.getElementById("searchInput"),
  addBtn: document.getElementById("addBtn"),
  feedbackBox: document.getElementById("feedbackBox"),
  editorModal: document.getElementById("editorModal"),
  modalTitle: document.getElementById("modalTitle"),
  formFields: document.getElementById("formFields"),
  editorForm: document.getElementById("editorForm"),
  closeModalBtn: document.getElementById("closeModalBtn"),
  cancelModalBtn: document.getElementById("cancelModalBtn"),
};

const escapeHtml = (value) => String(value ?? "—").replace(/[&<>"']/g, (character) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
})[character]);

const fieldLabel = (column) => FIELD_LABELS[column] || column.charAt(0).toUpperCase() + column.slice(1);

function recordTitle(resource, row) {
  const name = [row.nombres, row.apellidos].filter(Boolean).join(" ");
  if (resource === "aprendices" || resource === "instructores") return name || `Registro #${row.id}`;
  if (resource === "matriculas" || resource === "calificaciones") return `${row.aprendizNombre} · ${row.cursoNombre}`;
  return row.nombre && row.nombre !== "—" ? row.nombre : `Registro #${row.id}`;
}

function formatCell(resource, column, row) {
  if (column === "acciones") {
    const id = escapeHtml(row.id);
    return `<div class="action-buttons"><button type="button" class="small primary" data-edit-id="${id}">Editar</button><button type="button" class="small danger" data-delete-id="${id}">Eliminar</button></div>`;
  }
  if (resource === "programas" && column === "estado") {
    return row.estado ? '<span class="badge badge-ok">Activo</span>' : '<span class="badge badge-warn">Inactivo</span>';
  }
  if (resource === "calificaciones" && column === "estadoNota") {
    return row.aprobado ? '<span class="badge badge-ok">Aprobado</span>' : '<span class="badge badge-danger">Refuerzo</span>';
  }
  const value = row[column];
  if (column === "estado" && typeof value === "string") {
    const tone = /^(inactivo|retirado|cancelado)$/i.test(value) ? "badge-warn" : "badge-ok";
    return `<span class="badge ${tone}">${escapeHtml(value)}</span>`;
  }
  return typeof value === "boolean" ? (value ? "Activo" : "Inactivo") : escapeHtml(value);
}

function renderRecords(resource, rows, columns) {
  const fields = columns.filter((column) => column !== "acciones");
  if (resource === "aprendices") fields.push("fechaNacimiento");
  if (resource === "cursos") fields.push("descripcion");

  dom.recordList.innerHTML = rows.length ? rows.map((row) => {
    const title = recordTitle(resource, row);
    const initial = [...title.replace(/[^\p{L}\p{N}]/gu, "")][0] || "#";
    return `
      <details class="record">
        <summary><span class="record-avatar" aria-hidden="true">${escapeHtml(initial)}</span><span class="record-title">${escapeHtml(title)}</span></summary>
        <dl class="record-fields">${fields.map((column) => `<div class="record-field"><dt>${fieldLabel(column)}</dt><dd>${formatCell(resource, column, row)}</dd></div>`).join("")}</dl>
        <div class="record-actions">${formatCell(resource, "acciones", row)}</div>
      </details>`;
  }).join("") : '<p class="empty">No hay registros.</p>';
}

export function setFeedback(message = "", type = "") {
  dom.feedbackBox.textContent = message;
  dom.feedbackBox.className = type ? `feedback ${type}` : "feedback";
}

export function renderTabs(state) {
  dom.menuLabel.textContent = `Menú · ${RESOURCE_LABELS[state.currentResource]}`;
  dom.tabsContainer.innerHTML = RESOURCES.map((resource) => {
    const active = state.currentResource === resource;
    return `<button type="button" class="tab-btn${active ? " active" : ""}" data-tab="${resource}" aria-pressed="${active}">${RESOURCE_LABELS[resource]} <span class="tab-count">${getRowsForResource(state, resource).length}</span></button>`;
  }).join("");
}

export function renderCurrentView(state) {
  const resource = state.currentResource;
  const rows = getRowsForResource(state, resource);
  const query = state.search.trim().toLowerCase();
  const filtered = query ? rows.filter((row) => JSON.stringify(row).toLowerCase().includes(query)) : rows;
  const columns = COLUMNS_BY_RESOURCE[resource] || [];

  dom.countLabel.textContent = `${filtered.length} de ${rows.length} registro(s)`;
  dom.tableHead.innerHTML = `<tr>${columns.map((column) => `<th scope="col">${fieldLabel(column)}</th>`).join("")}</tr>`;
  renderRecords(resource, filtered, columns);

  if (!filtered.length) {
    dom.tableBody.innerHTML = `<tr><td class="empty" colspan="${columns.length}">No hay registros en "${RESOURCE_LABELS[resource]}".</td></tr>`;
    return;
  }

  dom.tableBody.innerHTML = filtered
    .map((row) => `<tr>${columns.map((column) => `<td>${formatCell(resource, column, row)}</td>`).join("")}</tr>`)
    .join("");
}

export function openModal(state, mode, recordId = null) {
  const resource = state.currentResource;
  state.modalMode = mode;
  state.editingId = recordId;
  const existing = mode === "edit" ? getRawRecordById(state, resource, recordId) || {} : {};
  dom.modalTitle.textContent = mode === "edit"
    ? `Editar ${RESOURCE_LABELS[resource]} (ID: ${recordId})`
    : `Agregar en ${RESOURCE_LABELS[resource]}`;

  dom.formFields.innerHTML = getFieldDefinitions(resource, state, existing).map((field) => {
    if (field.type === "select") {
      const options = field.options.map((option) => (
        `<option value="${escapeHtml(option.value)}" ${String(option.value) === String(field.value) ? "selected" : ""}>${escapeHtml(option.label)}</option>`
      )).join("");
      return `<div class="field"><label for="f_${field.name}">${field.label}</label><select id="f_${field.name}" name="${field.name}"${field.required ? " required" : ""}>${options}</select></div>`;
    }

    const attributes = [
      field.required ? "required" : "",
      field.step ? `step="${escapeHtml(field.step)}"` : "",
      field.min !== undefined ? `min="${escapeHtml(field.min)}"` : "",
      field.max !== undefined ? `max="${escapeHtml(field.max)}"` : "",
    ].filter(Boolean).join(" ");
    return `<div class="field"><label for="f_${field.name}">${field.label}</label><input id="f_${field.name}" name="${field.name}" type="${field.type}" value="${escapeHtml(field.value)}" ${attributes} /></div>`;
  }).join("");

  dom.editorModal.classList.add("open");
  const firstField = dom.formFields.querySelector("input, select");
  if (firstField) firstField.focus();
}

export function closeModal(state) {
  dom.editorModal.classList.remove("open");
  dom.editorForm.reset();
  state.editingId = null;
  dom.addBtn.focus();
}
