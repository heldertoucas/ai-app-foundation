"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  ArrowsDownUp,
  ArrowUp,
  ArrowDown,
  Columns,
  Eye,
  EyeSlash,
  Funnel,
  FloppyDisk,
  ArrowCounterClockwise,
  Plus,
  X,
  DownloadSimple,
  BookmarkSimple,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export interface SpreadsheetColumnDef {
  id: string;
  label: string;
  type: "entity" | "text" | "number" | "date" | "status";
  width?: number;
  pinned?: boolean;
  readOnly?: boolean;
  sensitive?: boolean;
}

export interface SpreadsheetRowData {
  id: string;
  entityCode?: string;
  [key: string]: string | number | undefined;
}

export type SpreadsheetFilterOp =
  | "contains"
  | "equals"
  | "not_contains"
  | "gt"
  | "lt"
  | "empty";

export interface SpreadsheetFilterRule {
  id: string;
  colId: string;
  op: SpreadsheetFilterOp;
  value: string;
}

export interface SpreadsheetSortSpec {
  id: string;
  dir: "asc" | "desc";
}

export interface SpreadsheetSavedView {
  id: string;
  label: string;
  quickStatus: string;
  rules: SpreadsheetFilterRule[];
  hiddenCols: Record<string, boolean>;
  density: "compact" | "normal" | "comfortable";
}

export interface SpreadsheetGridProps {
  title: string;
  domainLabel?: string;
  storageKey?: string;
  columns: SpreadsheetColumnDef[];
  initialRows: SpreadsheetRowData[];
  onCommitBatch?: (changes: Record<string, string | number>) => void;
  onRevealSensitiveChange?: (revealed: boolean) => void;
}

const FILTER_OPS: { id: SpreadsheetFilterOp; label: string }[] = [
  { id: "contains", label: "contém" },
  { id: "equals", label: "é igual a" },
  { id: "not_contains", label: "não contém" },
  { id: "gt", label: "maior que" },
  { id: "lt", label: "menor que" },
  { id: "empty", label: "está vazio" },
];

export function toColumnLetters(index: number): string {
  let n = Math.floor(index);
  if (!Number.isFinite(n) || n < 0) return "";
  let out = "";
  while (n >= 0) {
    out = String.fromCharCode(65 + (n % 26)) + out;
    n = Math.floor(n / 26) - 1;
  }
  return out;
}

export function maskSensitiveValue(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "—";
  if (trimmed.length <= 5) return "•••••";
  return `••••••${trimmed.slice(-3)}`;
}

export const makeCellKey = (rowId: string, colId: string): string =>
  JSON.stringify([rowId, colId]);

export function sanitizeCsvCell(raw: string | number | undefined): string {
  let str = String(raw ?? "");
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function clampColumnWidth(width: number): number {
  return Math.max(84, Math.min(440, Math.round(Number(width) || 150)));
}

const sheetRegistry = new Map<string, CSSStyleSheet>();

export function syncSpreadsheetColumnTracks(
  gridId: string,
  widthsPx: number[],
): () => void {
  if (
    typeof document === "undefined" ||
    !("adoptedStyleSheets" in document) ||
    typeof CSSStyleSheet === "undefined"
  ) {
    return () => undefined;
  }
  const safeId = /^[a-zA-Z0-9_-]+$/.test(gridId) ? gridId : "du-sheet-safe";
  const escapedId =
    typeof CSS !== "undefined" && typeof CSS.escape === "function"
      ? CSS.escape(safeId)
      : safeId;
  let sheet = sheetRegistry.get(safeId);
  if (!sheet) {
    sheet = new CSSStyleSheet();
    sheetRegistry.set(safeId, sheet);
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  }
  const tracks = [
    "48px",
    ...widthsPx.map((w) => `${clampColumnWidth(w)}px`),
  ].join(" ");
  const rule = `[data-sheet-id="${escapedId}"] .du-sheet-row { grid-template-columns: ${tracks}; }`;
  try {
    while (sheet.cssRules.length > 0) sheet.deleteRule(0);
    sheet.insertRule(rule, 0);
  } catch {
    /* ignore CSSOM parse error */
  }
  return () => {
    const active = sheetRegistry.get(safeId);
    if (active) {
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter(
        (s) => s !== active,
      );
      sheetRegistry.delete(safeId);
    }
  };
}

export function nextMultiSortState(
  prev: SpreadsheetSortSpec[],
  colId: string,
  shiftKey: boolean,
): SpreadsheetSortSpec[] {
  const idx = prev.findIndex((s) => s.id === colId);
  if (idx === -1) {
    return shiftKey
      ? [...prev, { id: colId, dir: "asc" }]
      : [{ id: colId, dir: "asc" }];
  }
  if (prev[idx].dir === "asc") {
    if (!shiftKey) return [{ id: colId, dir: "desc" }];
    const copy = [...prev];
    copy[idx] = { id: colId, dir: "desc" };
    return copy;
  }
  return shiftKey ? prev.filter((s) => s.id !== colId) : [];
}

export function evaluateSpreadsheetFilterRule(
  rawValue: string,
  rule: SpreadsheetFilterRule,
  col: SpreadsheetColumnDef | undefined,
  revealSensitive: boolean,
): boolean {
  if (!col || (col.sensitive && !revealSensitive)) return true;
  const raw = rawValue.trim();
  const target = rule.value.trim();
  if (rule.op === "empty") return raw.length === 0;
  if (!target) return true;
  if (rule.op === "contains") return raw.toLowerCase().includes(target.toLowerCase());
  if (rule.op === "not_contains") return !raw.toLowerCase().includes(target.toLowerCase());
  if (rule.op === "equals") return raw.toLowerCase() === target.toLowerCase();
  if (rule.op === "gt") return Number(raw) > Number(target);
  if (rule.op === "lt") return Number(raw) < Number(target);
  return true;
}

export function processSpreadsheetRows(params: {
  initialRows: SpreadsheetRowData[];
  columns: SpreadsheetColumnDef[];
  visibleColumns: SpreadsheetColumnDef[];
  search: string;
  quickStatus: string;
  rules: SpreadsheetFilterRule[];
  sortList: SpreadsheetSortSpec[];
  revealSensitive: boolean;
  getCellValue: (row: SpreadsheetRowData, colId: string) => string | number;
}): SpreadsheetRowData[] {
  const {
    initialRows,
    columns,
    visibleColumns,
    search,
    quickStatus,
    rules,
    sortList,
    revealSensitive,
    getCellValue,
  } = params;
  const statusColumn = columns.find((c) => c.type === "status");
  const q = search.trim().toLowerCase();

  const filtered = initialRows.filter((row) => {
    if (statusColumn && quickStatus !== "all") {
      if (String(getCellValue(row, statusColumn.id)) !== quickStatus) return false;
    }
    if (
      !rules.every((r) =>
        evaluateSpreadsheetFilterRule(
          String(getCellValue(row, r.colId) ?? ""),
          r,
          columns.find((c) => c.id === r.colId),
          revealSensitive,
        ),
      )
    ) {
      return false;
    }
    if (!q) return true;
    return visibleColumns.some((col) => {
      if (col.sensitive && !revealSensitive) return false;
      return String(getCellValue(row, col.id)).toLowerCase().includes(q);
    });
  });

  return [...filtered].sort((a, b) => {
    for (const s of sortList) {
      const col = columns.find((c) => c.id === s.id);
      if (!col || (col.sensitive && !revealSensitive)) continue;
      const va = String(getCellValue(a, s.id) ?? "").trim();
      const vb = String(getCellValue(b, s.id) ?? "").trim();
      const emptyA =
        va === "" || (col.type === "number" && !Number.isFinite(Number(va)));
      const emptyB =
        vb === "" || (col.type === "number" && !Number.isFinite(Number(vb)));
      if (emptyA !== emptyB) return emptyA ? 1 : -1;
      if (emptyA && emptyB) continue;
      const diff =
        col.type === "number"
          ? Number(va) - Number(vb)
          : va.localeCompare(vb, "pt");
      if (diff !== 0) return s.dir === "asc" ? diff : -diff;
    }
    return 0;
  });
}

export function SpreadsheetGrid({
  title,
  domainLabel = "Domínio Operacional",
  storageKey = "du-spreadsheet-prefs-v1",
  columns,
  initialRows,
  onCommitBatch,
  onRevealSensitiveChange,
}: SpreadsheetGridProps) {
  const reactId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const gridId = `du-sheet-${reactId || "main"}`;

  const [widths, setWidths] = useState<Record<string, number>>(() =>
    Object.fromEntries(columns.map((c) => [c.id, clampColumnWidth(c.width ?? 160)])),
  );
  const [hiddenCols, setHiddenCols] = useState<Record<string, boolean>>({});
  const [density, setDensity] = useState<"compact" | "normal" | "comfortable">("normal");
  const [search, setSearch] = useState("");
  const [quickStatus, setQuickStatus] = useState<string>("all");
  const [rules, setRules] = useState<SpreadsheetFilterRule[]>([]);
  const [filterPanelOpen, setFilterPanelOpen] = useState(false);
  const [colsPanelOpen, setColsPanelOpen] = useState(false);
  const [revealSensitive, setRevealSensitive] = useState(false);
  const [sortList, setSortList] = useState<SpreadsheetSortSpec[]>([]);
  const [selectedCell, setSelectedCell] = useState<{
    rowId: string;
    colId: string;
    editing?: boolean;
  } | null>(null);
  const [pendingEdits, setPendingEdits] = useState<Record<string, string | number>>({});
  const [committedEdits, setCommittedEdits] = useState<Record<string, string | number>>({});
  const [confirmAction, setConfirmAction] = useState<"commit" | "discard" | null>(null);
  const [activeViewId, setActiveViewId] = useState<string>("all");
  const [savedViews, setSavedViews] = useState<SpreadsheetSavedView[]>([
    {
      id: "all",
      label: "Vista padrão (todas)",
      quickStatus: "all",
      rules: [],
      hiddenCols: {},
      density: "normal",
    },
  ]);

  const dragRef = useRef<{ colId: string; startX: number; startWidth: number } | null>(null);

  const visibleColumns = useMemo(
    () => columns.filter((c) => c.pinned || !hiddenCols[c.id]),
    [columns, hiddenCols],
  );

  // Sync CSSOM grid-template-columns without inline style={}
  useEffect(() => {
    const widthsPx = visibleColumns.map((c) => widths[c.id] ?? c.width ?? 160);
    return syncSpreadsheetColumnTracks(gridId, widthsPx);
  }, [gridId, visibleColumns, widths]);

  // Load persisted saved views on mount
  useEffect(() => {
    if (typeof localStorage === "undefined") return;
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as SpreadsheetSavedView[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        setSavedViews(parsed);
      }
    } catch {
      /* ignore storage errors */
    }
  }, [storageKey]);

  // Pointer drag column resize listeners
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      if (!dragRef.current) return;
      const dx = e.clientX - dragRef.current.startX;
      const nextWidth = clampColumnWidth(dragRef.current.startWidth + dx);
      const colId = dragRef.current.colId;
      setWidths((prev) => ({ ...prev, [colId]: nextWidth }));
    };
    const onPointerUp = () => {
      dragRef.current = null;
    };
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, []);

  const getBaselineValue = (row: SpreadsheetRowData, colId: string): string | number => {
    const key = makeCellKey(row.id, colId);
    if (Object.hasOwn(committedEdits, key)) return committedEdits[key];
    return row[colId] ?? "";
  };

  const getCellValue = (row: SpreadsheetRowData, colId: string): string | number => {
    const key = makeCellKey(row.id, colId);
    if (Object.hasOwn(pendingEdits, key)) return pendingEdits[key];
    return getBaselineValue(row, colId);
  };

  const setCellDraft = (
    row: SpreadsheetRowData,
    col: SpreadsheetColumnDef,
    nextVal: string,
  ) => {
    if (col.readOnly || (col.sensitive && !revealSensitive)) return;
    const key = makeCellKey(row.id, col.id);
    const baseVal = String(getBaselineValue(row, col.id) ?? "");
    setPendingEdits((prev) => {
      const next = { ...prev };
      if (nextVal === baseVal) {
        delete next[key];
      } else {
        next[key] = nextVal;
      }
      return next;
    });
  };

  const rows = useMemo(
    () =>
      processSpreadsheetRows({
        initialRows,
        columns,
        visibleColumns,
        search,
        quickStatus,
        rules,
        sortList,
        revealSensitive,
        getCellValue,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      initialRows,
      visibleColumns,
      columns,
      quickStatus,
      rules,
      search,
      sortList,
      pendingEdits,
      committedEdits,
      revealSensitive,
    ],
  );

  const activeRow = selectedCell
    ? rows.find((r) => r.id === selectedCell.rowId) ?? null
    : null;
  const activeCol = selectedCell
    ? visibleColumns.find((c) => c.id === selectedCell.colId) ?? null
    : null;
  const activeColIdx = activeCol
    ? visibleColumns.findIndex((c) => c.id === activeCol.id)
    : -1;
  const activeRowIdx = activeRow
    ? rows.findIndex((r) => r.id === activeRow.id)
    : -1;
  const fxRef =
    activeRow && activeCol
      ? `${toColumnLetters(activeColIdx)}${activeRowIdx + 1}`
      : "—";
  const rawActiveVal =
    activeRow && activeCol ? String(getCellValue(activeRow, activeCol.id)) : "";
  const isActiveLocked =
    !activeRow ||
    !activeCol ||
    Boolean(activeCol.readOnly) ||
    Boolean(activeCol.sensitive && !revealSensitive);
  const fxDisplayValue =
    activeCol?.sensitive && !revealSensitive
      ? maskSensitiveValue(rawActiveVal)
      : rawActiveVal;
  const pendingCount = Object.keys(pendingEdits).length;

  const handleSort = (colId: string, shiftKey: boolean) => {
    const col = columns.find((c) => c.id === colId);
    if (!col || (col.sensitive && !revealSensitive)) return;
    setSortList((prev) => nextMultiSortState(prev, colId, shiftKey));
  };

  const adjustWidth = (colId: string, delta: number) => {
    setWidths((prev) => ({
      ...prev,
      [colId]: clampColumnWidth((prev[colId] ?? 160) + delta),
    }));
  };

  const autoFitColumn = (col: SpreadsheetColumnDef) => {
    const longest = Math.max(
      col.label.length,
      ...rows.map((r) => String(getCellValue(r, col.id) ?? "").length),
    );
    setWidths((prev) => ({
      ...prev,
      [col.id]: clampColumnWidth(Math.max(96, Math.min(360, longest * 9 + 36))),
    }));
  };

  const handleExportCsv = () => {
    const header = visibleColumns.map((c) => sanitizeCsvCell(c.label)).join(",");
    const lines = rows.map((row) =>
      visibleColumns
        .map((col) => {
          const rawVal = String(getCellValue(row, col.id) ?? "");
          const val =
            col.sensitive && !revealSensitive
              ? maskSensitiveValue(rawVal)
              : rawVal;
          return sanitizeCsvCell(val);
        })
        .join(","),
    );
    const csv = [header, ...lines].join("\n");
    if (typeof document === "undefined" || typeof Blob === "undefined") return;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${gridId}.csv`;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleSaveView = () => {
    const nextView: SpreadsheetSavedView = {
      id: `view-${savedViews.length + 1}`,
      label: `Vista ${savedViews.length + 1}`,
      quickStatus,
      rules: rules.map((r) => ({ ...r })),
      hiddenCols: { ...hiddenCols },
      density,
    };
    const updated = [...savedViews, nextView];
    setSavedViews(updated);
    setActiveViewId(nextView.id);
    if (typeof localStorage !== "undefined") {
      try {
        localStorage.setItem(storageKey, JSON.stringify(updated));
      } catch {
        /* ignore storage errors */
      }
    }
  };

  const handleCycleView = () => {
    if (savedViews.length <= 1) return;
    const idx = savedViews.findIndex((v) => v.id === activeViewId);
    const next = savedViews[(idx + 1) % savedViews.length];
    setActiveViewId(next.id);
    setQuickStatus(next.quickStatus);
    setRules(next.rules.map((r) => ({ ...r })));
    setHiddenCols({ ...next.hiddenCols });
    setDensity(next.density);
  };

  const filterableColumns = useMemo(
    () => columns.filter((c) => !(c.sensitive && !revealSensitive)),
    [columns, revealSensitive],
  );

  return (
    <section className="du-bento-card" data-sheet-id={gridId} aria-label={title}>
      <div className="du-sheet-toolbar">
        <div>
          <p className="du-bento-subtle">{domainLabel}</p>
          <h2 className="du-bento-title">{title}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar em todas as colunas..."
            aria-label="Pesquisar em todas as colunas"
            className="w-60 rounded-full bg-bento-muted"
          />
          <Button
            type="button"
            variant="outline"
            aria-expanded={filterPanelOpen}
            onClick={() => setFilterPanelOpen((v) => !v)}
          >
            <Funnel className="size-4" />
            {rules.length > 0 ? `Filtrar (${rules.length})` : "Filtrar"}
          </Button>
          <Button
            type="button"
            variant="outline"
            aria-expanded={colsPanelOpen}
            onClick={() => setColsPanelOpen((v) => !v)}
          >
            <Columns className="size-4" />
            {`Colunas (${visibleColumns.length}/${columns.length})`}
          </Button>
          <Button
            type="button"
            variant="outline"
            aria-pressed={revealSensitive}
            onClick={() => {
              const next = !revealSensitive;
              setRevealSensitive(next);
              onRevealSensitiveChange?.(next);
            }}
          >
            {revealSensitive ? (
              <EyeSlash className="size-4" />
            ) : (
              <Eye className="size-4" />
            )}
            {revealSensitive ? "Ocultar" : "Mostrar"}
          </Button>
          <div className="du-bento-seg" role="group" aria-label="Densidade">
            {(["compact", "normal", "comfortable"] as const).map((d) => (
              <Button
                key={d}
                type="button"
                variant="ghost"
                aria-pressed={density === d}
                onClick={() => setDensity(d)}
                className="du-bento-seg-btn"
              >
                {d === "compact"
                  ? "Compacta"
                  : d === "normal"
                    ? "Normal"
                    : "Ampla"}
              </Button>
            ))}
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={savedViews.length > 1 ? handleCycleView : handleSaveView}
          >
            <BookmarkSimple className="size-4" />
            {savedViews.find((v) => v.id === activeViewId)?.label ?? "Guardar vista"}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={handleExportCsv}
            aria-label="Exportar tabela em CSV"
          >
            <DownloadSimple className="size-4" />
            CSV
          </Button>
          {pendingCount > 0 && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => setConfirmAction("discard")}
            >
              <ArrowCounterClockwise className="size-4" />
              Descartar
            </Button>
          )}
          <Button
            type="button"
            disabled={pendingCount === 0}
            onClick={() => setConfirmAction("commit")}
          >
            <FloppyDisk className="size-4" />
            {pendingCount > 0 ? `Guardar (${pendingCount})` : "Guardar"}
          </Button>
        </div>
      </div>

      {/* Confirmação de Lote (Guardar / Descartar) */}
      {confirmAction && (
        <div
          className="du-bento-confirm-bar"
          role="alertdialog"
          aria-label="Confirmar operação em lote"
        >
          <span>
            {confirmAction === "commit"
              ? `Confirmar gravação de ${pendingCount} alteração(ões) em lote?`
              : `Descartar ${pendingCount} alteração(ões) por gravar?`}
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setConfirmAction(null)}
            >
              Voltar
            </Button>
            <Button
              type="button"
              onClick={() => {
                if (confirmAction === "commit") {
                  setCommittedEdits((prev) => ({ ...prev, ...pendingEdits }));
                  onCommitBatch?.(pendingEdits);
                }
                setPendingEdits({});
                setConfirmAction(null);
              }}
            >
              {confirmAction === "commit"
                ? "Confirmar gravação"
                : "Descartar alterações"}
            </Button>
          </div>
        </div>
      )}

      {/* Chips removíveis de filtros ativos */}
      {rules.length > 0 && (
        <div className="du-sheet-chips" aria-label="Filtros ativos">
          {rules.map((r) => {
            const colLabel =
              columns.find((c) => c.id === r.colId)?.label ?? r.colId;
            const opLabel =
              FILTER_OPS.find((o) => o.id === r.op)?.label ?? r.op;
            return (
              <span key={r.id} className="du-sheet-chip">
                {`${colLabel} ${opLabel}${r.value ? ` "${r.value}"` : ""}`}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label={`Remover filtro ${colLabel}`}
                  onClick={() =>
                    setRules((prev) => prev.filter((item) => item.id !== r.id))
                  }
                >
                  <X className="size-3" />
                </Button>
              </span>
            );
          })}
        </div>
      )}

      {/* Construtor de Filtros (Coluna · Condição · Valor) */}
      {filterPanelOpen && (
        <div
          className="du-sheet-panel"
          role="region"
          aria-label="Construtor de filtros"
        >
          <div className="du-bento-row-between">
            <strong>Mostrar linhas em que…</strong>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={handleSaveView}
              >
                <BookmarkSimple className="size-4" />
                Guardar vista
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() =>
                  setRules((prev) => [
                    ...prev,
                    {
                      id: `r-${prev.length + 1}`,
                      colId: filterableColumns[0]?.id ?? columns[0]?.id ?? "id",
                      op: "contains",
                      value: "",
                    },
                  ])
                }
              >
                <Plus className="size-4" />
                Adicionar condição
              </Button>
            </div>
          </div>
          {rules.map((r, idx) => {
            const currentCol = columns.find((c) => c.id === r.colId);
            const currentOp = FILTER_OPS.find((o) => o.id === r.op) ?? FILTER_OPS[0];
            return (
              <div key={r.id} className="du-sheet-rule-row">
                <Button
                  type="button"
                  variant="outline"
                  aria-label={`Alternar coluna da condição ${idx + 1}`}
                  onClick={() => {
                    if (filterableColumns.length === 0) return;
                    const cIdx = filterableColumns.findIndex((c) => c.id === r.colId);
                    const nextCol =
                      filterableColumns[(cIdx + 1) % filterableColumns.length];
                    setRules((prev) =>
                      prev.map((item) =>
                        item.id === r.id ? { ...item, colId: nextCol.id } : item,
                      ),
                    );
                  }}
                >
                  {currentCol?.label ?? r.colId}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  aria-label={`Alternar condição ${idx + 1}`}
                  onClick={() => {
                    const oIdx = FILTER_OPS.findIndex((o) => o.id === r.op);
                    const nextOp = FILTER_OPS[(oIdx + 1) % FILTER_OPS.length];
                    setRules((prev) =>
                      prev.map((item) =>
                        item.id === r.id ? { ...item, op: nextOp.id } : item,
                      ),
                    );
                  }}
                >
                  {currentOp.label}
                </Button>
                <Input
                  value={r.value}
                  disabled={r.op === "empty"}
                  aria-label={`Valor da condição ${idx + 1}`}
                  placeholder="Valor a filtrar..."
                  onChange={(e) =>
                    setRules((prev) =>
                      prev.map((item) =>
                        item.id === r.id
                          ? { ...item, value: e.target.value }
                          : item,
                      ),
                    )
                  }
                />
                <Button
                  type="button"
                  variant="ghost"
                  aria-label={`Remover condição ${idx + 1}`}
                  onClick={() =>
                    setRules((prev) => prev.filter((item) => item.id !== r.id))
                  }
                >
                  <X className="size-4" />
                </Button>
              </div>
            );
          })}
        </div>
      )}

      {/* Painel de Colunas Visíveis */}
      {colsPanelOpen && (
        <div
          className="du-sheet-panel"
          role="region"
          aria-label="Colunas visíveis"
        >
          <div className="du-bento-row-between">
            <strong>Colunas visíveis</strong>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setHiddenCols({})}
            >
              Mostrar todas
            </Button>
          </div>
          <div className="du-sheet-cols-grid">
            {columns.map((col) => {
              const isVisible = col.pinned || !hiddenCols[col.id];
              return (
                <Button
                  key={col.id}
                  type="button"
                  variant={isVisible ? "secondary" : "outline"}
                  disabled={Boolean(col.pinned)}
                  aria-pressed={isVisible}
                  onClick={() =>
                    setHiddenCols((prev) => ({
                      ...prev,
                      [col.id]: !prev[col.id],
                    }))
                  }
                >
                  {col.label}
                </Button>
              );
            })}
          </div>
        </div>
      )}

      {/* Barra de Fórmula / Valor (fx) */}
      <div className="du-sheet-fx">
        <span className="du-sheet-fx-ref" aria-label="Célula selecionada">
          fx {fxRef}
        </span>
        <span className="du-sheet-fx-col du-bento-subtle truncate">
          {activeCol?.label ?? "Nenhuma célula selecionada"}
        </span>
        <Input
          value={fxDisplayValue}
          disabled={isActiveLocked}
          onChange={(e) => {
            if (activeRow && activeCol)
              setCellDraft(activeRow, activeCol, e.target.value);
          }}
          aria-label="Valor da célula selecionada"
          placeholder="Selecione uma célula para ver ou editar o valor"
          className="du-sheet-fx-input"
        />
        <span className="du-sheet-fx-note du-bento-subtle">
          {activeCol?.sensitive && !revealSensitive
            ? "Oculto (clique em Mostrar)"
            : activeCol?.readOnly
              ? "Só de leitura"
              : "Duplo clique edita · Shift+Clique multi-ordena"}
        </span>
      </div>

      {/* Grelha Folha de Cálculo */}
      <div
        className="du-sheet-viewport"
        data-density={density}
        role="grid"
        aria-label={title}
        aria-rowcount={rows.length}
        aria-colcount={visibleColumns.length + 1}
      >
        <div className="du-sheet-row du-sheet-header" role="row">
          <span className="du-sheet-sticky-num" role="columnheader">
            #
          </span>
          {visibleColumns.map((col, idx) => {
            const sortIdx = sortList.findIndex((s) => s.id === col.id);
            const sortItem = sortIdx >= 0 ? sortList[sortIdx] : null;
            const ariaSort = sortItem
              ? sortItem.dir === "asc"
                ? "ascending"
                : "descending"
              : "none";
            return (
              <div
                key={col.id}
                role="columnheader"
                aria-sort={ariaSort}
                className={cn(
                  "du-sheet-colhead",
                  (col.pinned || col.type === "entity") &&
                    "du-sheet-sticky-entity",
                )}
              >
                <Button
                  type="button"
                  variant="ghost"
                  onClick={(e) => handleSort(col.id, e.shiftKey)}
                  className="du-sheet-sort-btn"
                >
                  <span className="du-sheet-col-letter">
                    {toColumnLetters(idx)}
                  </span>
                  <span className="du-sheet-col-label">
                    {col.label}
                    {sortItem ? (
                      sortItem.dir === "asc" ? (
                        <ArrowUp className="size-3" />
                      ) : (
                        <ArrowDown className="size-3" />
                      )
                    ) : (
                      <ArrowsDownUp className="size-3 opacity-40" />
                    )}
                    {sortIdx >= 0 && sortList.length > 1 && (
                      <sup>{sortIdx + 1}</sup>
                    )}
                  </span>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  aria-label={`Redimensionar coluna ${col.label}`}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    dragRef.current = {
                      colId: col.id,
                      startX: e.clientX,
                      startWidth: widths[col.id] ?? col.width ?? 160,
                    };
                  }}
                  onDoubleClick={() => autoFitColumn(col)}
                  onKeyDown={(e) => {
                    const step = e.shiftKey ? 24 : 8;
                    if (e.key === "ArrowLeft") {
                      e.preventDefault();
                      adjustWidth(col.id, -step);
                    } else if (e.key === "ArrowRight") {
                      e.preventDefault();
                      adjustWidth(col.id, step);
                    }
                  }}
                  className="du-sheet-resizer"
                />
              </div>
            );
          })}
        </div>

        {rows.length === 0 ? (
          <div className="p-6 text-center text-sm text-muted-foreground">
            Sem registos encontrados.
          </div>
        ) : (
          rows.map((row, rIdx) => (
            <div key={row.id} className="du-sheet-row" role="row">
              <span className="du-sheet-sticky-num" role="rowheader">
                {rIdx + 1}
              </span>
              {visibleColumns.map((col) => {
                const rawVal = String(getCellValue(row, col.id) ?? "");
                const isMasked = Boolean(col.sensitive && !revealSensitive);
                const displayVal = isMasked
                  ? maskSensitiveValue(rawVal)
                  : rawVal || "—";
                const isSelected =
                  selectedCell?.rowId === row.id &&
                  selectedCell?.colId === col.id;
                const isEditing =
                  isSelected &&
                  Boolean(selectedCell?.editing) &&
                  !col.readOnly &&
                  !isMasked;
                const isDirty = Object.hasOwn(
                  pendingEdits,
                  makeCellKey(row.id, col.id),
                );
                return (
                  <div
                    key={col.id}
                    role="gridcell"
                    aria-selected={isSelected}
                    className={cn(
                      "du-sheet-cell",
                      (col.pinned || col.type === "entity") &&
                        "du-sheet-sticky-entity",
                    )}
                  >
                    {isEditing ? (
                      <Input
                        autoFocus
                        value={rawVal}
                        aria-label={`${col.label} da linha ${rIdx + 1}`}
                        onChange={(e) => setCellDraft(row, col, e.target.value)}
                        onBlur={() =>
                          setSelectedCell((prev) =>
                            prev ? { ...prev, editing: false } : null,
                          )
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === "Escape") {
                            e.preventDefault();
                            setSelectedCell((prev) =>
                              prev ? { ...prev, editing: false } : null,
                            );
                          }
                        }}
                        className="du-sheet-cell-input"
                      />
                    ) : (
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() =>
                          setSelectedCell({
                            rowId: row.id,
                            colId: col.id,
                            editing: false,
                          })
                        }
                        onDoubleClick={() => {
                          if (!col.readOnly && !isMasked) {
                            setSelectedCell({
                              rowId: row.id,
                              colId: col.id,
                              editing: true,
                            });
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !col.readOnly && !isMasked) {
                            e.preventDefault();
                            setSelectedCell({
                              rowId: row.id,
                              colId: col.id,
                              editing: true,
                            });
                          }
                        }}
                        className="du-sheet-cell-btn"
                      >
                        {col.type === "status" ? (
                          <Badge variant="secondary">{displayVal}</Badge>
                        ) : (
                          <span className="truncate">{displayVal}</span>
                        )}
                      </Button>
                    )}
                    {isDirty && (
                      <span
                        className="du-sheet-dirty-dot"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          ))
        )}
      </div>
    </section>
  );
}
