'use client';

// Bloc repliable des réglages du compte — même habillage que
// `PasswordChangeCard` (bg-surface-container-lowest border border-outline-variant),
// **ouvert par défaut** depuis le menu latéral des réglages : la rubrique est
// déjà un choix du membre, un second clic pour voir son contenu n'apportait
// rien. Il reste repliable, avec le compte visible dans l'en-tête.
import { useEffect, useState } from 'react';

export function SettingsCard({
  icon,
  title,
  count,
  id,
  children,
}: {
  icon: string;
  title: string;
  count: number;
  /** Ancre : un lien `/reglages/<rubrique>#<id>` ouvre le bloc et y amène (lien des e-mails de notification). */
  id?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(true);

  // Un lien `/reglages/<rubrique>#<id>` (menu de recherche, e-mails) amène au
  // bloc, y compris quand on est déjà sur la rubrique (`hashchange`).
  useEffect(() => {
    if (!id) return;
    const aller = () => {
      if (window.location.hash !== `#${id}`) return;
      setOpen(true);
      // Le contenu n'est monté qu'à l'ouverture : attendre le rendu avant de défiler.
      requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }));
    };
    aller();
    window.addEventListener('hashchange', aller);
    return () => window.removeEventListener('hashchange', aller);
  }, [id]);

  return (
    <section id={id} className="mt-6 scroll-mt-24 bg-surface-container-lowest border border-outline-variant">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-4 p-8 md:p-10 text-left"
      >
        <span className="flex items-center gap-3">
          <span className="material-symbols-outlined text-primary text-[22px]">{icon}</span>
          <span className="font-headline-md text-headline-md text-primary">
            {title}
            {count > 0 ? ` (${count})` : ''}
          </span>
        </span>
        <span className="material-symbols-outlined text-on-surface-variant text-[24px] shrink-0">
          {open ? 'expand_less' : 'expand_more'}
        </span>
      </button>
      {open && <div className="px-8 pb-8 md:px-10 md:pb-10">{children}</div>}
    </section>
  );
}
