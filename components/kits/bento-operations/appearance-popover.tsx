"use client";

import React from "react";
import { X } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type {
  BentoAmbientMode,
  BentoAppearanceState,
  BentoColorsMode,
  BentoHighlightsMode,
  BentoScheme,
  BentoSymbolsMode,
} from "./types";

interface AppearancePopoverProps {
  open: boolean;
  appearance: BentoAppearanceState;
  onChange: (next: BentoAppearanceState) => void;
  onClose: () => void;
}

const SCHEMES: { id: BentoScheme; label: string }[] = [
  { id: "indigo", label: "Índigo" },
  { id: "violet", label: "Violeta" },
  { id: "teal", label: "Teal" },
  { id: "coral", label: "Coral" },
  { id: "graphite", label: "Grafite" },
];

const COLOR_MODES: { id: BentoColorsMode; label: string }[] = [
  { id: "1", label: "1 cor" },
  { id: "2", label: "2 cores" },
  { id: "3", label: "3 cores" },
];

const AMBIENT_MODES: { id: BentoAmbientMode; label: string }[] = [
  { id: "none", label: "Desligado" },
  { id: "soft", label: "Suave" },
  { id: "strong", label: "Forte" },
];

const SYMBOL_MODES: { id: BentoSymbolsMode; label: string }[] = [
  { id: "on", label: "Visíveis" },
  { id: "off", label: "Ocultos" },
];

const HIGHLIGHT_MODES: { id: BentoHighlightsMode; label: string }[] = [
  { id: "visible", label: "Mostrar" },
  { id: "hidden", label: "Ocultar" },
];

export function AppearancePopover({
  open,
  appearance,
  onChange,
  onClose,
}: AppearancePopoverProps) {
  return (
    <aside
      id="bento-appearance-popover"
      className={cn("du-bento-appearance", open && "open")}
      role="region"
      aria-label="Aparência do painel"
      hidden={!open}
    >
      <div className="du-bento-row-between">
        <strong className="du-bento-section-title">Aparência</strong>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onClose}
          aria-label="Fechar painel de aparência"
          className="min-h-9 rounded-full"
        >
          <X className="size-4" aria-hidden="true" />
          Fechar
        </Button>
      </div>

      <div>
        <p className="mb-1.5 text-xs font-semibold text-bento-label">Esquema de cor</p>
        <div className="du-bento-schemes-grid" role="group" aria-label="Esquema de cor">
          {SCHEMES.map((scheme) => (
            <Button
              key={scheme.id}
              type="button"
              variant="ghost"
              aria-pressed={appearance.scheme === scheme.id}
              onClick={() => onChange({ ...appearance, scheme: scheme.id })}
              className="du-bento-scheme-btn h-auto"
            >
              <span
                data-bento-scheme={scheme.id}
                aria-hidden="true"
                className="size-6 rounded-full border-2 border-bento-card bg-bento-p ring-1 ring-bento-border"
              />
              <span>{scheme.label}</span>
            </Button>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-1.5 text-xs font-semibold text-bento-label">Número de cores</p>
        <div className="du-bento-seg" role="group" aria-label="Número de cores">
          {COLOR_MODES.map((mode) => (
            <Button
              key={mode.id}
              type="button"
              variant="ghost"
              aria-pressed={appearance.colors === mode.id}
              onClick={() => onChange({ ...appearance, colors: mode.id })}
              className="du-bento-seg-btn"
            >
              {mode.label}
            </Button>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-1.5 text-xs font-semibold text-bento-label">Fundo ambiental</p>
        <div className="du-bento-seg" role="group" aria-label="Fundo ambiental">
          {AMBIENT_MODES.map((mode) => (
            <Button
              key={mode.id}
              type="button"
              variant="ghost"
              aria-pressed={appearance.ambient === mode.id}
              onClick={() => onChange({ ...appearance, ambient: mode.id })}
              className="du-bento-seg-btn"
            >
              {mode.label}
            </Button>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-1.5 text-xs font-semibold text-bento-label">Símbolos de estado</p>
        <div className="du-bento-seg" role="group" aria-label="Símbolos de estado">
          {SYMBOL_MODES.map((mode) => (
            <Button
              key={mode.id}
              type="button"
              variant="ghost"
              aria-pressed={appearance.symbols === mode.id}
              onClick={() => onChange({ ...appearance, symbols: mode.id })}
              className="du-bento-seg-btn"
            >
              {mode.label}
            </Button>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-1.5 text-xs font-semibold text-bento-label">Cartões de destaque</p>
        <div className="du-bento-seg" role="group" aria-label="Cartões de destaque">
          {HIGHLIGHT_MODES.map((mode) => (
            <Button
              key={mode.id}
              type="button"
              variant="ghost"
              aria-pressed={appearance.highlights === mode.id}
              onClick={() => onChange({ ...appearance, highlights: mode.id })}
              className="du-bento-seg-btn"
            >
              {mode.label}
            </Button>
          ))}
        </div>
      </div>
    </aside>
  );
}
