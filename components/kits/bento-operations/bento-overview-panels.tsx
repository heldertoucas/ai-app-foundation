"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  CalendarBlank,
  CheckCircle,
  Clock,
  DotsThree,
  FilePlus,
  ListChecks,
  Table as TableIcon,
  Users,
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import {
  getStatusPillClass,
  getStatusSymbol,
  type BacklogItem,
  type BentoViewId,
  type KpiSlide,
  type LiveSpotlight,
  type OperationalRow,
  type ScheduleSlot,
} from "./types";

interface BentoOverviewPanelsProps {
  kpiSlides: KpiSlide[];
  initialBacklog: BacklogItem[];
  spotlight: LiveSpotlight;
  schedule: ScheduleSlot[];
  initialRows: OperationalRow[];
  showSymbols: boolean;
  onNavigate: (view: BentoViewId) => void;
  onNotify: (message: string) => void;
}

export function BentoOverviewPanels({
  kpiSlides,
  initialBacklog,
  spotlight,
  schedule,
  initialRows,
  showSymbols,
  onNavigate,
  onNotify,
}: BentoOverviewPanelsProps) {
  const [slideIdx, setSlideIdx] = useState(0);
  const [activeBarIdx, setActiveBarIdx] = useState(10);
  const [backlog, setBacklog] = useState<BacklogItem[]>(initialBacklog);
  const [selectedSlotId, setSelectedSlotId] = useState<string>(schedule[0]?.id ?? "");
  const [rows, setRows] = useState<OperationalRow[]>(initialRows);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("Todos");

  const activeSlide = kpiSlides[slideIdx] ?? kpiSlides[0];
  const activeBar = activeSlide?.bars[activeBarIdx] ?? activeSlide?.bars[activeSlide.bars.length - 1];
  const openBacklogCount = backlog.filter((item) => !item.done).length;

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (statusFilter !== "Todos" && row.status !== statusFilter) return false;
      if (!q) return true;
      return (
        row.person.toLowerCase().includes(q) ||
        row.code.toLowerCase().includes(q) ||
        row.unit.toLowerCase().includes(q) ||
        row.program.toLowerCase().includes(q)
      );
    });
  }, [rows, search, statusFilter]);

  const toggleBacklogItem = (id: string) => {
    setBacklog((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const nextDone = !item.done;
        onNotify(
          nextDone
            ? `Item "${item.title}" marcado como resolvido.`
            : `Item "${item.title}" reaberto.`,
        );
        return { ...item, done: nextDone };
      }),
    );
  };

  const markRowComplete = (id: string) => {
    setRows((prev) =>
      prev.map((row) =>
        row.id === id ? { ...row, status: "Concluído", progress: 100 } : row,
      ),
    );
    onNotify(`Registo ${id} atualizado para Concluído.`);
  };

  return (
    <div className="flex flex-col gap-4">
      <section
        data-region="summary"
        aria-label="Resumo operacional"
        className="du-bento-12"
      >
        {/* 1. KpiCarouselCard (span 4, row 2) */}
        <article className="du-bento-card du-bento12-span-4 du-bento12-row-2 justify-between">
          <div className="flex flex-col gap-2">
            <div className="du-bento-row-between">
              <h2 className="du-bento-title">{activeSlide.title}</h2>
              <span className="du-bento-pill du-bento-pill-soft">
                {slideIdx + 1}/{kpiSlides.length}
              </span>
            </div>
            <p className="du-bento-giant-value">{activeSlide.value}</p>
            <p className="text-sm font-medium text-bento-p-ink">{activeSlide.delta}</p>
            <p className="du-bento-subtle">{activeSlide.caption}</p>
          </div>

          <div className="flex flex-col gap-2">
            <div className="du-bento-bars" role="group" aria-label="Evolução semanal">
              {activeSlide.bars.map((bar, idx) => {
                const isSelected = idx === activeBarIdx;
                const clampedPct = Math.max(8, Math.min(100, bar.pct));
                return (
                  <Button
                    key={bar.label}
                    type="button"
                    variant="ghost"
                    aria-pressed={isSelected}
                    aria-label={bar.detail}
                    onClick={() => setActiveBarIdx(idx)}
                    className="du-bento-bar-btn"
                  >
                    <svg
                      className="du-bento-bar-svg"
                      viewBox="0 0 100 100"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                    >
                      <rect
                        x="0"
                        y="0"
                        width="100"
                        height="100"
                        className="fill-bento-muted"
                      />
                      <rect
                        x="0"
                        y={100 - clampedPct}
                        width="100"
                        height={clampedPct}
                        className={isSelected ? "fill-bento-ink" : "fill-bento-p"}
                      />
                    </svg>
                    <span className="mt-1 text-center text-xs text-bento-subtle">
                      {bar.label}
                    </span>
                  </Button>
                );
              })}
            </div>
            <p className="du-bento-subtle" aria-live="polite">
              {activeBar?.detail}
            </p>
            <div className="du-bento-dots" role="group" aria-label="Indicadores KPI">
              {kpiSlides.map((slide, idx) => (
                <Button
                  key={slide.id}
                  type="button"
                  variant="ghost"
                  aria-pressed={idx === slideIdx}
                  aria-label={`Ver indicador ${slide.title}`}
                  onClick={() => {
                    setSlideIdx(idx);
                    setActiveBarIdx(slide.bars.length - 1);
                  }}
                  className="du-bento-dot"
                />
              ))}
            </div>
          </div>
        </article>

        {/* 2. ActionableBacklogCard (span 4) */}
        <article className="du-bento-card du-bento12-span-4">
          <div className="du-bento-row-between">
            <h2 className="du-bento-title">Por resolver</h2>
            <span className="du-bento-pill du-bento-pill-attention">
              {openBacklogCount} pendente(s)
            </span>
          </div>
          <div className="flex flex-col gap-2">
            {backlog.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-bento-sm bg-bento-muted px-3 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <p
                    className={cn(
                      "truncate text-sm font-medium text-bento-ink",
                      item.done && "line-through opacity-60",
                    )}
                  >
                    {item.title}
                  </p>
                  <p className="du-bento-subtle">
                    {item.owner} · {item.urgency}
                  </p>
                </div>
                <Button
                  type="button"
                  variant={item.done ? "secondary" : "outline"}
                  size="sm"
                  aria-pressed={item.done}
                  onClick={() => toggleBacklogItem(item.id)}
                  className="min-h-9 shrink-0 rounded-full"
                >
                  <CheckCircle className="size-4" aria-hidden="true" />
                  {item.done ? "Feito" : "Resolver"}
                </Button>
              </div>
            ))}
          </div>
        </article>

        {/* 3. LiveSpotlightCard (span 4) */}
        <article className="du-bento-card du-bento-card-primary du-bento12-span-4">
          <div className="du-bento-row-between">
            <div>
              <p className="du-bento-subtle">A decorrer · {spotlight.code}</p>
              <h2 className="du-bento-title">{spotlight.title}</h2>
            </div>
            <span className="du-bento-pill du-bento-pill-attention">Em curso</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="du-bento-spotlight-tile">
              <span className="text-xs opacity-80">Espaço</span>
              <strong className="truncate text-sm font-semibold">{spotlight.room}</strong>
            </div>
            <div className="du-bento-spotlight-tile">
              <span className="text-xs opacity-80">Acesso</span>
              <strong className="truncate text-sm font-semibold">{spotlight.accessPin}</strong>
            </div>
            <div className="du-bento-spotlight-tile">
              <span className="text-xs opacity-80">Presenças</span>
              <strong className="text-sm font-semibold">
                {spotlight.present}/{spotlight.capacity}
              </strong>
            </div>
            <div className="du-bento-spotlight-tile">
              <span className="text-xs opacity-80">Horário</span>
              <strong className="truncate text-sm font-semibold">{spotlight.timeWindow}</strong>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="du-bento-row-between text-xs">
              <span>Progresso da sessão</span>
              <span>{spotlight.progress}%</span>
            </div>
            <svg
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              className="h-2 w-full overflow-hidden rounded-full"
              role="img"
              aria-label={`Progresso da sessão: ${spotlight.progress}%`}
            >
              <rect x="0" y="0" width="100" height="6" className="fill-bento-p-dark" />
              <rect
                x="0"
                y="0"
                width={spotlight.progress}
                height="6"
                className="fill-bento-s"
              />
            </svg>
          </div>

          <div>
            <Button
              type="button"
              variant="secondary"
              onClick={() => onNavigate("catalog")}
              className="min-h-10 rounded-full"
            >
              Abrir presenças
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
          </div>
        </article>

        {/* 4. DayScheduleStrip (span 8) */}
        <article className="du-bento-card du-bento12-span-8">
          <div className="du-bento-row-between">
            <div className="flex items-center gap-2">
              <CalendarBlank className="size-5 text-bento-p" aria-hidden="true" />
              <h2 className="du-bento-title">Agenda do dia</h2>
            </div>
            <span className="du-bento-subtle">{schedule.length} blocos planeados</span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {schedule.map((slot) => {
              const isSelected = slot.id === selectedSlotId;
              return (
                <Button
                  key={slot.id}
                  type="button"
                  variant="ghost"
                  aria-pressed={isSelected}
                  onClick={() => {
                    setSelectedSlotId(slot.id);
                    onNotify(`Bloco selecionado: ${slot.time} — ${slot.title} (${slot.room}).`);
                  }}
                  className={cn(
                    "flex h-auto min-h-24 flex-col items-start justify-between gap-1.5 rounded-bento-md border p-3.5 text-left whitespace-normal",
                    isSelected
                      ? "border-bento-p bg-bento-p-soft text-bento-p-ink"
                      : "border-transparent bg-bento-muted text-bento-ink hover:border-bento-border",
                  )}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold">
                      <Clock className="size-3.5" aria-hidden="true" />
                      {slot.time}
                    </span>
                    <span className={getStatusPillClass(slot.status)}>
                      {showSymbols && <span aria-hidden="true">{getStatusSymbol(slot.status)}</span>}
                      {slot.status}
                    </span>
                  </div>
                  <strong className="line-clamp-2 text-sm font-semibold">{slot.title}</strong>
                  <span className="text-xs opacity-75">{slot.room}</span>
                </Button>
              );
            })}
          </div>
        </article>
      </section>

      <section
        data-region="content"
        aria-label="Conteúdo operacional"
        className="du-bento-12"
      >
        {/* 5. 4 Mosaicos CTA (5 + 3 + 2 + 2) */}
        <Button
          type="button"
          variant="ghost"
          onClick={() => onNavigate("forms")}
          className="du-bento-card du-bento-card-ink du-bento12-span-5 h-auto min-h-32 items-start justify-between text-left whitespace-normal hover:opacity-95"
        >
          <div className="flex w-full items-center justify-between">
            <span className="du-bento-pill du-bento-pill-soft">Ação rápida</span>
            <FilePlus className="size-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="du-bento-title">Novo registo guiado</h2>
            <p className="du-bento-subtle">
              Iniciar inscrição com resumo lateral fixo e modelos automáticos
            </p>
          </div>
        </Button>

        <Button
          type="button"
          variant="ghost"
          onClick={() => onNavigate("queue")}
          className="du-bento-card du-bento-card-attention du-bento12-span-3 h-auto min-h-32 items-start justify-between text-left whitespace-normal hover:opacity-95"
        >
          <div className="flex w-full items-center justify-between">
            <span className="du-bento-pill du-bento-pill-outline">Triagem</span>
            <ListChecks className="size-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="du-bento-title">Fila prioritária</h2>
            <p className="text-xs opacity-80">Validar pedidos pendentes</p>
          </div>
        </Button>

        <Button
          type="button"
          variant="ghost"
          onClick={() => onNavigate("people")}
          className="du-bento-card du-bento-card-soft du-bento12-span-2 h-auto min-h-32 items-start justify-between text-left whitespace-normal hover:opacity-95"
        >
          <Users className="size-5" aria-hidden="true" />
          <div>
            <h2 className="du-bento-section-title">Ficha 360</h2>
            <p className="text-xs opacity-80">Entidades e fusões</p>
          </div>
        </Button>

        <Button
          type="button"
          variant="ghost"
          onClick={() => onNavigate("data")}
          className="du-bento-card du-bento12-span-2 h-auto min-h-32 items-start justify-between text-left whitespace-normal hover:bg-bento-muted"
        >
          <TableIcon className="size-5 text-bento-p" aria-hidden="true" />
          <div>
            <h2 className="du-bento-section-title">Tabelas</h2>
            <p className="du-bento-subtle">Folha de cálculo</p>
          </div>
        </Button>

        {/* 6. OperationalGridTable (span 12) */}
        <article className="du-bento-card du-bento12-span-12">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="du-bento-title">Acompanhamento operacional</h2>
              <p className="du-bento-subtle">
                {filteredRows.length} de {rows.length} registos visíveis
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filtrar por entidade, unidade ou ação..."
                aria-label="Filtrar tabela operacional"
                className="min-h-10 w-64 rounded-full bg-bento-muted"
              />
              {(["Todos", "Ativo", "Em atenção", "Concluído", "Pendente"] as const).map(
                (st) => (
                  <Button
                    key={st}
                    type="button"
                    variant={statusFilter === st ? "default" : "outline"}
                    size="sm"
                    aria-pressed={statusFilter === st}
                    onClick={() => setStatusFilter(st)}
                    className="min-h-9 rounded-full"
                  >
                    {st}
                  </Button>
                ),
              )}
            </div>
          </div>

          <div className="overflow-x-auto rounded-bento-md border border-bento-border">
            <Table>
              <TableHeader>
                <TableRow className="bg-bento-muted">
                  <TableHead>Entidade</TableHead>
                  <TableHead>Unidade</TableHead>
                  <TableHead>Ação</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Progresso</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <span
                          className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-bento-p-soft text-xs font-bold text-bento-p-ink"
                          aria-hidden="true"
                        >
                          {row.initials}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-bento-ink">
                            {row.person}
                          </div>
                          <div className="du-bento-subtle">{row.code}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-bento-label">{row.unit}</TableCell>
                    <TableCell className="text-bento-ink">{row.program}</TableCell>
                    <TableCell>
                      <span className={getStatusPillClass(row.status)}>
                        {showSymbols && (
                          <span className="mr-1" aria-hidden="true">
                            {getStatusSymbol(row.status)}
                          </span>
                        )}
                        {row.status}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex min-w-28 items-center gap-2">
                        <svg
                          viewBox="0 0 100 8"
                          preserveAspectRatio="none"
                          className="h-2 flex-1 overflow-hidden rounded-full"
                          role="img"
                          aria-label={`Progresso de ${row.person}: ${row.progress}%`}
                        >
                          <rect x="0" y="0" width="100" height="8" className="fill-bento-pill" />
                          <rect
                            x="0"
                            y="0"
                            width={row.progress}
                            height="8"
                            className="fill-bento-p"
                          />
                        </svg>
                        <span className="text-xs font-medium tabular-nums text-bento-subtle">
                          {row.progress}%
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Abrir ações para ${row.person}`}
                            className="min-h-9 min-w-9 rounded-full"
                          >
                            <DotsThree className="size-5" aria-hidden="true" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => onNavigate("people")}>
                            Ver ficha 360
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => onNavigate("queue")}>
                            Abrir na fila
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => markRowComplete(row.id)}>
                            Marcar como concluído
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
                {filteredRows.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="py-8 text-center text-bento-subtle">
                      Nenhum registo encontrado para os critérios aplicados.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </article>
      </section>
    </div>
  );
}
