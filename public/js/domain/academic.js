export const RESOURCES = [
  "programas",
  "aprendices",
  "instructores",
  "cursos",
  "matriculas",
  "calificaciones",
];

export const RESOURCE_LABELS = {
  programas: "Programas",
  aprendices: "Aprendices",
  instructores: "Instructores",
  cursos: "Cursos",
  matriculas: "Matrículas",
  calificaciones: "Calificaciones",
};

export const COLUMNS_BY_RESOURCE = {
  programas: ["id", "nombre", "codigo", "nivel", "duracion", "estado", "acciones"],
  aprendices: ["id", "documento", "nombres", "apellidos", "correo", "telefono", "ciudad", "estado", "acciones"],
  instructores: ["id", "documento", "nombres", "apellidos", "especialidad", "correo", "estado", "acciones"],
  cursos: ["id", "nombre", "horas", "instructorNombre", "especialidad", "estado", "acciones"],
  matriculas: ["id", "aprendizNombre", "cursoNombre", "ciudadAprendiz", "fechaMatricula", "estado", "acciones"],
  calificaciones: ["id", "aprendizNombre", "cursoNombre", "nota", "observacion", "estadoNota", "fecha", "acciones"],
};

export const FIELD_LABELS = {
  id: "ID",
  codigo: "Código",
  duracion: "Duración (meses)",
  telefono: "Teléfono",
  instructorNombre: "Instructor",
  aprendizNombre: "Aprendiz",
  cursoNombre: "Curso",
  ciudadAprendiz: "Ciudad",
  fechaMatricula: "Fecha de matrícula",
  estadoNota: "Resultado",
  observacion: "Observación",
  fechaNacimiento: "Fecha de nacimiento",
  descripcion: "Descripción",
};

export const DELETE_DEPENDENCIES = {
  aprendices: [["matriculas", "aprendizId"]],
  instructores: [["cursos", "instructorId"]],
  cursos: [["matriculas", "cursoId"]],
  matriculas: [["calificaciones", "matriculaId"]],
};

const NUMBER_FIELDS = {
  programas: ["duracion"],
  cursos: ["horas", "instructorId"],
  matriculas: ["aprendizId", "cursoId"],
  calificaciones: ["matriculaId", "nota"],
};

const BOOLEAN_FIELDS = {
  programas: ["estado"],
  instructores: ["estado"],
};

export function normalizeProgramas(programas = []) {
  return programas.map((programa) => ({
    ...programa,
    nombre: programa.nombre ?? "—",
    codigo: programa.codigo ?? "—",
    nivel: programa.nivel ?? "—",
    duracion: programa.duracion ?? "—",
    estado: typeof programa.estado === "boolean" ? programa.estado : false,
  }));
}

/** Builds display-only records while leaving the persisted source records unchanged. */
export function buildRelationalViews(db) {
  const instructorById = new Map((db.instructores || []).map((item) => [String(item.id), item]));
  const apprenticeById = new Map((db.aprendices || []).map((item) => [String(item.id), item]));
  const courseById = new Map((db.cursos || []).map((item) => [String(item.id), item]));

  const cursos = (db.cursos || []).map((course) => {
    const instructor = instructorById.get(String(course.instructorId));
    return {
      ...course,
      instructorNombre: instructor ? `${instructor.nombres} ${instructor.apellidos}` : `Instructor #${course.instructorId}`,
      especialidad: instructor?.especialidad ?? "Sin especialidad",
    };
  });

  const matriculas = (db.matriculas || []).map((enrollment) => {
    const apprentice = apprenticeById.get(String(enrollment.aprendizId));
    const course = courseById.get(String(enrollment.cursoId));
    return {
      ...enrollment,
      aprendizNombre: apprentice ? `${apprentice.nombres} ${apprentice.apellidos}` : `Aprendiz #${enrollment.aprendizId}`,
      ciudadAprendiz: apprentice?.ciudad ?? "—",
      cursoNombre: course?.nombre ?? `Curso #${enrollment.cursoId}`,
    };
  });

  const enrollmentById = new Map(matriculas.map((item) => [String(item.id), item]));
  const calificaciones = (db.calificaciones || []).map((grade) => {
    const enrollment = enrollmentById.get(String(grade.matriculaId));
    return {
      ...grade,
      aprendizNombre: enrollment?.aprendizNombre ?? "Desconocido",
      cursoNombre: enrollment?.cursoNombre ?? "Desconocido",
      aprobado: Number(grade.nota) >= 3.0,
    };
  });

  return {
    programas: normalizeProgramas(db.programas),
    cursos,
    matriculas,
    calificaciones,
  };
}

export function getRowsForResource(state, resource) {
  return state.views[resource] || state.raw[resource] || [];
}

export function getRawRecordById(state, resource, id) {
  return (state.raw[resource] || []).find((item) => String(item.id) === String(id)) || null;
}

function booleanOptions(value, trueLabel, falseLabel) {
  return {
    type: "select",
    value: value === false ? "false" : "true",
    options: [
      { value: "true", label: trueLabel },
      { value: "false", label: falseLabel },
    ],
  };
}

export function getFieldDefinitions(resource, state, existing = {}) {
  const fields = {
    programas: [
      { name: "nombre", label: "Nombre del programa", type: "text", required: true, value: existing.nombre ?? "" },
      { name: "codigo", label: "Código", type: "text", required: true, value: existing.codigo ?? "" },
      { name: "nivel", label: "Nivel", type: "text", required: true, value: existing.nivel ?? "Tecnólogo" },
      { name: "duracion", label: "Duración (meses)", type: "number", required: true, value: existing.duracion ?? 12 },
      { name: "estado", label: "Estado", ...booleanOptions(existing.estado, "Activo", "Inactivo") },
    ],
    aprendices: [
      { name: "documento", label: "Documento", type: "text", required: true, value: existing.documento ?? "" },
      { name: "nombres", label: "Nombres", type: "text", required: true, value: existing.nombres ?? "" },
      { name: "apellidos", label: "Apellidos", type: "text", required: true, value: existing.apellidos ?? "" },
      { name: "correo", label: "Correo", type: "email", required: true, value: existing.correo ?? "" },
      { name: "telefono", label: "Teléfono", type: "text", required: true, value: existing.telefono ?? "" },
      { name: "fechaNacimiento", label: "Fecha de nacimiento", type: "date", required: true, value: existing.fechaNacimiento ?? "2003-01-01" },
      { name: "ciudad", label: "Ciudad", type: "text", required: true, value: existing.ciudad ?? "Neiva" },
      { name: "estado", label: "Estado", type: "select", value: existing.estado ?? "Activo", options: ["Activo", "Inactivo"].map((value) => ({ value, label: value })) },
    ],
    instructores: [
      { name: "documento", label: "Documento", type: "text", required: true, value: existing.documento ?? "" },
      { name: "nombres", label: "Nombres", type: "text", required: true, value: existing.nombres ?? "" },
      { name: "apellidos", label: "Apellidos", type: "text", required: true, value: existing.apellidos ?? "" },
      { name: "correo", label: "Correo", type: "email", required: true, value: existing.correo ?? "" },
      { name: "especialidad", label: "Especialidad", type: "text", required: true, value: existing.especialidad ?? "" },
      { name: "estado", label: "Estado", ...booleanOptions(existing.estado, "Activo", "Inactivo") },
    ],
    cursos: [
      { name: "nombre", label: "Nombre del curso", type: "text", required: true, value: existing.nombre ?? "" },
      { name: "descripcion", label: "Descripción", type: "text", required: true, value: existing.descripcion ?? "" },
      { name: "horas", label: "Horas", type: "number", required: true, value: existing.horas ?? 40 },
      {
        name: "instructorId",
        label: "Instructor",
        type: "select",
        value: String(existing.instructorId ?? state.raw.instructores?.[0]?.id ?? "1"),
        options: (state.raw.instructores || []).map((item) => ({ value: String(item.id), label: `${item.nombres} ${item.apellidos} (ID ${item.id})` })),
      },
      { name: "estado", label: "Estado", type: "select", value: existing.estado ?? "Disponible", options: ["Disponible", "No disponible"].map((value) => ({ value, label: value })) },
    ],
    matriculas: [
      {
        name: "aprendizId",
        label: "Aprendiz",
        type: "select",
        value: String(existing.aprendizId ?? state.raw.aprendices?.[0]?.id ?? "1"),
        options: (state.raw.aprendices || []).map((item) => ({ value: String(item.id), label: `${item.nombres} ${item.apellidos} (ID ${item.id})` })),
      },
      {
        name: "cursoId",
        label: "Curso",
        type: "select",
        value: String(existing.cursoId ?? state.raw.cursos?.[0]?.id ?? "1"),
        options: (state.raw.cursos || []).map((item) => ({ value: String(item.id), label: `${item.nombre} (ID ${item.id})` })),
      },
      { name: "fechaMatricula", label: "Fecha de matrícula", type: "date", required: true, value: existing.fechaMatricula ?? "2026-11-25" },
      { name: "estado", label: "Estado", type: "select", value: existing.estado ?? "Matriculado", options: ["Matriculado", "Retirado"].map((value) => ({ value, label: value })) },
    ],
    calificaciones: [
      {
        name: "matriculaId",
        label: "Matrícula",
        type: "select",
        value: String(existing.matriculaId ?? state.views.matriculas?.[0]?.id ?? "1"),
        options: (state.views.matriculas || []).map((item) => ({ value: String(item.id), label: `#${item.id} — ${item.aprendizNombre} en ${item.cursoNombre}` })),
      },
      { name: "nota", label: "Nota (0.0 - 5.0)", type: "number", step: "0.1", min: "0", max: "5", required: true, value: existing.nota ?? 3.5 },
      { name: "observacion", label: "Observación", type: "text", required: true, value: existing.observacion ?? "" },
      { name: "fecha", label: "Fecha", type: "date", required: true, value: existing.fecha ?? "2026-11-25" },
    ],
  };

  return fields[resource] || [];
}

export function normalizePayload(resource, formData) {
  const data = Object.fromEntries(formData.entries());
  (NUMBER_FIELDS[resource] || []).forEach((field) => {
    data[field] = Number(data[field]);
  });
  (BOOLEAN_FIELDS[resource] || []).forEach((field) => {
    data[field] = data[field] === "true";
  });
  return data;
}
