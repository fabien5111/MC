'use client';

// Outil de test SMTP : saisie libre destinataire/objet/corps OU choix d'un type
// d'e-mail existant (liste déroulante), composé côté serveur sur des données
// fictives et envoyé via /api/admin/send-test-email. Rien n'est lu depuis la base ici, donc
// pas de useMutation/router.refresh() à porter : un état local suffit, avec
// LoadingOverlay le temps de l'appel (cf. CLAUDE.md, section « Spinner »).
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { LoadingOverlay } from '@/components/LoadingOverlay';

const FIELD =
  'w-full bg-surface-container-lowest border border-outline-variant rounded px-4 py-2.5 text-sm focus:outline-none focus:border-primary transition-colors';

export type OptionTypeEmail = { cle: string; famille: string; libelle: string };

const SAISIE_LIBRE = '';

export function TestEmailForm({
  types,
  familles,
  emailParDefaut,
}: {
  types: OptionTypeEmail[];
  familles: string[];
  emailParDefaut: string;
}) {
  const [type, setType] = useState(SAISIE_LIBRE);
  const [apercu, setApercu] = useState<{ sujet: string; html: string } | null>(null);
  const [chargementApercu, setChargementApercu] = useState(false);
  const [email, setEmail] = useState(emailParDefaut);
  const [objet, setObjet] = useState('');
  const [corps, setCorps] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Aperçu du type choisi : composé côté serveur (même contenu que l'envoi), rien n'est envoyé.
  useEffect(() => {
    if (!type) {
      setApercu(null);
      return;
    }
    let annule = false;
    setChargementApercu(true);
    setError(null);
    fetch(`/api/admin/send-test-email?type=${encodeURIComponent(type)}`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.erreur || 'Aperçu impossible.');
        if (!annule) setApercu({ sujet: data.sujet, html: data.html });
      })
      .catch((err) => {
        if (!annule) {
          setApercu(null);
          setError((err as Error).message);
        }
      })
      .finally(() => {
        if (!annule) setChargementApercu(false);
      });
    return () => {
      annule = true;
    };
  }, [type]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const res = await fetch('/api/admin/send-test-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(type ? { email, type } : { email, objet, corps }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.erreur || 'Envoi impossible.');
      setNotice(`E-mail envoyé à ${email}.`);
      // Un type d'e-mail se teste souvent plusieurs fois (autre client mail, autre
      // appareil) : on garde le choix et le destinataire.
      if (type) return;
      // Champs vidés uniquement en cas de succès : sur un échec, la saisie doit
      // rester en place pour être corrigée et renvoyée. Le destinataire part
      // avec le reste — le message de confirmation le rappelle, il est composé
      // avant le vidage.
      setEmail(emailParDefaut);
      setObjet('');
      setCorps('');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <header className="h-20 border-b border-outline-variant bg-surface-bright flex items-center px-margin-desktop sticky top-0 z-10">
        <div>
          <h2 className="font-headline-md text-on-surface text-titre-sous">Test e-mail</h2>
          <div className="flex items-center gap-2 text-xs text-on-surface-variant mt-0.5">
            <Link href="/admin" className="hover:text-primary transition-colors">
              Admin
            </Link>
            <span className="material-symbols-outlined text-[10px]">chevron_right</span>
            <span>Test e-mail</span>
          </div>
        </div>
      </header>

      <div className={`p-margin-desktop ${type ? 'max-w-3xl' : 'max-w-xl'}`}>
        <form
          onSubmit={submit}
          className="flex flex-col gap-4 bg-surface-container-lowest border border-outline-variant rounded p-6"
        >
          <div className="space-y-1">
            <label className="text-sm font-medium text-secondary" htmlFor="type">
              Type d’e-mail
            </label>
            <select id="type" value={type} onChange={(e) => setType(e.target.value)} className={FIELD}>
              <option value={SAISIE_LIBRE}>Saisie libre</option>
              {familles.map((f) => (
                <optgroup key={f} label={f}>
                  {types
                    .filter((t) => t.famille === f)
                    .map((t) => (
                      <option key={t.cle} value={t.cle}>
                        {t.libelle}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
            {type && (
              <p className="text-xs text-on-surface-variant">
                Contenu réel de l’e-mail, rempli avec des données fictives. L’objet est précédé de « [TEST] ». Rien n’est
                enregistré ni notifié.
              </p>
            )}
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium text-secondary" htmlFor="email">
              Destinataire
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nom@exemple.com"
              className={FIELD}
            />
          </div>
          {type ? (
            <div className="space-y-2">
              <p className="text-sm font-medium text-secondary">Aperçu</p>
              {apercu && <p className="text-sm text-on-surface">Objet : {apercu.sujet}</p>}
              {chargementApercu && <p className="text-sm text-on-surface-variant">Chargement de l’aperçu…</p>}
              {apercu && (
                <iframe
                  title="Aperçu de l’e-mail"
                  sandbox=""
                  srcDoc={apercu.html}
                  className="w-full h-[640px] border border-outline-variant rounded bg-white"
                />
              )}
            </div>
          ) : (
            <>
          <div className="space-y-1">
            <label className="text-sm font-medium text-secondary" htmlFor="objet">
              Objet
            </label>
            <input id="objet" type="text" required value={objet} onChange={(e) => setObjet(e.target.value)} className={FIELD} />
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium text-secondary" htmlFor="corps">
              Corps du message
            </label>
            <textarea
              id="corps"
              required
              rows={8}
              value={corps}
              onChange={(e) => setCorps(e.target.value)}
              className={FIELD}
            />
          </div>

            </>
          )}

          {error && <p className="text-sm text-error">{error}</p>}
          {notice && <p className="text-sm text-primary">{notice}</p>}

          <button
            type="submit"
            disabled={busy || chargementApercu}
            className="self-start px-6 py-2.5 bg-primary text-on-primary text-sm font-medium rounded hover:opacity-90 transition-all disabled:opacity-60"
          >
            Envoyer
          </button>
        </form>
      </div>

      <LoadingOverlay visible={busy} />
    </>
  );
}
