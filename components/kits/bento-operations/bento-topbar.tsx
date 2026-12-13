"use client";

import React from "react";
import { useTheme } from "next-themes";
import { Moon, Palette, Sun } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { BentoViewId } from "./types";

interface BentoTopbarProps {
  activeView: BentoViewId;
  onSelectView: (view: BentoViewId) => void;
  appearanceOpen: boolean;
  onToggleAppearance: () => void;
}

export const BENTO_NAV_ITEMS: { id: BentoViewId; label: string }[] = [
  { id: "overview", label: "Painel" },
  { id: "catalog", label: "Catálogo & Ações" },
  { id: "queue", label: "Fila & Mestre-Detalhe" },
  { id: "people", label: "Pessoas & Ficha 360" },
  { id: "forms", label: "Formulário & Comunicações" },
  { id: "data", label: "Dados & Folha de Cálculo" },
];

export function BentoTopbar({
  activeView,
  onSelectView,
  appearanceOpen,
  onToggleAppearance,
}: BentoTopbarProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  return (
    <header className="du-bento-topbar" data-region="topbar">
      <div className="du-bento-brand">
        <span className="du-bento-brand-mark" aria-hidden="true">
          BO
        </span>
        <div>
          <div className="du-bento-brand-title">Bento Operations</div>
          <div className="du-bento-brand-sub">Cockpit Operacional</div>
        </div>
      </div>

      <nav className="du-bento-nav" aria-label="Vistas operacionais">
        {BENTO_NAV_ITEMS.map((item) => {
          const isCurrent = activeView === item.id;
          return (
            <Button
              key={item.id}
              type="button"
              variant="ghost"
              aria-current={isCurrent ? "page" : undefined}
              onClick={() => onSelectView(item.id)}
              className={cn("du-bento-nav-btn", isCurrent && "active")}
            >
              {item.label}
            </Button>
          );
        })}
      </nav>

      <div className="du-bento-utils">
        <Button
          type="button"
          variant="ghost"
          onClick={() => setTheme(isDark ? "light" : "dark")}
          aria-label="Alternar tema claro e escuro"
          title="Alternar tema"
          className="du-bento-icon-btn"
        >
          {isDark ? (
            <Sun className="size-5" aria-hidden="true" />
          ) : (
            <Moon className="size-5" aria-hidden="true" />
          )}
        </Button>

        <Button
          type="button"
          variant="ghost"
          onClick={onToggleAppearance}
          aria-label="Aparência e personalização"
          aria-expanded={appearanceOpen}
          aria-controls="bento-appearance-popover"
          title="Aparência"
          className="du-bento-icon-btn"
        >
          <Palette className="size-5" aria-hidden="true" />
        </Button>
      </div>
    </header>
  );
}
