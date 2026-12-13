"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle,
  EnvelopeSimple,
  FloppyDisk,
  PaperPlaneTilt,
  Plus,
  WarningCircle,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type {
  CatalogProgram,
  CommunicationTemplate,
  PersonRecord,
} from "./types";

interface GuidedFormCommsViewProps {
  programs: CatalogProgram[];
  people: PersonRecord[];
  initialTemplates: CommunicationTemplate[];
  onNotify: (message: string) => void;
}

type FormsTab = "guided" | "templates";

const WEEKDAYS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"] as const;
const PLACEHOLDERS = ["{nome}", "{acao}", "{data}", "{local}"] as const;

export function GuidedFormCommsView({
  programs,
  people,
  initialTemplates,
  onNotify,
}: GuidedFormCommsViewProps) {
  const [activeTab, setActiveTab] = useState<FormsTab>("guided");

  // Guided Form state (8+4 Sticky)
  const [selectedProgramId, setSelectedProgramId] = useState<string>(
    programs[0]?.id ?? "",
  );
  const [selectedDays, setSelectedDays] = useState<string[]>(["Ter", "Qui"]);
  const [lookupMode, setLookupMode] = useState<"existing" | "new">("existing");
  const [selectedPersonId, setSelectedPersonId] = useState<string>(
    people[0]?.id ?? "",
  );
  const [newPersonName, setNewPersonName] = useState("");
  const [newPersonEmail, setNewPersonEmail] = useState("");

  // Template Rule Editor state (4+8)
  const [templates, setTemplates] =
    useState<CommunicationTemplate[]>(initialTemplates);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    initialTemplates[0]?.id ?? "",
  );

  const selectedProgram =
    programs.find((p) => p.id === selectedProgramId) ?? programs[0];
  const selectedPerson =
    people.find((p) => p.id === selectedPersonId) ?? people[0];
  const activeTemplate =
    templates.find((t) => t.id === selectedTemplateId) ?? templates[0];

  const diagnosticIssues = useMemo(() => {
    const issues: string[] = [];
    if (selectedDays.length === 0) {
      issues.push("Selecione pelo menos um dia da semana para a disponibilidade.");
    }
    if (lookupMode === "new") {
      if (!newPersonName.trim()) {
        issues.push("Indique o nome completo da nova entidade.");
      }
      if (!newPersonEmail.trim() || !newPersonEmail.includes("@")) {
        issues.push("Indique um endereço de email válido para a nova entidade.");
      }
    }
    return issues;
  }, [selectedDays, lookupMode, newPersonName, newPersonEmail]);

  const toggleDay = (day: string) => {
    setSelectedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day],
    );
  };

  const handleGuidedSubmit = () => {
    if (diagnosticIssues.length > 0) return;
    const targetName =
      lookupMode === "existing" ? selectedPerson.name : newPersonName.trim();
    onNotify(
      `Registo submetido para ${targetName} em ${selectedProgram.code} (${selectedDays.join(", ")}).`,
    );
  };

  const updateActiveTemplate = (patch: Partial<CommunicationTemplate>) => {
    if (!activeTemplate) return;
    setTemplates((prev) =>
      prev.map((t) => (t.id === activeTemplate.id ? { ...t, ...patch } : t)),
    );
  };

  const appendPlaceholder = (token: string) => {
    if (!activeTemplate) return;
    updateActiveTemplate({ body: `${activeTemplate.body} ${token}` });
  };

  const renderedPreview = useMemo(() => {
    if (!activeTemplate) return "";
    return activeTemplate.body
      .replaceAll("{nome}", selectedPerson?.name ?? "Beatriz Almeida")
      .replaceAll("{acao}", selectedProgram?.title ?? "Gestão de Fluxos Digitais")
      .replaceAll("{data}", "2026-11-18")
      .replaceAll("{local}", "Sala Atlântico 03");
  }, [activeTemplate, selectedPerson, selectedProgram]);

  return (
    <div className="flex flex-col gap-4">
      {/* Summary: PillTabs */}
      <section
        data-region="summary"
        aria-label="Seleção entre formulário guiado e modelos de comunicação"
        className="du-bento-card flex-row flex-wrap items-center justify-between"
      >
        <div>
          <h2 className="du-bento-title">Fluxo de registo e comunicações</h2>
          <p className="du-bento-subtle">
            Formulário estruturado com resumo fixo e editor de regras de notificação
          </p>
        </div>
        <div className="du-bento-seg" role="tablist" aria-label="Modo de edição">
          <Button
            type="button"
            role="tab"
            variant="ghost"
            aria-selected={activeTab === "guided"}
            aria-pressed={activeTab === "guided"}
            onClick={() => setActiveTab("guided")}
            className="du-bento-seg-btn"
          >
            Formulário Guiado (8+4)
          </Button>
          <Button
            type="button"
            role="tab"
            variant="ghost"
            aria-selected={activeTab === "templates"}
            aria-pressed={activeTab === "templates"}
            onClick={() => setActiveTab("templates")}
            className="du-bento-seg-btn"
          >
            Editor de Modelos (4+8)
          </Button>
        </div>
      </section>

      {/* Content */}
      <section data-region="content" aria-label="Área de formulários e modelos">
        {activeTab === "guided" && (
          <div className="du-bento-12">
            {/* GuidedSectionForm (8 cols) */}
            <div className="du-bento12-span-8 flex flex-col gap-4">
              {/* Section 1: CourseRadioCards */}
              <article className="du-bento-card">
                <h2 className="du-bento-section-title">
                  <span className="du-bento-step-badge" aria-hidden="true">
                    1
                  </span>
                  Escolher ação operacional
                </h2>
                <div
                  className="grid grid-cols-1 gap-3 sm:grid-cols-2"
                  role="radiogroup"
                  aria-label="Ações disponíveis"
                >
                  {programs.map((prog) => {
                    const isSelected = prog.id === selectedProgram.id;
                    return (
                      <Button
                        key={prog.id}
                        type="button"
                        role="radio"
                        variant="ghost"
                        aria-checked={isSelected}
                        onClick={() => setSelectedProgramId(prog.id)}
                        className={cn(
                          "flex h-auto min-h-24 flex-col items-start justify-between gap-1 rounded-bento-md border-2 p-3.5 text-left whitespace-normal",
                          isSelected
                            ? "border-bento-p bg-bento-p-soft text-bento-p-ink"
                            : "border-bento-border bg-bento-muted text-bento-ink",
                        )}
                      >
                        <span className="text-xs font-bold">{prog.code}</span>
                        <strong className="text-sm font-semibold">{prog.title}</strong>
                        <span className="text-xs opacity-75">
                          {prog.unit} · {prog.status}
                        </span>
                      </Button>
                    );
                  })}
                </div>
              </article>

              {/* Section 2: WeekdayToggleRow */}
              <article className="du-bento-card">
                <h2 className="du-bento-section-title">
                  <span className="du-bento-step-badge" aria-hidden="true">
                    2
                  </span>
                  Dias preferenciais de participação
                </h2>
                <div
                  className="flex flex-wrap gap-2"
                  role="group"
                  aria-label="Dias da semana"
                >
                  {WEEKDAYS.map((day) => {
                    const isActive = selectedDays.includes(day);
                    return (
                      <Button
                        key={day}
                        type="button"
                        variant={isActive ? "default" : "outline"}
                        aria-pressed={isActive}
                        onClick={() => toggleDay(day)}
                        className="min-h-11 min-w-14 rounded-full"
                      >
                        {day}
                      </Button>
                    );
                  })}
                </div>
              </article>

              {/* Section 3: PersonLookupOrCreate */}
              <article className="du-bento-card">
                <div className="du-bento-row-between">
                  <h2 className="du-bento-section-title">
                    <span className="du-bento-step-badge" aria-hidden="true">
                      3
                    </span>
                    Associar ou criar entidade
                  </h2>
                  <div className="du-bento-seg" role="group" aria-label="Origem da entidade">
                    <Button
                      type="button"
                      variant="ghost"
                      aria-pressed={lookupMode === "existing"}
                      onClick={() => setLookupMode("existing")}
                      className="du-bento-seg-btn"
                    >
                      Existente
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      aria-pressed={lookupMode === "new"}
                      onClick={() => setLookupMode("new")}
                      className="du-bento-seg-btn"
                    >
                      Criar nova
                    </Button>
                  </div>
                </div>

                {lookupMode === "existing" ? (
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="guided-person-select"
                      className="text-xs font-semibold text-bento-label"
                    >
                      Selecionar entidade existente
                    </label>
                    <select
                      id="guided-person-select"
                      value={selectedPerson.id}
                      onChange={(e) => setSelectedPersonId(e.target.value)}
                      className="min-h-11 rounded-bento-sm border border-bento-border bg-bento-muted px-3 text-sm text-bento-ink"
                    >
                      {people.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.id} · {p.unit})
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="new-entity-name"
                        className="text-xs font-semibold text-bento-label"
                      >
                        Nome completo
                      </label>
                      <Input
                        id="new-entity-name"
                        value={newPersonName}
                        onChange={(e) => setNewPersonName(e.target.value)}
                        placeholder="Ex.: Ana Rita Sousa"
                        className="min-h-11 bg-bento-muted"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="new-entity-email"
                        className="text-xs font-semibold text-bento-label"
                      >
                        Email operacional
                      </label>
                      <Input
                        id="new-entity-email"
                        type="email"
                        value={newPersonEmail}
                        onChange={(e) => setNewPersonEmail(e.target.value)}
                        placeholder="ana.sousa@exemplo.pt"
                        className="min-h-11 bg-bento-muted"
                      />
                    </div>
                  </div>
                )}
              </article>

              {/* Section 4: InlineDiagnosticBlock */}
              <article
                className={cn(
                  "du-bento-card",
                  diagnosticIssues.length > 0
                    ? "du-bento-card-attention"
                    : "du-bento-card-soft",
                )}
                role="status"
                aria-live="polite"
              >
                <div className="flex items-start gap-3">
                  {diagnosticIssues.length > 0 ? (
                    <WarningCircle className="size-5 shrink-0" aria-hidden="true" />
                  ) : (
                    <CheckCircle className="size-5 shrink-0" aria-hidden="true" />
                  )}
                  <div className="flex flex-col gap-1">
                    <h2 className="du-bento-section-title">
                      {diagnosticIssues.length > 0
                        ? "Verificação prévia pendente"
                        : "Registo pronto para submissão"}
                    </h2>
                    {diagnosticIssues.length > 0 ? (
                      <ul className="list-disc pl-4 text-sm">
                        {diagnosticIssues.map((issue) => (
                          <li key={issue}>{issue}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm">
                        Todos os campos obrigatórios e regras de elegibilidade estão válidos.
                      </p>
                    )}
                  </div>
                </div>
              </article>
            </div>

            {/* StickySummaryCard (4 cols) */}
            <aside
              className="du-bento-card du-bento-sticky-summary du-bento12-span-4"
              aria-label="Resumo do registo"
            >
              <h2 className="du-bento-title">Resumo do registo</h2>
              <div className="du-bento-soft-panel">
                <div className="du-bento-row-between text-sm">
                  <span className="text-bento-subtle">Ação</span>
                  <strong className="truncate text-bento-ink">
                    {selectedProgram.code}
                  </strong>
                </div>
                <div className="du-bento-row-between text-sm">
                  <span className="text-bento-subtle">Unidade</span>
                  <span className="text-bento-ink">{selectedProgram.unit}</span>
                </div>
                <div className="du-bento-row-between text-sm">
                  <span className="text-bento-subtle">Dias</span>
                  <span className="text-bento-ink">
                    {selectedDays.length > 0 ? selectedDays.join(", ") : "Nenhum"}
                  </span>
                </div>
                <div className="du-bento-row-between text-sm">
                  <span className="text-bento-subtle">Entidade</span>
                  <span className="truncate text-bento-ink">
                    {lookupMode === "existing"
                      ? selectedPerson.name
                      : newPersonName.trim() || "Nova entidade"}
                  </span>
                </div>
              </div>

              <Button
                type="button"
                disabled={diagnosticIssues.length > 0}
                onClick={handleGuidedSubmit}
                className="min-h-11 w-full rounded-full"
              >
                <PaperPlaneTilt className="size-4" aria-hidden="true" />
                Registar inscrição
              </Button>
            </aside>
          </div>
        )}

        {/* TemplateRuleEditor (4+8) */}
        {activeTab === "templates" && activeTemplate && (
          <div className="du-bento-12">
            <aside className="du-bento-card du-bento12-span-4">
              <div className="flex items-center gap-2">
                <EnvelopeSimple className="size-5 text-bento-p" aria-hidden="true" />
                <h2 className="du-bento-title">Modelos ativos</h2>
              </div>

              <div className="flex flex-col gap-2">
                {templates.map((tpl) => {
                  const isSelected = tpl.id === activeTemplate.id;
                  return (
                    <Button
                      key={tpl.id}
                      type="button"
                      variant="ghost"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedTemplateId(tpl.id)}
                      className={cn(
                        "flex h-auto min-h-16 flex-col items-start gap-1 rounded-bento-md border p-3 text-left whitespace-normal",
                        isSelected
                          ? "border-bento-p bg-bento-p-soft text-bento-p-ink"
                          : "border-transparent bg-bento-muted text-bento-ink",
                      )}
                    >
                      <strong className="text-sm font-semibold">{tpl.name}</strong>
                      <span className="text-xs opacity-80">
                        {tpl.channel} · {tpl.trigger}
                      </span>
                    </Button>
                  );
                })}
              </div>
            </aside>

            <article className="du-bento-card du-bento12-span-8">
              <div className="du-bento-row-between">
                <div>
                  <p className="du-bento-subtle">
                    {activeTemplate.channel} · {activeTemplate.trigger}
                  </p>
                  <h2 className="du-bento-title">{activeTemplate.name}</h2>
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={() =>
                    onNotify(`Modelo "${activeTemplate.name}" guardado.`)
                  }
                  className="min-h-10 rounded-full"
                >
                  <FloppyDisk className="size-4" aria-hidden="true" />
                  Guardar modelo
                </Button>
              </div>

              <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="tpl-subject"
                    className="text-xs font-semibold text-bento-label"
                  >
                    Assunto
                  </label>
                  <Input
                    id="tpl-subject"
                    value={activeTemplate.subject}
                    onChange={(e) =>
                      updateActiveTemplate({ subject: e.target.value })
                    }
                    className="min-h-10 bg-bento-muted"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-semibold text-bento-subtle">
                    Inserir variável:
                  </span>
                  {PLACEHOLDERS.map((token) => (
                    <Button
                      key={token}
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => appendPlaceholder(token)}
                      className="min-h-9 rounded-full"
                    >
                      <Plus className="size-3.5" aria-hidden="true" />
                      {token}
                    </Button>
                  ))}
                </div>

                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="tpl-body"
                    className="text-xs font-semibold text-bento-label"
                  >
                    Corpo da mensagem
                  </label>
                  <textarea
                    id="tpl-body"
                    rows={5}
                    value={activeTemplate.body}
                    onChange={(e) =>
                      updateActiveTemplate({ body: e.target.value })
                    }
                    className="w-full rounded-bento-sm border border-bento-border bg-bento-muted p-3 text-sm text-bento-ink outline-none focus-visible:border-bento-p"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-bento-subtle">
                    Pré-visualização renderizada
                  </h3>
                  <div className="du-bento-template-preview">
                    {renderedPreview}
                  </div>
                </div>
              </div>
            </article>
          </div>
        )}
      </section>
    </div>
  );
}
