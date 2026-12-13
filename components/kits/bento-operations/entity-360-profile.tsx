"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowsMerge,
  CheckCircle,
  Eye,
  EyeSlash,
  FloppyDisk,
  MagnifyingGlass,
  UserCircle,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import {
  getStatusPillClass,
  getStatusSymbol,
  maskSecret,
  type DuplicatePair,
  type PersonRecord,
  type TimelineEntry,
} from "./types";

interface Entity360ProfileProps {
  initialPeople: PersonRecord[];
  duplicatePair: DuplicatePair;
  showSymbols: boolean;
  onNotify: (message: string) => void;
}

type PeopleMode = "list" | "query" | "profile";

const LIFECYCLE_STAGES = [
  "Registo",
  "Triagem",
  "Ativo",
  "Validação",
  "Concluído",
];

export function Entity360Profile({
  initialPeople,
  duplicatePair,
  showSymbols,
  onNotify,
}: Entity360ProfileProps) {
  const [mode, setMode] = useState<PeopleMode>("list");
  const [people, setPeople] = useState<PersonRecord[]>(initialPeople);
  const [selectedPersonId, setSelectedPersonId] = useState<string>(
    initialPeople[0]?.id ?? "",
  );
  const [merged, setMerged] = useState(false);

  // Query Builder state (4+8)
  const [queryText, setQueryText] = useState("");
  const [queryUnit, setQueryUnit] = useState("Todas");
  const [queryStatus, setQueryStatus] = useState("Todos");
  const [queryCompliance, setQueryCompliance] = useState("Todas");

  // Profile 360 state
  const [revealTaxId, setRevealTaxId] = useState(false);
  const [timelineFilter, setTimelineFilter] = useState<string>("Todas");
  const [draftEmail, setDraftEmail] = useState<string | null>(null);
  const [draftPhone, setDraftPhone] = useState<string | null>(null);
  const [draftChannel, setDraftChannel] = useState<string | null>(null);

  const selectedPerson =
    people.find((p) => p.id === selectedPersonId) ?? people[0];

  const queryResults = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return people.filter((p) => {
      if (queryUnit !== "Todas" && p.unit !== queryUnit) return false;
      if (queryStatus !== "Todos" && p.status !== queryStatus) return false;
      if (queryCompliance !== "Todas" && p.compliance !== queryCompliance)
        return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        p.sector.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q)
      );
    });
  }, [people, queryText, queryUnit, queryStatus, queryCompliance]);

  const filteredTimeline = useMemo(() => {
    if (!selectedPerson) return [];
    if (timelineFilter === "Todas") return selectedPerson.timeline;
    return selectedPerson.timeline.filter((t) => t.kind === timelineFilter);
  }, [selectedPerson, timelineFilter]);

  const openProfile = (personId: string) => {
    setSelectedPersonId(personId);
    setDraftEmail(null);
    setDraftPhone(null);
    setDraftChannel(null);
    setMode("profile");
  };

  const saveProfileEdits = () => {
    if (!selectedPerson) return;
    const nextEmail = draftEmail ?? selectedPerson.email;
    const nextPhone = draftPhone ?? selectedPerson.phone;
    const nextChannel = draftChannel ?? selectedPerson.channel;
    const newEntry: TimelineEntry = {
      id: `TL-${Date.now()}`,
      date: "2026-11-13",
      kind: "Edição",
      text: "Dados de contacto atualizados na Ficha 360.",
    };

    setPeople((prev) =>
      prev.map((p) =>
        p.id === selectedPerson.id
          ? {
              ...p,
              email: nextEmail,
              phone: nextPhone,
              channel: nextChannel,
              timeline: [newEntry, ...p.timeline],
            }
          : p,
      ),
    );
    setDraftEmail(null);
    setDraftPhone(null);
    setDraftChannel(null);
    onNotify(`Ficha de ${selectedPerson.name} guardada com sucesso.`);
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Summary: Mode switcher + DuplicateMergeBanner */}
      <section
        data-region="summary"
        aria-label="Navegação de entidades e fusão de duplicados"
        className="flex flex-col gap-4"
      >
        <div className="du-bento-card flex-row flex-wrap items-center justify-between">
          <div>
            <h2 className="du-bento-title">Diretório e Ficha 360</h2>
            <p className="du-bento-subtle">
              Alterne entre lista operacional, consulta avançada e ficha individual
            </p>
          </div>
          <div className="du-bento-seg" role="tablist" aria-label="Modo de visualização">
            <Button
              type="button"
              role="tab"
              variant="ghost"
              aria-selected={mode === "list"}
              aria-pressed={mode === "list"}
              onClick={() => setMode("list")}
              className="du-bento-seg-btn"
            >
              Lista (8+4)
            </Button>
            <Button
              type="button"
              role="tab"
              variant="ghost"
              aria-selected={mode === "query"}
              aria-pressed={mode === "query"}
              onClick={() => setMode("query")}
              className="du-bento-seg-btn"
            >
              Consulta (4+8)
            </Button>
            <Button
              type="button"
              role="tab"
              variant="ghost"
              aria-selected={mode === "profile"}
              aria-pressed={mode === "profile"}
              onClick={() => setMode("profile")}
              className="du-bento-seg-btn"
            >
              Ficha 360
            </Button>
          </div>
        </div>

        {/* DuplicateMergeBanner (shown in list mode when not yet merged) */}
        {mode === "list" && !merged && (
          <article className="du-bento-card du-bento-card-attention">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <ArrowsMerge className="size-5" aria-hidden="true" />
                <div>
                  <h2 className="du-bento-section-title">
                    Possível duplicado detetado
                  </h2>
                  <p className="text-xs opacity-85">
                    Dois registos partilham o mesmo endereço de email na Unidade Centro.
                  </p>
                </div>
              </div>
              <Button
                type="button"
                onClick={() => {
                  setMerged(true);
                  onNotify(
                    `Registos ${duplicatePair.left.id} e ${duplicatePair.right.id} fundidos com segurança.`,
                  );
                }}
                className="min-h-10 rounded-full"
              >
                <ArrowsMerge className="size-4" aria-hidden="true" />
                Fundir em {duplicatePair.left.id}
              </Button>
            </div>

            <div className="du-bento-merge-slots">
              <div className="rounded-bento-md bg-bento-card p-3.5 text-bento-ink">
                <div className="du-bento-row-between">
                  <strong className="text-sm">{duplicatePair.left.name}</strong>
                  <span className="du-bento-pill du-bento-pill-strong">Principal</span>
                </div>
                <p className="du-bento-subtle mt-1">
                  {duplicatePair.left.id} · {duplicatePair.left.email}
                </p>
                <p className="du-bento-subtle">
                  Atualizado em {duplicatePair.left.updated}
                </p>
              </div>
              <div className="rounded-bento-md bg-bento-card p-3.5 text-bento-ink">
                <div className="du-bento-row-between">
                  <strong className="text-sm">{duplicatePair.right.name}</strong>
                  <span className="du-bento-pill du-bento-pill-neutral">Secundário</span>
                </div>
                <p className="du-bento-subtle mt-1">
                  {duplicatePair.right.id} · {duplicatePair.right.email}
                </p>
                <p className="du-bento-subtle">
                  Atualizado em {duplicatePair.right.updated}
                </p>
              </div>
            </div>
          </article>
        )}
      </section>

      {/* Content: Active Mode */}
      <section data-region="content" aria-label="Conteúdo de entidades">
        {/* Mode 1: List 8+4 */}
        {mode === "list" && (
          <div className="du-bento-12">
            <article className="du-bento-card du-bento12-span-8">
              <h2 className="du-bento-title">Entidades registadas</h2>
              <div className="overflow-x-auto rounded-bento-md border border-bento-border">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-bento-muted">
                      <TableHead>Entidade</TableHead>
                      <TableHead>Unidade</TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead>Conformidade</TableHead>
                      <TableHead className="text-right">Ação</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {people.map((person) => {
                      const isSelected = selectedPerson?.id === person.id;
                      return (
                        <TableRow
                          key={person.id}
                          className={cn(isSelected && "bg-bento-p-soft")}
                        >
                          <TableCell>
                            <div className="flex items-center gap-2.5">
                              <span
                                className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-bento-p-soft text-xs font-bold text-bento-p-ink"
                                aria-hidden="true"
                              >
                                {person.initials}
                              </span>
                              <div>
                                <div className="font-semibold text-bento-ink">
                                  {person.name}
                                </div>
                                <div className="du-bento-subtle">{person.id}</div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>{person.unit}</TableCell>
                          <TableCell>
                            <span className={getStatusPillClass(person.status)}>
                              {showSymbols && (
                                <span className="mr-1" aria-hidden="true">
                                  {getStatusSymbol(person.status)}
                                </span>
                              )}
                              {person.status}
                            </span>
                          </TableCell>
                          <TableCell>
                            <span className={getStatusPillClass(person.compliance)}>
                              {person.compliance}
                            </span>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              type="button"
                              variant={isSelected ? "default" : "outline"}
                              size="sm"
                              onClick={() => setSelectedPersonId(person.id)}
                              className="min-h-9 rounded-full"
                            >
                              Selecionar
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </article>

            {selectedPerson && (
              <aside className="du-bento-card du-bento12-span-4 justify-between">
                <div className="flex flex-col gap-3">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex size-12 items-center justify-center rounded-full bg-bento-ink text-sm font-bold text-bento-ink-fg">
                      {selectedPerson.initials}
                    </span>
                    <div>
                      <h2 className="du-bento-title">{selectedPerson.name}</h2>
                      <p className="du-bento-subtle">
                        {selectedPerson.id} · {selectedPerson.sector}
                      </p>
                    </div>
                  </div>
                  <div className="du-bento-soft-panel">
                    <div className="du-bento-row-between text-sm">
                      <span className="text-bento-subtle">Email</span>
                      <span className="truncate font-medium text-bento-ink">
                        {selectedPerson.email}
                      </span>
                    </div>
                    <div className="du-bento-row-between text-sm">
                      <span className="text-bento-subtle">Telefone</span>
                      <span className="font-medium text-bento-ink">
                        {selectedPerson.phone}
                      </span>
                    </div>
                    <div className="du-bento-row-between text-sm">
                      <span className="text-bento-subtle">Canal</span>
                      <span className="font-medium text-bento-ink">
                        {selectedPerson.channel}
                      </span>
                    </div>
                  </div>
                </div>
                <Button
                  type="button"
                  onClick={() => openProfile(selectedPerson.id)}
                  className="min-h-10 w-full rounded-full"
                >
                  <UserCircle className="size-4" aria-hidden="true" />
                  Abrir Ficha 360 completa
                </Button>
              </aside>
            )}
          </div>
        )}

        {/* Mode 2: QueryBuilderMasterDetail (4+8) */}
        {mode === "query" && (
          <div className="du-bento-12">
            <aside className="du-bento-card du-bento12-span-4">
              <div className="flex items-center gap-2">
                <MagnifyingGlass className="size-5 text-bento-p" aria-hidden="true" />
                <h2 className="du-bento-title">Construtor de consulta</h2>
              </div>

              <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor="q-search" className="text-xs font-semibold text-bento-label">
                    Termo livre
                  </label>
                  <Input
                    id="q-search"
                    type="search"
                    value={queryText}
                    onChange={(e) => setQueryText(e.target.value)}
                    placeholder="Nome, código ou setor..."
                    className="min-h-10 rounded-bento-sm bg-bento-muted"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="q-unit" className="text-xs font-semibold text-bento-label">
                    Unidade operacional
                  </label>
                  <select
                    id="q-unit"
                    value={queryUnit}
                    onChange={(e) => setQueryUnit(e.target.value)}
                    className="min-h-10 rounded-bento-sm border border-bento-border bg-bento-muted px-3 text-sm text-bento-ink"
                  >
                    <option value="Todas">Todas as unidades</option>
                    <option value="Unidade Norte">Unidade Norte</option>
                    <option value="Unidade Centro">Unidade Centro</option>
                    <option value="Unidade Sul">Unidade Sul</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="q-status" className="text-xs font-semibold text-bento-label">
                    Estado
                  </label>
                  <select
                    id="q-status"
                    value={queryStatus}
                    onChange={(e) => setQueryStatus(e.target.value)}
                    className="min-h-10 rounded-bento-sm border border-bento-border bg-bento-muted px-3 text-sm text-bento-ink"
                  >
                    <option value="Todos">Todos os estados</option>
                    <option value="Ativo">Ativo</option>
                    <option value="Em atenção">Em atenção</option>
                    <option value="Concluído">Concluído</option>
                    <option value="Pendente">Pendente</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="q-compliance" className="text-xs font-semibold text-bento-label">
                    Conformidade documental
                  </label>
                  <select
                    id="q-compliance"
                    value={queryCompliance}
                    onChange={(e) => setQueryCompliance(e.target.value)}
                    className="min-h-10 rounded-bento-sm border border-bento-border bg-bento-muted px-3 text-sm text-bento-ink"
                  >
                    <option value="Todas">Todas</option>
                    <option value="Completa">Completa</option>
                    <option value="Em falta">Em falta</option>
                  </select>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setQueryText("");
                    setQueryUnit("Todas");
                    setQueryStatus("Todos");
                    setQueryCompliance("Todas");
                  }}
                  className="min-h-10 rounded-full"
                >
                  Limpar filtros
                </Button>
              </div>
            </aside>

            <article className="du-bento-card du-bento12-span-8">
              <div className="du-bento-row-between">
                <h2 className="du-bento-title">Resultados da consulta</h2>
                <span className="du-bento-pill du-bento-pill-soft">
                  {queryResults.length} entidade(s)
                </span>
              </div>

              <div className="flex flex-col gap-2.5">
                {queryResults.map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-bento-md bg-bento-muted px-4 py-3"
                  >
                    <div className="flex items-center gap-3">
                      <span className="inline-flex size-10 items-center justify-center rounded-full bg-bento-p-soft text-xs font-bold text-bento-p-ink">
                        {p.initials}
                      </span>
                      <div>
                        <strong className="text-sm text-bento-ink">{p.name}</strong>
                        <p className="du-bento-subtle">
                          {p.id} · {p.unit} · {p.sector}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={getStatusPillClass(p.status)}>{p.status}</span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openProfile(p.id)}
                        className="min-h-9 rounded-full"
                      >
                        Ficha 360
                      </Button>
                    </div>
                  </div>
                ))}
                {queryResults.length === 0 && (
                  <p className="py-6 text-center text-sm text-bento-subtle">
                    Nenhuma entidade corresponde aos filtros selecionados.
                  </p>
                )}
              </div>
            </article>
          </div>
        )}

        {/* Mode 3: Entity360Profile */}
        {mode === "profile" && selectedPerson && (
          <div className="du-bento-12">
            {/* Header + LifecycleStagesBar */}
            <article className="du-bento-card du-bento12-span-12">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="inline-flex size-12 items-center justify-center rounded-full bg-bento-ink text-sm font-bold text-bento-ink-fg">
                    {selectedPerson.initials}
                  </span>
                  <div>
                    <h2 className="du-bento-title">{selectedPerson.name}</h2>
                    <p className="du-bento-subtle">
                      {selectedPerson.id} · {selectedPerson.unit} · {selectedPerson.sector}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label htmlFor="profile-switch" className="sr-only">
                    Escolher entidade
                  </label>
                  <select
                    id="profile-switch"
                    value={selectedPerson.id}
                    onChange={(e) => openProfile(e.target.value)}
                    className="min-h-10 rounded-full border border-bento-border bg-bento-muted px-3 text-sm text-bento-ink"
                  >
                    {people.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.id})
                      </option>
                    ))}
                  </select>
                  <span className={getStatusPillClass(selectedPerson.status)}>
                    {selectedPerson.status}
                  </span>
                </div>
              </div>

              {/* LifecycleStagesBar */}
              <div
                className="grid grid-cols-2 gap-2 sm:grid-cols-5"
                role="list"
                aria-label="Fases do ciclo de vida"
              >
                {LIFECYCLE_STAGES.map((stage, idx) => {
                  const isDone = idx < selectedPerson.stageIndex;
                  const isActive = idx === selectedPerson.stageIndex;
                  return (
                    <div
                      key={stage}
                      role="listitem"
                      className={cn(
                        "flex items-center gap-2 rounded-bento-sm px-3 py-2.5 text-xs font-semibold",
                        isActive
                          ? "bg-bento-p text-bento-p-fg"
                          : isDone
                            ? "bg-bento-p-soft text-bento-p-ink"
                            : "bg-bento-muted text-bento-subtle",
                      )}
                    >
                      <CheckCircle className="size-4 shrink-0" aria-hidden="true" />
                      <span>{stage}</span>
                    </div>
                  );
                })}
              </div>
            </article>

            {/* 4 Editable Field Groups (8 cols) */}
            <article className="du-bento-card du-bento12-span-8">
              <div className="du-bento-row-between">
                <h2 className="du-bento-title">Dados da entidade (4 grupos)</h2>
                <Button
                  type="button"
                  size="sm"
                  onClick={saveProfileEdits}
                  className="min-h-10 rounded-full"
                >
                  <FloppyDisk className="size-4" aria-hidden="true" />
                  Guardar ficha
                </Button>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="du-bento-soft-panel">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-bento-subtle">
                    1. Identificação
                  </h3>
                  <p className="text-sm font-semibold text-bento-ink">
                    {selectedPerson.name}
                  </p>
                  <p className="du-bento-subtle">Código: {selectedPerson.id}</p>
                </div>

                <div className="du-bento-soft-panel">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-bento-subtle">
                    2. Contactos
                  </h3>
                  <label htmlFor="p360-email" className="text-xs text-bento-label">
                    Email
                  </label>
                  <Input
                    id="p360-email"
                    value={draftEmail ?? selectedPerson.email}
                    onChange={(e) => setDraftEmail(e.target.value)}
                    className="min-h-10 bg-bento-card"
                  />
                  <label htmlFor="p360-phone" className="text-xs text-bento-label">
                    Telefone
                  </label>
                  <Input
                    id="p360-phone"
                    value={draftPhone ?? selectedPerson.phone}
                    onChange={(e) => setDraftPhone(e.target.value)}
                    className="min-h-10 bg-bento-card"
                  />
                </div>

                <div className="du-bento-soft-panel">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-bento-subtle">
                    3. Enquadramento
                  </h3>
                  <p className="text-sm text-bento-ink">
                    {selectedPerson.unit} · {selectedPerson.sector}
                  </p>
                  <label htmlFor="p360-channel" className="text-xs text-bento-label">
                    Canal preferencial
                  </label>
                  <Input
                    id="p360-channel"
                    value={draftChannel ?? selectedPerson.channel}
                    onChange={(e) => setDraftChannel(e.target.value)}
                    className="min-h-10 bg-bento-card"
                  />
                </div>

                <div className="du-bento-soft-panel justify-between">
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-bento-subtle">
                      4. Privacidade & Identificador
                    </h3>
                    <p className="mt-2 text-sm font-semibold tabular-nums text-bento-ink">
                      {revealTaxId
                        ? selectedPerson.taxId
                        : maskSecret(selectedPerson.taxId)}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-pressed={revealTaxId}
                    onClick={() => setRevealTaxId((v) => !v)}
                    className="min-h-10 w-fit rounded-full"
                  >
                    {revealTaxId ? (
                      <EyeSlash className="size-4" aria-hidden="true" />
                    ) : (
                      <Eye className="size-4" aria-hidden="true" />
                    )}
                    {revealTaxId ? "Ocultar NIF" : "Mostrar NIF"}
                  </Button>
                </div>
              </div>
            </article>

            {/* AuditTimeline (4 cols) */}
            <aside className="du-bento-card du-bento12-span-4">
              <h2 className="du-bento-title">Histórico de auditoria</h2>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar histórico">
                {(["Todas", "Validação", "Comunicação", "Edição"] as const).map((k) => (
                  <Button
                    key={k}
                    type="button"
                    variant={timelineFilter === k ? "default" : "outline"}
                    size="sm"
                    aria-pressed={timelineFilter === k}
                    onClick={() => setTimelineFilter(k)}
                    className="min-h-9 rounded-full"
                  >
                    {k}
                  </Button>
                ))}
              </div>

              <div className="flex flex-col gap-2.5">
                {filteredTimeline.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-bento-sm bg-bento-muted p-3"
                  >
                    <div className="du-bento-row-between">
                      <span className="du-bento-pill du-bento-pill-soft">
                        {entry.kind}
                      </span>
                      <span className="du-bento-subtle tabular-nums">{entry.date}</span>
                    </div>
                    <p className="mt-2 text-sm text-bento-ink">{entry.text}</p>
                  </div>
                ))}
                {filteredTimeline.length === 0 && (
                  <p className="text-sm text-bento-subtle">
                    Sem registos para o filtro selecionado.
                  </p>
                )}
              </div>
            </aside>
          </div>
        )}
      </section>
    </div>
  );
}
