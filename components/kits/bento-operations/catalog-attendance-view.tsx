"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowCounterClockwise,
  CheckCircle,
  FloppyDisk,
  Notebook,
  UsersThree,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  getStatusPillClass,
  getStatusSymbol,
  type AttendanceMark,
  type CatalogProgram,
} from "./types";

interface CatalogAttendanceViewProps {
  initialPrograms: CatalogProgram[];
  showSymbols: boolean;
  onNotify: (message: string) => void;
}

type CatalogDetailTab = "attendance" | "sessions" | "dossier";

const NEXT_MARK: Record<AttendanceMark, AttendanceMark> = {
  P: "F",
  F: "J",
  J: "P",
};

const MARK_LABEL: Record<AttendanceMark, string> = {
  P: "Presente",
  F: "Falta",
  J: "Justificada",
};

export function CatalogAttendanceView({
  initialPrograms,
  showSymbols,
  onNotify,
}: CatalogAttendanceViewProps) {
  const [programs, setPrograms] = useState<CatalogProgram[]>(initialPrograms);
  const [statusFilter, setStatusFilter] = useState<string>("Todas");
  const [selectedProgramId, setSelectedProgramId] = useState<string>(
    initialPrograms[0]?.id ?? "",
  );
  const [activeTab, setActiveTab] = useState<CatalogDetailTab>("attendance");

  // Dirty attendance edits keyed by `${programId}::${participantId}::${sessionIndex}`
  const [dirtyMarks, setDirtyMarks] = useState<Record<string, AttendanceMark>>({});
  // Draft session summaries keyed by sessionId
  const [draftSummaries, setDraftSummaries] = useState<Record<string, string>>({});

  const visiblePrograms = useMemo(() => {
    if (statusFilter === "Todas") return programs;
    return programs.filter((p) => p.status === statusFilter);
  }, [programs, statusFilter]);

  const selectedProgram =
    programs.find((p) => p.id === selectedProgramId) ?? programs[0];

  const dirtyCountForProgram = useMemo(() => {
    const prefix = `${selectedProgram.id}::`;
    return Object.keys(dirtyMarks).filter((k) => k.startsWith(prefix)).length;
  }, [dirtyMarks, selectedProgram.id]);

  const getEffectiveMark = (
    participantId: string,
    sessionIdx: number,
    baseMark: AttendanceMark,
  ): { mark: AttendanceMark; isDirty: boolean } => {
    const key = `${selectedProgram.id}::${participantId}::${sessionIdx}`;
    if (Object.hasOwn(dirtyMarks, key)) {
      return { mark: dirtyMarks[key], isDirty: true };
    }
    return { mark: baseMark, isDirty: false };
  };

  const cycleAttendanceCell = (
    participantId: string,
    sessionIdx: number,
    baseMark: AttendanceMark,
  ) => {
    const key = `${selectedProgram.id}::${participantId}::${sessionIdx}`;
    const current = Object.hasOwn(dirtyMarks, key) ? dirtyMarks[key] : baseMark;
    const next = NEXT_MARK[current];
    setDirtyMarks((prev) => {
      const copy = { ...prev };
      if (next === baseMark) {
        delete copy[key];
      } else {
        copy[key] = next;
      }
      return copy;
    });
  };

  const commitAttendance = () => {
    const prefix = `${selectedProgram.id}::`;
    setPrograms((prev) =>
      prev.map((prog) => {
        if (prog.id !== selectedProgram.id) return prog;
        return {
          ...prog,
          participants: prog.participants.map((part) => ({
            ...part,
            marks: part.marks.map((m, idx) => {
              const key = `${prog.id}::${part.id}::${idx}`;
              return Object.hasOwn(dirtyMarks, key) ? dirtyMarks[key] : m;
            }),
          })),
        };
      }),
    );
    setDirtyMarks((prev) => {
      const next: Record<string, AttendanceMark> = {};
      for (const [k, v] of Object.entries(prev)) {
        if (!k.startsWith(prefix)) next[k] = v;
      }
      return next;
    });
    onNotify(`Presenças guardadas para ${selectedProgram.code}.`);
  };

  const discardAttendance = () => {
    const prefix = `${selectedProgram.id}::`;
    setDirtyMarks((prev) => {
      const next: Record<string, AttendanceMark> = {};
      for (const [k, v] of Object.entries(prev)) {
        if (!k.startsWith(prefix)) next[k] = v;
      }
      return next;
    });
    onNotify("Alterações de presenças descartadas.");
  };

  const saveSessionSummary = (sessionId: string) => {
    const nextText = draftSummaries[sessionId];
    if (nextText === undefined) return;
    setPrograms((prev) =>
      prev.map((prog) => {
        if (prog.id !== selectedProgram.id) return prog;
        return {
          ...prog,
          sessions: prog.sessions.map((s) =>
            s.id === sessionId ? { ...s, summary: nextText } : s,
          ),
        };
      }),
    );
    setDraftSummaries((prev) => {
      const copy = { ...prev };
      delete copy[sessionId];
      return copy;
    });
    onNotify(`Sumário da sessão ${sessionId} guardado.`);
  };

  const toggleDossierItem = (itemId: string) => {
    setPrograms((prev) =>
      prev.map((prog) => {
        if (prog.id !== selectedProgram.id) return prog;
        return {
          ...prog,
          dossier: prog.dossier.map((d) =>
            d.id === itemId
              ? {
                  ...d,
                  state: d.state === "Validado" ? "Por registar" : "Validado",
                }
              : d,
          ),
        };
      }),
    );
    onNotify("Estado do documento de dossiê atualizado.");
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Summary: CourseCardGrid with filterable dark summary card */}
      <section
        data-region="summary"
        aria-label="Catálogo de ações operacionais"
        className="du-bento-courses-grid"
      >
        <article className="du-bento-card du-bento-card-ink du-bento-course-dest justify-between">
          <div>
            <p className="du-bento-subtle">Catálogo Operacional</p>
            <h2 className="du-bento-title">Ações ativas e planeadas</h2>
          </div>
          <div className="flex items-end justify-between gap-4">
            <p className="du-bento-hero-value">{visiblePrograms.length}</p>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar catálogo">
              {(["Todas", "Em curso", "Planeada", "Concluída"] as const).map((st) => (
                <Button
                  key={st}
                  type="button"
                  variant={statusFilter === st ? "secondary" : "ghost"}
                  size="sm"
                  aria-pressed={statusFilter === st}
                  onClick={() => setStatusFilter(st)}
                  className={cn(
                    "min-h-9 rounded-full",
                    statusFilter !== st && "border border-bento-border text-bento-ink-fg",
                  )}
                >
                  {st}
                </Button>
              ))}
            </div>
          </div>
        </article>

        {visiblePrograms.map((prog) => {
          const isSelected = prog.id === selectedProgram.id;
          return (
            <article
              key={prog.id}
              className={cn(
                "du-bento-card justify-between border-2 transition-colors",
                isSelected ? "border-bento-p" : "border-transparent",
              )}
            >
              <div className="flex flex-col gap-2">
                <div className="du-bento-row-between">
                  <span className="text-xs font-bold text-bento-subtle">{prog.code}</span>
                  <span className={getStatusPillClass(prog.status)}>
                    {showSymbols && (
                      <span className="mr-1" aria-hidden="true">
                        {getStatusSymbol(prog.status)}
                      </span>
                    )}
                    {prog.status}
                  </span>
                </div>
                <h2 className="du-bento-section-title">{prog.title}</h2>
                <p className="du-bento-subtle">
                  {prog.unit} · {prog.enrolled} participantes
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <div className="du-bento-row-between text-xs text-bento-subtle">
                  <span>Execução</span>
                  <span className="tabular-nums">{prog.completion}%</span>
                </div>
                <svg
                  viewBox="0 0 100 6"
                  preserveAspectRatio="none"
                  className="h-2 w-full overflow-hidden rounded-full"
                  role="img"
                  aria-label={`Execução de ${prog.title}: ${prog.completion}%`}
                >
                  <rect x="0" y="0" width="100" height="6" className="fill-bento-pill" />
                  <rect
                    x="0"
                    y="0"
                    width={prog.completion}
                    height="6"
                    className="fill-bento-p"
                  />
                </svg>
                <Button
                  type="button"
                  variant={isSelected ? "default" : "outline"}
                  size="sm"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedProgramId(prog.id)}
                  className="min-h-10 w-full rounded-full"
                >
                  {isSelected ? "Ação selecionada" : "Gerir ação"}
                </Button>
              </div>
            </article>
          );
        })}
      </section>

      {/* Content: Selected Program Detail with PillTabs */}
      <section
        data-region="content"
        aria-label="Detalhe da ação selecionada"
        className="du-bento-card"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="du-bento-subtle">
              {selectedProgram.code} · {selectedProgram.unit}
            </p>
            <h2 className="du-bento-title">{selectedProgram.title}</h2>
          </div>

          <div
            className="du-bento-seg"
            role="tablist"
            aria-label="Separadores da ação"
          >
            <Button
              type="button"
              role="tab"
              variant="ghost"
              aria-selected={activeTab === "attendance"}
              aria-pressed={activeTab === "attendance"}
              onClick={() => setActiveTab("attendance")}
              className="du-bento-seg-btn"
            >
              <UsersThree className="size-4" aria-hidden="true" />
              Matriz de Presenças
            </Button>
            <Button
              type="button"
              role="tab"
              variant="ghost"
              aria-selected={activeTab === "sessions"}
              aria-pressed={activeTab === "sessions"}
              onClick={() => setActiveTab("sessions")}
              className="du-bento-seg-btn"
            >
              <Notebook className="size-4" aria-hidden="true" />
              Sessões ({selectedProgram.sessions.length})
            </Button>
            <Button
              type="button"
              role="tab"
              variant="ghost"
              aria-selected={activeTab === "dossier"}
              aria-pressed={activeTab === "dossier"}
              onClick={() => setActiveTab("dossier")}
              className="du-bento-seg-btn"
            >
              <CheckCircle className="size-4" aria-hidden="true" />
              Checklist de Dossier
            </Button>
          </div>
        </div>

        {/* Tab 1: AttendanceMatrixGrid */}
        {activeTab === "attendance" && (
          <div className="flex flex-col gap-3">
            <p className="du-bento-subtle">
              Clique numa célula para alternar o estado (P = Presente, F = Falta, J = Justificada). Células alteradas destacam-se a preto antes de guardar.
            </p>

            {dirtyCountForProgram > 0 && (
              <div className="du-bento-confirm-bar" role="status" aria-live="polite">
                <span>
                  {dirtyCountForProgram} alteração(ões) pendente(s) na matriz de presenças.
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={discardAttendance}
                    className="min-h-10 rounded-full"
                  >
                    <ArrowCounterClockwise className="size-4" aria-hidden="true" />
                    Descartar
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={commitAttendance}
                    className="min-h-10 rounded-full"
                  >
                    <FloppyDisk className="size-4" aria-hidden="true" />
                    Guardar ({dirtyCountForProgram})
                  </Button>
                </div>
              </div>
            )}

            <div className="overflow-x-auto">
              <div className="min-w-max">
                <div className="du-bento-attendance-row border-b border-bento-border pb-2 text-xs font-semibold text-bento-subtle">
                  <span>Participante</span>
                  {Array.from({ length: 6 }, (_, i) => (
                    <span key={i} className="text-center">
                      S{i + 1}
                    </span>
                  ))}
                  <span className="text-right">Assid.</span>
                </div>

                {selectedProgram.participants.map((part) => {
                  const effectiveMarks = part.marks.map((m, idx) =>
                    getEffectiveMark(part.id, idx, m),
                  );
                  const presentCount = effectiveMarks.filter((e) => e.mark !== "F").length;
                  const pct = Math.round((presentCount / effectiveMarks.length) * 100);

                  return (
                    <div
                      key={part.id}
                      className="du-bento-attendance-row border-b border-bento-grid-line"
                    >
                      <span className="truncate text-sm font-medium text-bento-ink">
                        {part.name}
                      </span>
                      {effectiveMarks.map((cell, idx) => (
                        <Button
                          key={`${part.id}-${idx}`}
                          type="button"
                          variant="ghost"
                          data-dirty={cell.isDirty ? "true" : "false"}
                          aria-label={`${part.name}, Sessão ${idx + 1}: ${MARK_LABEL[cell.mark]}${cell.isDirty ? " (alterado)" : ""}`}
                          onClick={() =>
                            cycleAttendanceCell(part.id, idx, part.marks[idx])
                          }
                          className={cn(
                            "du-bento-attendance-cell",
                            !cell.isDirty &&
                              (cell.mark === "P"
                                ? "bg-bento-t-soft text-bento-ink"
                                : cell.mark === "J"
                                  ? "bg-bento-s-soft text-bento-s-ink"
                                  : "bg-bento-danger-pastel text-bento-danger-ink"),
                          )}
                        >
                          {cell.mark}
                        </Button>
                      ))}
                      <span className="text-right text-xs font-semibold tabular-nums text-bento-label">
                        {pct}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: InlineSummaryEditor */}
        {activeTab === "sessions" && (
          <div className="flex flex-col gap-3">
            {selectedProgram.sessions.map((session) => {
              const draft = draftSummaries[session.id] ?? session.summary;
              const isEdited =
                draftSummaries[session.id] !== undefined &&
                draftSummaries[session.id] !== session.summary;
              return (
                <div key={session.id} className="du-bento-soft-panel">
                  <div className="du-bento-row-between">
                    <div>
                      <h3 className="text-sm font-semibold text-bento-ink">
                        {session.topic}
                      </h3>
                      <p className="du-bento-subtle">
                        {session.id} · {session.date}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant={isEdited ? "default" : "outline"}
                      size="sm"
                      disabled={!isEdited}
                      onClick={() => saveSessionSummary(session.id)}
                      className="min-h-10 rounded-full"
                    >
                      <FloppyDisk className="size-4" aria-hidden="true" />
                      Guardar sumário
                    </Button>
                  </div>
                  <label className="sr-only" htmlFor={`summary-${session.id}`}>
                    Sumário da sessão {session.topic}
                  </label>
                  <textarea
                    id={`summary-${session.id}`}
                    rows={2}
                    value={draft}
                    onChange={(e) =>
                      setDraftSummaries((prev) => ({
                        ...prev,
                        [session.id]: e.target.value,
                      }))
                    }
                    className="min-h-16 w-full rounded-bento-sm border border-bento-border bg-bento-card p-3 text-sm text-bento-ink outline-none focus-visible:border-bento-p"
                  />
                </div>
              );
            })}
          </div>
        )}

        {/* Tab 3: Dossier Checklist */}
        {activeTab === "dossier" && (
          <div className="flex flex-col gap-2.5">
            {selectedProgram.dossier.map((doc) => (
              <div
                key={doc.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-bento-md bg-bento-muted px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  <span className={getStatusPillClass(doc.state)}>
                    {showSymbols && (
                      <span className="mr-1" aria-hidden="true">
                        {getStatusSymbol(doc.state)}
                      </span>
                    )}
                    {doc.state}
                  </span>
                  <span className="text-sm font-medium text-bento-ink">{doc.label}</span>
                </div>
                <Button
                  type="button"
                  variant={doc.state === "Validado" ? "outline" : "default"}
                  size="sm"
                  onClick={() => toggleDossierItem(doc.id)}
                  className="min-h-10 rounded-full"
                >
                  {doc.state === "Validado" ? "Reabrir" : "Registar validação"}
                </Button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
