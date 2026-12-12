'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from '@/lib/kits/avaliacao/auth-store';
import { SessionRole } from '@/lib/kits/avaliacao/types';
import { CircleNotch } from '@phosphor-icons/react';

interface AuthGuardProps {
  children: React.ReactNode;
  allowedRole?: SessionRole | 'any';
}

export function AuthGuard({ children, allowedRole = 'any' }: AuthGuardProps) {
  const router = useRouter();
  const { user, isHydrated } = useSession();

  // M1 Security Guard (C1): block client-only mock auth kit in production builds until server-side cookie auth replaces it
  const isProdBlocked =
    process.env.NODE_ENV === 'production' &&
    process.env.NEXT_PUBLIC_ALLOW_MOCK_EVAL_AUTH !== 'true';

  const isAuthorized = React.useMemo(() => {
    if (isProdBlocked) return false;
    if (!user) return false;
    if (allowedRole === 'any') return true;
    if (user.role === 'admin') return true; // Administrador tem acesso a todas as visões
    return user.role === allowedRole;
  }, [isProdBlocked, user, allowedRole]);

  useEffect(() => {
    if (!isProdBlocked && isHydrated && !isAuthorized) {
      router.replace('/avaliacao-dashboard');
    }
  }, [isProdBlocked, isHydrated, isAuthorized, router]);

  if (isProdBlocked) {
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center gap-2 text-destructive">
        <p className="text-sm font-medium">Kit de avaliação desativado em produção até implementação de autenticação server-side.</p>
      </div>
    );
  }

  // Se ainda não hidratou ou não está autorizado, exibe estado de guarda neutro sem flash de dados
  if (!isHydrated || !isAuthorized) {
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center gap-3 text-muted-foreground">
        <CircleNotch className="animate-spin text-primary" size={28} />
        <p className="text-sm">A verificar autorização de sessão...</p>
      </div>
    );
  }

  return <>{children}</>;
}
