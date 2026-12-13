"use client";

import React from "react";
import { WarningCircle, ArrowClockwise } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";

interface BentoErrorBoundaryProps {
  viewLabel: string;
  children: React.ReactNode;
}

interface BentoErrorBoundaryState {
  hasError: boolean;
}

export class BentoErrorBoundary extends React.Component<
  BentoErrorBoundaryProps,
  BentoErrorBoundaryState
> {
  constructor(props: BentoErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): BentoErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <section
          className="du-bento-card"
          role="alert"
          aria-label={`Erro na vista ${this.props.viewLabel}`}
        >
          <div className="flex items-center gap-3">
            <WarningCircle className="size-6 text-bento-danger-ink" aria-hidden="true" />
            <div>
              <h2 className="du-bento-title">Não foi possível carregar {this.props.viewLabel}</h2>
              <p className="du-bento-subtle">
                Ocorreu uma falha isolada nesta vista. Pode tentar recarregar sem perder o estado das restantes vistas.
              </p>
            </div>
          </div>
          <div>
            <Button
              type="button"
              variant="outline"
              onClick={() => this.setState({ hasError: false })}
              className="min-h-10 rounded-full"
            >
              <ArrowClockwise className="size-4" aria-hidden="true" />
              Recarregar vista
            </Button>
          </div>
        </section>
      );
    }

    return this.props.children;
  }
}
