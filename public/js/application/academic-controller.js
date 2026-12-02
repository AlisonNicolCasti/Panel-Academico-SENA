import { createRecord, deleteRecord, fetchAllData, updateRecord } from "../infrastructure/academic-api.js";
import { buildRelationalViews, normalizePayload, RESOURCE_LABELS } from "../domain/academic.js";
import {
  closeModal,
  dom,
  openModal,
  renderCurrentView,
  renderTabs,
  setFeedback,
} from "../presentation/academic-view.js";

const state = {
  currentResource: "programas",
  raw: {},
  views: {},
  search: "",
  modalMode: "create",
  editingId: null,
};

function refreshView() {
  renderTabs(state);
  renderCurrentView(state);
}

async function syncData() {
  try {
    state.raw = await fetchAllData();
    dom.addBtn.disabled = false;
  } catch (error) {
    state.raw = {};
    dom.addBtn.disabled = true;
    setFeedback("No se pudo conectar con la base de datos. Inicia JSON Server y recarga la página.", "err");
  }

  state.views = buildRelationalViews(state.raw);
  refreshView();
}

function handleTabClick(event) {
  const button = event.target.closest("[data-tab]");
  if (!button) return;

  state.currentResource = button.dataset.tab;
  dom.topMenu.classList.remove("menu-open");
  dom.menuToggle.setAttribute("aria-expanded", "false");
  state.search = "";
  dom.searchInput.value = "";
  setFeedback();
  refreshView();
}

async function handleDelete(resource, id, button) {
  if (!window.confirm(`¿Eliminar el registro ${id} de ${RESOURCE_LABELS[resource]}? Esta acción no se puede deshacer.`)) return;

  button.disabled = true;
  try {
    await deleteRecord(resource, id);
    await syncData();
    setFeedback(`Registro ${id} eliminado de ${RESOURCE_LABELS[resource]}.`, "ok");
  } catch (error) {
    setFeedback(`No se pudo completar la eliminación: ${error.message}`, "err");
  } finally {
    button.disabled = false;
  }
}

function handleRecordAction(event) {
  const deleteButton = event.target.closest("[data-delete-id]");
  if (deleteButton) {
    void handleDelete(state.currentResource, deleteButton.dataset.deleteId, deleteButton);
    return;
  }

  const editButton = event.target.closest("[data-edit-id]");
  if (editButton) openModal(state, "edit", editButton.dataset.editId);
}

async function handleFormSubmit(event) {
  event.preventDefault();
  const resource = state.currentResource;
  const payload = normalizePayload(resource, new FormData(dom.editorForm));

  try {
    if (state.modalMode === "edit" && state.editingId !== null) {
      await updateRecord(resource, state.editingId, payload);
      setFeedback(`Registro "${state.editingId}" actualizado en ${RESOURCE_LABELS[resource]}.`, "ok");
    } else {
      await createRecord(resource, payload);
      setFeedback(`Nuevo registro creado en ${RESOURCE_LABELS[resource]}.`, "ok");
    }

    closeModal(state);
    await syncData();
  } catch (error) {
    setFeedback(`Error al guardar (${error.message}). Revisa que JSON Server esté activo.`, "err");
  }
}

function startAcademicPanel() {
  dom.tabsContainer.addEventListener("click", handleTabClick);
  dom.tableBody.addEventListener("click", handleRecordAction);
  dom.recordList.addEventListener("click", handleRecordAction);
  dom.editorForm.addEventListener("submit", handleFormSubmit);
  dom.addBtn.addEventListener("click", () => openModal(state, "create"));
  dom.closeModalBtn.addEventListener("click", () => closeModal(state));
  dom.cancelModalBtn.addEventListener("click", () => closeModal(state));
  dom.editorModal.addEventListener("click", (event) => {
    if (event.target === dom.editorModal) closeModal(state);
  });
  dom.menuToggle.addEventListener("click", () => {
    const isOpen = dom.topMenu.classList.toggle("menu-open");
    dom.menuToggle.setAttribute("aria-expanded", String(isOpen));
  });
  dom.searchInput.addEventListener("input", (event) => {
    state.search = event.target.value;
    renderCurrentView(state);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && dom.editorModal.classList.contains("open")) closeModal(state);
    if (event.key === "Escape" && dom.topMenu.classList.contains("menu-open")) {
      dom.topMenu.classList.remove("menu-open");
      dom.menuToggle.setAttribute("aria-expanded", "false");
      dom.menuToggle.focus();
    }
  });

  void syncData();
}

startAcademicPanel();
