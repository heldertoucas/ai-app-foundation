"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle,
  CloudArrowUp,
  Database,
  FunnelSimple,
  Wrench,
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
import { SpreadsheetGrid } from "@/components/dashboard/spreadsheet-grid";
import { cn } from "@/lib/utils";
import {
  getStatusPillClass,
  type DomainDataset,
  type StagingGroup,
} from "./types";

interface StagingTriageHubProps {
  initialStagingGroups: StagingGroup[];
  domains: DomainDataset[];
  onNotify: (message: string) => void;
}

type DataTab = "import" | "staging" | "tables";

const IMPORT_STEPS = [
  { step: 1, label: "1. Carregar ficheiro" },
  { step: 2, label: "2. Validar colunas" },
  { step: 3, label: "3. Confirmar lote" },
] as const;

const SAMPLE_VALIDATION_ROWS = [
  { col: "Entidade", mapped: "name", status: "Válido", rows: 64 },
  { col: "Código", mapped: "entityCode", status: "Válido", rows: 64 },
  { col: "Identificador Fiscal", mapped: "taxId", status: "Atenção", rows: 61 },
  { col: "Unidade", mapped: "unit", status: "Atenção", rows: 62 },
];

export function StagingTriageHub({
  initialStagingGroups,
  domains,
  onNotify,
}: StagingTriageHubProps) {
  const [activeTab, setActiveTab] = useState<DataTab>("tables");
  const [importStep, setImportStep] = useState<1 | 2 | 3>(1);
  const [stagingGroups, setStagingGroups] =
    useState<StagingGroup[]>(initialStagingGroups);
  const [selectedAnchorId, setSelectedAnchorId] = useState<string>("all");
  const [activeDomainId, setActiveDomainId] = useState<string>(
    domains[0]?.id ?? "",
  );

  const activeDomain =
    domains.find((d) => d.id === activeDomainId) ?? domains[0];

  const totalPendingStaging = useMemo(
    () => stagingGroups.reduce((acc, g) => acc + g.items.length, 0),
    [stagingGroups],
  );

  const visibleGroups = useMemo(() => {
    if (selectedAnchorId === "all") return stagingGroups;
    return stagingGroups.filter((g) => g.id === selectedAnchorId);
  }, [stagingGroups, selectedAnchorId]);

  const resolveStagingItem = (groupId: string, itemId: string) => {
    setStagingGroups((prev) =>
      prev.map((g) => {
        if (g.id !== groupId) return g;
        const nextItems = g.items.filter((i) => i.id !== itemId);
        return { ...g, items: nextItems, count: nextItems.length };
      }),
    );
    onNotify(`Registo ${itemId} regularizado na triagem.`);
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Summary: 3-Tab Pill Bar */}
      <section
        data-region="summary"
        aria-label="Centro de dados, importação e folha de cálculo"
        className="du-bento-card flex-row flex-wrap items-center justify-between"
      >
        <div>
          <h2 className="du-bento-title">Dados e Folha de Cálculo</h2>
          <p className="du-bento-subtle">
            Importação em 3 passos, triagem de rascunhos e grelha editável por domínio
          </p>
        </div>
        <div className="du-bento-seg" role="tablist" aria-label="Secções de dados">
          <Button
            type="button"
            role="tab"
            variant="ghost"
            aria-selected={activeTab === "import"}
            aria-pressed={activeTab === "import"}
            onClick={() => setActiveTab("import")}
            className="du-bento-seg-btn"
          >
            <CloudArrowUp className="size-4" aria-hidden="true" />
            Importar
          </Button>
          <Button
            type="button"
            role="tab"
            variant="ghost"
            aria-selected={activeTab === "staging"}
            aria-pressed={activeTab === "staging"}
            onClick={() => setActiveTab("staging")}
            className="du-bento-seg-btn"
          >
            <FunnelSimple className="size-4" aria-hidden="true" />
            Rascunhos ({totalPendingStaging})
          </Button>
          <Button
            type="button"
            role="tab"
            variant="ghost"
            aria-selected={activeTab === "tables"}
            aria-pressed={activeTab === "tables"}
            onClick={() => setActiveTab("tables")}
            className="du-bento-seg-btn"
          >
            <Database className="size-4" aria-hidden="true" />
            Tabelas ({domains.length})
          </Button>
        </div>
      </section>

      {/* Content */}
      <section data-region="content" aria-label="Conteúdo de dados">
        {/* Tab 1: Import 3 Steps */}
        {activeTab === "import" && (
          <article className="du-bento-card">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="du-bento-title">Importação assistida em 3 passos</h2>
              <div
                className="flex flex-wrap gap-2"
                role="group"
                aria-label="Passos da importação"
              >
                {IMPORT_STEPS.map((item) => (
                  <Button
                    key={item.step}
                    type="button"
                    variant={importStep === item.step ? "default" : "outline"}
                    size="sm"
                    aria-pressed={importStep === item.step}
                    onClick={() => setImportStep(item.step)}
                    className="min-h-9 rounded-full"
                  >
                    {item.label}
                  </Button>
                ))}
              </div>
            </div>

            {importStep === 1 && (
              <div className="flex flex-col items-center justify-center gap-3 rounded-bento-md border-2 border-dashed border-bento-border bg-bento-muted px-6 py-10 text-center">
                <CloudArrowUp className="size-10 text-bento-p" aria-hidden="true" />
                <div>
                  <h3 className="text-base font-semibold text-bento-ink">
                    Carregar ficheiro CSV ou folha operacional
                  </h3>
                  <p className="du-bento-subtle mt-1">
                    Os dados sensíveis são mascarados automaticamente antes da pré-visualização.
                  </p>
                </div>
                <Button
                  type="button"
                  onClick={() => {
                    setImportStep(2);
                    onNotify("Lote de exemplo (64 linhas) carregado para validação.");
                  }}
                  className="min-h-11 rounded-full"
                >
                  Simular carregamento de lote CSV
                </Button>
              </div>
            )}

            {importStep === 2 && (
              <div className="flex flex-col gap-4">
                <div className="overflow-x-auto rounded-bento-md border border-bento-border">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-bento-muted">
                        <TableHead>Coluna origem</TableHead>
                        <TableHead>Campo destino</TableHead>
                        <TableHead>Linhas válidas</TableHead>
                        <TableHead>Estado</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {SAMPLE_VALIDATION_ROWS.map((row) => (
                        <TableRow key={row.col}>
                          <TableCell className="font-medium text-bento-ink">
                            {row.col}
                          </TableCell>
                          <TableCell className="text-bento-subtle">
                            {row.mapped}
                          </TableCell>
                          <TableCell className="tabular-nums">{row.rows}/64</TableCell>
                          <TableCell>
                            <span
                              className={
                                row.status === "Válido"
                                  ? "du-bento-pill du-bento-pill-extra"
                                  : "du-bento-pill du-bento-pill-attention"
                              }
                            >
                              {row.status}
                            </span>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                <div className="du-bento-row-between">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setImportStep(1)}
                    className="min-h-10 rounded-full"
                  >
                    Voltar
                  </Button>
                  <Button
                    type="button"
                    onClick={() => setImportStep(3)}
                    className="min-h-10 rounded-full"
                  >
                    Avançar para confirmação
                  </Button>
                </div>
              </div>
            )}

            {importStep === 3 && (
              <div className="du-bento-soft-panel">
                <div className="flex items-center gap-2 text-bento-ink">
                  <CheckCircle className="size-5 text-bento-p" aria-hidden="true" />
                  <h3 className="text-base font-semibold">
                    Pronto para enviar para rascunhos de triagem
                  </h3>
                </div>
                <p className="text-sm text-bento-label">
                  57 registos serão integrados diretamente e 7 exceções seguirão para a fila de rascunhos.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setImportStep(2)}
                    className="min-h-10 rounded-full"
                  >
                    Rever mapeamento
                  </Button>
                  <Button
                    type="button"
                    onClick={() => {
                      setActiveTab("staging");
                      onNotify("Lote importado; 7 exceções prontas para triagem.");
                    }}
                    className="min-h-10 rounded-full"
                  >
                    Confirmar e abrir rascunhos
                  </Button>
                </div>
              </div>
            )}
          </article>
        )}

        {/* Tab 2: StagingTriageHub */}
        {activeTab === "staging" && (
          <div className="flex flex-col gap-4">
            <div className="du-bento-staging-tiles" role="group" aria-label="Âncoras de triagem">
              <Button
                type="button"
                variant="ghost"
                aria-pressed={selectedAnchorId === "all"}
                onClick={() => setSelectedAnchorId("all")}
                className={cn(
                  "flex h-auto min-h-20 flex-col items-start justify-between rounded-bento-md border p-3.5 text-left whitespace-normal",
                  selectedAnchorId === "all"
                    ? "border-bento-p bg-bento-p-soft text-bento-p-ink"
                    : "border-bento-border bg-bento-card text-bento-ink",
                )}
              >
                <span className="text-xs font-semibold">Todas as anomalias</span>
                <strong className="text-xl font-bold tabular-nums">
                  {totalPendingStaging}
                </strong>
              </Button>

              {stagingGroups.map((group) => {
                const isSelected = selectedAnchorId === group.id;
                return (
                  <Button
                    key={group.id}
                    type="button"
                    variant="ghost"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedAnchorId(group.id)}
                    className={cn(
                      "flex h-auto min-h-20 flex-col items-start justify-between rounded-bento-md border p-3.5 text-left whitespace-normal",
                      isSelected
                        ? "border-bento-p bg-bento-p-soft text-bento-p-ink"
                        : "border-bento-border bg-bento-card text-bento-ink",
                    )}
                  >
                    <span className="text-xs font-semibold">{group.anchor}</span>
                    <strong className="text-xl font-bold tabular-nums">
                      {group.items.length}
                    </strong>
                  </Button>
                );
              })}
            </div>

            <div className="flex flex-col gap-3">
              {visibleGroups.map((group) => (
                <article key={group.id} className="du-bento-card">
                  <div className="du-bento-row-between">
                    <div>
                      <h2 className="du-bento-section-title">{group.anchor}</h2>
                      <p className="du-bento-subtle">
                        {group.items.length} registo(s) pendente(s)
                      </p>
                    </div>
                    <span className={getStatusPillClass(group.severity)}>
                      {group.severity}
                    </span>
                  </div>

                  <div className="du-bento-staging-group">
                    {group.items.length > 0 ? (
                      group.items.map((item) => (
                        <div
                          key={item.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-bento-sm bg-bento-muted px-3.5 py-2.5"
                        >
                          <div>
                            <strong className="text-sm text-bento-ink">
                              {item.name}
                            </strong>
                            <p className="du-bento-subtle">
                              {item.id} · {item.detail}
                            </p>
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => resolveStagingItem(group.id, item.id)}
                            className="min-h-9 rounded-full"
                          >
                            <Wrench className="size-4" aria-hidden="true" />
                            Regularizar
                          </Button>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-bento-subtle">
                        Todas as ocorrências deste grupo foram regularizadas.
                      </p>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}

        {/* Tab 3: DomainCardsGrid + SpreadsheetGrid */}
        {activeTab === "tables" && activeDomain && (
          <div className="flex flex-col gap-4">
            <div
              className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6"
              role="group"
              aria-label="Domínios operacionais"
            >
              {domains.map((domain) => {
                const isSelected = domain.id === activeDomain.id;
                return (
                  <Button
                    key={domain.id}
                    type="button"
                    variant="ghost"
                    aria-pressed={isSelected}
                    onClick={() => setActiveDomainId(domain.id)}
                    className={cn(
                      "flex h-auto min-h-24 flex-col items-start justify-between gap-1 rounded-bento-md border-2 p-3.5 text-left whitespace-normal",
                      isSelected
                        ? "border-bento-p bg-bento-p text-bento-p-fg"
                        : "border-transparent bg-bento-card text-bento-ink hover:border-bento-border",
                    )}
                  >
                    <span className="text-xs opacity-80">{domain.subtitle}</span>
                    <strong className="text-2xl font-semibold tabular-nums">
                      {domain.count}
                    </strong>
                    <span className="text-sm font-semibold">{domain.label}</span>
                  </Button>
                );
              })}
            </div>

            <SpreadsheetGrid
              key={activeDomain.id}
              title={`Tabela de ${activeDomain.label}`}
              domainLabel={`Domínio · ${activeDomain.subtitle}`}
              storageKey={`bento-ops-sheet-${activeDomain.id}`}
              columns={activeDomain.columns}
              initialRows={activeDomain.rows}
              onCommitBatch={(changes) => {
                const count = Object.keys(changes).length;
                onNotify(
                  `${count} alteração(ões) gravada(s) em ${activeDomain.label}.`,
                );
              }}
            />
          </div>
        )}
      </section>
    </div>
  );
}
