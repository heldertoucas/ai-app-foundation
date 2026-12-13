"use client";

import React, { useState } from "react";
import { X } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { BENTO_SEED_DATA } from "@/components/kits/bento-operations/seed-data";
import { BentoTopbar } from "@/components/kits/bento-operations/bento-topbar";
import { AppearancePopover } from "@/components/kits/bento-operations/appearance-popover";
import { BentoErrorBoundary } from "@/components/kits/bento-operations/bento-error-boundary";
import { BentoOverviewPanels } from "@/components/kits/bento-operations/bento-overview-panels";
import { CatalogAttendanceView } from "@/components/kits/bento-operations/catalog-attendance-view";
import { MasterDetailSplit } from "@/components/kits/bento-operations/master-detail-split";
import { Entity360Profile } from "@/components/kits/bento-operations/entity-360-profile";
import { GuidedFormCommsView } from "@/components/kits/bento-operations/guided-form-comms-view";
import { StagingTriageHub } from "@/components/kits/bento-operations/staging-triage-hub";
import type {
  BentoAppearanceState,
  BentoViewId,
} from "@/components/kits/bento-operations/types";

const VIEW_HEADERS: Record<BentoViewId, { eyebrow: string; title: string }> = {
  overview: {
    eyebrow: "Operações Diárias",
    title: "Painel Operacional",
  },
  catalog: {
    eyebrow: "Gestão de Programas",
    title: "Catálogo e Presenças",
  },
  queue: {
    eyebrow: "Triagem Prioritária",
    title: "Fila e Mestre-Detalhe",
  },
  people: {
    eyebrow: "Entidades e Histórico",
    title: "Pessoas e Ficha 360",
  },
  forms: {
    eyebrow: "Entrada e Notificações",
    title: "Formulário Guiado e Comunicações",
  },
  data: {
    eyebrow: "Qualidade e Folha de Cálculo",
    title: "Dados, Triagem e Tabelas",
  },
};

export default function BentoOperationsPage() {
  const [activeView, setActiveView] = useState<BentoViewId>("overview");
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [appearance, setAppearance] = useState<BentoAppearanceState>({
    scheme: "indigo",
    colors: "3",
    ambient: "soft",
    symbols: "on",
    highlights: "visible",
  });

  const header = VIEW_HEADERS[activeView];
  const showSymbols = appearance.symbols === "on";

  const handleSelectView = (view: BentoViewId) => {
    setActiveView(view);
    setAppearanceOpen(false);
  };

  return (
    <div
      className="du-bento-root"
      data-blueprint="cockpit"
      data-kit="bento-operations"
      data-bento-scheme={appearance.scheme}
      data-bento-colors={appearance.colors}
      data-bento-ambient={appearance.ambient}
      data-bento-symbols={appearance.symbols}
      data-bento-highlights={appearance.highlights}
    >
      <div className="du-bento-ambient" aria-hidden="true">
        <div className="du-bento-blob du-bento-blob-1" />
        <div className="du-bento-blob du-bento-blob-2" />
        <div className="du-bento-blob du-bento-blob-3" />
      </div>

      <div className="du-bento-page">
        <BentoTopbar
          activeView={activeView}
          onSelectView={handleSelectView}
          appearanceOpen={appearanceOpen}
          onToggleAppearance={() => setAppearanceOpen((prev) => !prev)}
        />

        <AppearancePopover
          open={appearanceOpen}
          appearance={appearance}
          onChange={setAppearance}
          onClose={() => setAppearanceOpen(false)}
        />

        {toastMessage && (
          <div className="du-bento-toast" role="status" aria-live="polite">
            <span>{toastMessage}</span>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setToastMessage(null)}
              aria-label="Dispensar notificação"
              className="min-h-9 rounded-full"
            >
              <X className="size-4" aria-hidden="true" />
              Dispensar
            </Button>
          </div>
        )}

        <main className="flex flex-col gap-4">
          <div className="du-bento-page-header">
            <div>
              <p className="du-bento-subtle">{header.eyebrow}</p>
              <h1 className="du-bento-h1">{header.title}</h1>
            </div>
          </div>

          {activeView === "overview" && (
            <BentoErrorBoundary viewLabel="Painel">
              <BentoOverviewPanels
                kpiSlides={BENTO_SEED_DATA.kpiSlides}
                initialBacklog={BENTO_SEED_DATA.backlog}
                spotlight={BENTO_SEED_DATA.spotlight}
                schedule={BENTO_SEED_DATA.schedule}
                initialRows={BENTO_SEED_DATA.operationalRows}
                showSymbols={showSymbols}
                onNavigate={handleSelectView}
                onNotify={setToastMessage}
              />
            </BentoErrorBoundary>
          )}

          {activeView === "catalog" && (
            <BentoErrorBoundary viewLabel="Catálogo e Ações">
              <CatalogAttendanceView
                initialPrograms={BENTO_SEED_DATA.catalogPrograms}
                showSymbols={showSymbols}
                onNotify={setToastMessage}
              />
            </BentoErrorBoundary>
          )}

          {activeView === "queue" && (
            <BentoErrorBoundary viewLabel="Fila e Mestre-Detalhe">
              <MasterDetailSplit
                initialItems={BENTO_SEED_DATA.queueItems}
                showSymbols={showSymbols}
                onNotify={setToastMessage}
              />
            </BentoErrorBoundary>
          )}

          {activeView === "people" && (
            <BentoErrorBoundary viewLabel="Pessoas e Ficha 360">
              <Entity360Profile
                initialPeople={BENTO_SEED_DATA.people}
                duplicatePair={BENTO_SEED_DATA.duplicatePair}
                showSymbols={showSymbols}
                onNotify={setToastMessage}
              />
            </BentoErrorBoundary>
          )}

          {activeView === "forms" && (
            <BentoErrorBoundary viewLabel="Formulário e Comunicações">
              <GuidedFormCommsView
                programs={BENTO_SEED_DATA.catalogPrograms}
                people={BENTO_SEED_DATA.people}
                initialTemplates={BENTO_SEED_DATA.templates}
                onNotify={setToastMessage}
              />
            </BentoErrorBoundary>
          )}

          {activeView === "data" && (
            <BentoErrorBoundary viewLabel="Dados e Folha de Cálculo">
              <StagingTriageHub
                initialStagingGroups={BENTO_SEED_DATA.stagingGroups}
                domains={BENTO_SEED_DATA.domains}
                onNotify={setToastMessage}
              />
            </BentoErrorBoundary>
          )}
        </main>
      </div>
    </div>
  );
}
