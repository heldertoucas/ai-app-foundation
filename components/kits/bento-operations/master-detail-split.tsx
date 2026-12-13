"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle,
  Eye,
  EyeSlash,
  FileText,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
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
  type QueueItem,
} from "./types";

interface MasterDetailSplitProps {
  initialItems: QueueItem[];
  showSymbols: boolean;
  onNotify: (message: string) => void;
}

export function MasterDetailSplit({
  initialItems,
  showSymbols,
  onNotify,
}: MasterDetailSplitProps) {
  const [items, setItems] = useState<QueueItem[]>(initialItems);
  const [statusFilter, setStatusFilter] = useState<string>("Todos");
  const [sortBy, setSortBy] = useState<"priority" | "submitted">("priority");
  const [selectedId, setSelectedId] = useState<string>(initialItems[0]?.id ?? "");
  const [revealSensitive, setRevealSensitive] = useState(false);
  const [pendingAction, setPendingAction] = useState<"approve" | "archive" | null>(
    null,
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [dispatchNote, setDispatchNote] = useState("");

  const filteredItems = useMemo(() => {
    const base =
      statusFilter === "Todos"
        ? items
        : items.filter((item) => item.status === statusFilter);
    return [...base].sort((a, b) => {
      if (sortBy === "priority") return b.score - a.score;
      return b.submitted.localeCompare(a.submitted);
    });
  }, [items, statusFilter, sortBy]);

  const selectedItem =
    items.find((item) => item.id === selectedId) ?? filteredItems[0] ?? items[0];

  const stats = useMemo(() => {
    const pendingValidation = items.filter((i) => i.status === "Por validar").length;
    const highPriority = items.filter((i) => i.priority === 3).length;
    const ready = items.filter((i) => i.status === "Pronto").length;
    const withMissing = items.filter((i) => i.missing.length > 0).length;
    return { pendingValidation, highPriority, ready, withMissing };
  }, [items]);

  const applyQueueStatus = (nextStatus: QueueItem["status"], note?: string) => {
    if (!selectedItem) return;
    setItems((prev) =>
      prev.map((item) =>
        item.id === selectedItem.id
          ? {
              ...item,
              status: nextStatus,
              diagnostic: note?.trim()
                ? `${item.diagnostic} Despacho: ${note.trim()}`
                : item.diagnostic,
            }
          : item,
      ),
    );
    setPendingAction(null);
    setModalOpen(false);
    setDispatchNote("");
    onNotify(`Pedido ${selectedItem.id} atualizado para "${nextStatus}".`);
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Summary: BentoHighlightRow (4 + 2 + 2 + 4, hideable via appearance popover) */}
      <section
        data-region="summary"
        aria-label="Destaques da fila de triagem"
        className="du-bento-12 du-bento-highlights"
      >
        <article className="du-bento-card du-bento-card-primary du-bento12-span-4 justify-between">
          <p className="du-bento-subtle">Fila ativa</p>
          <p className="du-bento-kpi-value">{items.length}</p>
          <p className="text-sm">
            {stats.pendingValidation} pedido(s) por validar hoje
          </p>
        </article>

        <article className="du-bento-card du-bento12-span-2 justify-between">
          <p className="du-bento-subtle">Prioridade alta</p>
          <p className="du-bento-kpi-value">{stats.highPriority}</p>
          <span className="du-bento-pill du-bento-pill-danger w-fit">Nível 3</span>
        </article>

        <article className="du-bento-card du-bento12-span-2 justify-between">
          <p className="du-bento-subtle">Prontos</p>
          <p className="du-bento-kpi-value">{stats.ready}</p>
          <span className="du-bento-pill du-bento-pill-extra w-fit">Sem bloqueios</span>
        </article>

        <article className="du-bento-card du-bento-card-attention du-bento12-span-4 justify-between">
          <p className="text-xs font-semibold">Documentação em falta</p>
          <p className="du-bento-kpi-value">{stats.withMissing}</p>
          <p className="text-sm">
            Requerem anexos antes de aprovação definitiva
          </p>
        </article>
      </section>

      {/* Content: MasterDetailSplit (8 + 4) */}
      <section
        data-region="content"
        aria-label="Fila de pedidos e inspetor lateral"
        className="du-bento-12"
      >
        {/* Master (8 cols) */}
        <article className="du-bento-card du-bento12-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="du-bento-title">Pedidos em fila</h2>
              <p className="du-bento-subtle">
                {filteredItems.length} pedido(s) visível(eis)
              </p>
            </div>
            <div className="du-bento-seg" role="group" aria-label="Ordenação da fila">
              <Button
                type="button"
                variant="ghost"
                aria-pressed={sortBy === "priority"}
                onClick={() => setSortBy("priority")}
                className="du-bento-seg-btn"
              >
                Por prioridade
              </Button>
              <Button
                type="button"
                variant="ghost"
                aria-pressed={sortBy === "submitted"}
                onClick={() => setSortBy("submitted")}
                className="du-bento-seg-btn"
              >
                Mais recentes
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por estado">
            {(["Todos", "Por validar", "Em análise", "Pronto", "Aprovado"] as const).map(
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

          <div className="overflow-x-auto rounded-bento-md border border-bento-border">
            <Table>
              <TableHeader>
                <TableRow className="bg-bento-muted">
                  <TableHead>Pedido</TableHead>
                  <TableHead>Prioridade</TableHead>
                  <TableHead>Em falta</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Inspecionar</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredItems.map((item) => {
                  const isSelected = selectedItem?.id === item.id;
                  return (
                    <TableRow
                      key={item.id}
                      className={cn(isSelected && "bg-bento-p-soft")}
                    >
                      <TableCell>
                        <div className="font-semibold text-bento-ink">{item.entity}</div>
                        <div className="du-bento-subtle">
                          {item.id} · {item.category}
                        </div>
                      </TableCell>
                      <TableCell>
                        {/* PrioritySignalCell: 3 bars + numeric score */}
                        <div
                          className="flex items-center gap-2"
                          aria-label={`Prioridade nível ${item.priority}, pontuação ${item.score}`}
                        >
                          <span className="inline-flex items-end gap-0.5" aria-hidden="true">
                            <span
                              className={cn(
                                "h-2 w-1 rounded-xs",
                                item.priority >= 1 ? "bg-bento-p" : "bg-bento-pill",
                              )}
                            />
                            <span
                              className={cn(
                                "h-3 w-1 rounded-xs",
                                item.priority >= 2 ? "bg-bento-p" : "bg-bento-pill",
                              )}
                            />
                            <span
                              className={cn(
                                "h-4 w-1 rounded-xs",
                                item.priority >= 3 ? "bg-bento-p" : "bg-bento-pill",
                              )}
                            />
                          </span>
                          <span className="text-sm font-semibold tabular-nums text-bento-ink">
                            {item.score}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        {/* MissingDataCell */}
                        {item.missing.length > 0 ? (
                          <span className="du-bento-pill du-bento-pill-danger">
                            {item.missing.length} em falta
                          </span>
                        ) : (
                          <span className="du-bento-pill du-bento-pill-extra">
                            Completo
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <span className={getStatusPillClass(item.status)}>
                          {showSymbols && (
                            <span className="mr-1" aria-hidden="true">
                              {getStatusSymbol(item.status)}
                            </span>
                          )}
                          {item.status}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          variant={isSelected ? "default" : "outline"}
                          size="sm"
                          aria-pressed={isSelected}
                          onClick={() => {
                            setSelectedId(item.id);
                            setPendingAction(null);
                          }}
                          className="min-h-9 rounded-full"
                        >
                          {isSelected ? "Aberto" : "Ver"}
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </article>

        {/* Detail: InspectorCard (4 cols) */}
        {selectedItem && (
          <aside
            className="du-bento-card du-bento12-span-4 justify-between"
            aria-label={`Inspetor do pedido ${selectedItem.id}`}
          >
            <div className="flex flex-col gap-4">
              <div className="du-bento-row-between">
                <div>
                  <p className="du-bento-subtle">
                    {selectedItem.id} · {selectedItem.code}
                  </p>
                  <h2 className="du-bento-title">{selectedItem.entity}</h2>
                </div>
                <span className={getStatusPillClass(selectedItem.status)}>
                  {selectedItem.status}
                </span>
              </div>

              {/* Key-value cells with masked sensitive field */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-bento-sm bg-bento-muted p-3">
                  <span className="du-bento-subtle">Unidade</span>
                  <p className="text-sm font-semibold text-bento-ink">
                    {selectedItem.unit}
                  </p>
                </div>
                <div className="rounded-bento-sm bg-bento-muted p-3">
                  <span className="du-bento-subtle">Submetido</span>
                  <p className="text-sm font-semibold tabular-nums text-bento-ink">
                    {selectedItem.submitted}
                  </p>
                </div>
                <div className="col-span-2 flex items-center justify-between gap-2 rounded-bento-sm bg-bento-muted p-3">
                  <div>
                    <span className="du-bento-subtle">Identificador Fiscal</span>
                    <p className="text-sm font-semibold tabular-nums text-bento-ink">
                      {revealSensitive
                        ? selectedItem.taxId
                        : maskSecret(selectedItem.taxId)}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-pressed={revealSensitive}
                    onClick={() => setRevealSensitive((v) => !v)}
                    className="min-h-9 rounded-full"
                  >
                    {revealSensitive ? (
                      <EyeSlash className="size-4" aria-hidden="true" />
                    ) : (
                      <Eye className="size-4" aria-hidden="true" />
                    )}
                    {revealSensitive ? "Ocultar" : "Mostrar"}
                  </Button>
                </div>
              </div>

              {/* Missing tags */}
              <div className="flex flex-col gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-bento-subtle">
                  Requisitos pendentes
                </h3>
                {selectedItem.missing.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedItem.missing.map((m) => (
                      <span
                        key={m}
                        className="du-bento-pill du-bento-pill-danger"
                      >
                        <WarningCircle className="mr-1 size-3.5" aria-hidden="true" />
                        {m}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-bento-label">
                    Sem documentos em falta.
                  </p>
                )}
              </div>

              {/* Diagnostic block */}
              <div className="du-bento-soft-panel">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-bento-subtle">
                  Diagnóstico operacional
                </h3>
                <p className="text-sm text-bento-ink">{selectedItem.diagnostic}</p>
              </div>
            </div>

            {/* InlineConfirmBar & Action Buttons */}
            <div className="flex flex-col gap-2.5 pt-2">
              {pendingAction && (
                <div
                  className="du-bento-confirm-bar"
                  role="alertdialog"
                  aria-label="Confirmar decisão"
                >
                  <span className="text-xs">
                    {pendingAction === "approve"
                      ? `Confirmar aprovação de ${selectedItem.id}?`
                      : `Confirmar arquivo de ${selectedItem.id}?`}
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setPendingAction(null)}
                      className="min-h-9 rounded-full"
                    >
                      Cancelar
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() =>
                        applyQueueStatus(
                          pendingAction === "approve" ? "Aprovado" : "Arquivado",
                        )
                      }
                      className="min-h-9 rounded-full"
                    >
                      Confirmar
                    </Button>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  onClick={() => setPendingAction("approve")}
                  className="min-h-10 flex-1 rounded-full"
                >
                  <CheckCircle className="size-4" aria-hidden="true" />
                  Aprovar
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setModalOpen(true)}
                  className="min-h-10 flex-1 rounded-full"
                >
                  <FileText className="size-4" aria-hidden="true" />
                  Despacho
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setPendingAction("archive")}
                  className="min-h-10 rounded-full"
                >
                  Arquivar
                </Button>
              </div>
            </div>
          </aside>
        )}
      </section>

      {/* ModalDialog for formal dispatch */}
      {modalOpen && selectedItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-bento-backdrop p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bento-dispatch-title"
        >
          <div className="du-bento-card w-full max-w-lg shadow-bento-lg">
            <div className="du-bento-row-between">
              <h2 id="bento-dispatch-title" className="du-bento-title">
                Registar deliberação · {selectedItem.id}
              </h2>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Fechar janela de deliberação"
                onClick={() => setModalOpen(false)}
                className="min-h-10 min-w-10 rounded-full"
              >
                <X className="size-5" aria-hidden="true" />
              </Button>
            </div>
            <p className="du-bento-subtle">
              Adicione uma nota de despacho para {selectedItem.entity}.
            </p>
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="bento-dispatch-note"
                className="text-xs font-semibold text-bento-label"
              >
                Nota de despacho
              </label>
              <textarea
                id="bento-dispatch-note"
                rows={4}
                value={dispatchNote}
                onChange={(e) => setDispatchNote(e.target.value)}
                placeholder="Escreva a justificação operacional..."
                className="w-full rounded-bento-sm border border-bento-border bg-bento-muted p-3 text-sm text-bento-ink outline-none focus-visible:border-bento-p"
              />
            </div>
            <div className="du-bento-row-between">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
                className="min-h-10 rounded-full"
              >
                Cancelar
              </Button>
              <Button
                type="button"
                onClick={() => applyQueueStatus("Aprovado", dispatchNote)}
                className="min-h-10 rounded-full"
              >
                Confirmar despacho
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
