'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { trackEvent } from '@/lib/analytics';

// Lien du bloc « Nos formules » : un `<Link>` qui compte le clic (GA4, après
// accord de l'utilisateur — `trackEvent` est muet sinon).
export function LienFormules({
  emplacement,
  formule,
  className,
  children,
}: {
  emplacement: 'accueil_carte' | 'accueil_comparer';
  formule?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link
      href="/plans"
      prefetch={false}
      className={className}
      onClick={() => trackEvent('clic_formules', { emplacement, formule })}
    >
      {children}
    </Link>
  );
}
