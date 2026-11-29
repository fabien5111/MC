import type { Metadata } from 'next';
import { requireFullAdmin } from '@/lib/auth';
import { getSiteSettings } from '@/lib/site';
import { BannerManager } from '@/components/admin/BannerManager';
import { RecipeDefaultPhotoManager } from '@/components/admin/RecipeDefaultPhotoManager';
import { SiteCoverPhotoManager } from '@/components/admin/SiteCoverPhotoManager';
import { EmailSignaturePhotoManager } from '@/components/admin/EmailSignaturePhotoManager';
import { CLE_LIEN_SIGNATURE, CLE_PHOTO_SIGNATURE } from '@/lib/email-gabarit';
import { RecipeImageBackfill } from '@/components/admin/RecipeImageBackfill';
import { StorageBackfillManager } from '@/components/admin/StorageBackfillManager';

export const metadata: Metadata = { title: 'Photos du site | Admin — Je pâtisse !' };

export default async function AdminPhotosPage() {
  await requireFullAdmin(); // paramètres du site : admin complet
  const settings = await getSiteSettings([
    'banner_home_web',
    'banner_home_tablette',
    'banner_home_mobile',
    'recipe_default_photo',
    'og_site_cover',
    CLE_PHOTO_SIGNATURE,
    CLE_LIEN_SIGNATURE,
  ]);

  return (
    <>
      <header className="flex items-center h-16 px-margin-desktop bg-surface/80 backdrop-blur-md border-b border-outline-variant sticky top-0 z-20">
        <span className="font-headline-md text-2xl text-primary">Photos du site</span>
      </header>
      <main className="flex-1 overflow-y-auto p-gutter lg:px-margin-desktop lg:py-12 bg-surface">
        <section className="mb-12 max-w-4xl">
          <h2 className="font-headline-md text-primary mb-2 text-titre-section">Bannière de la page d&apos;accueil</h2>
          <p className="text-on-surface-variant mb-8">
            Une photo par appareil. L&apos;image est recadrée automatiquement : gardez le sujet au
            centre. Sans photo pour un appareil, la version web est utilisée.
          </p>
          <BannerManager initial={settings} />
        </section>
        <section className="mb-12 max-w-4xl">
          <h2 className="font-headline-md text-primary mb-2 text-titre-section">Photo par défaut des cartes recette</h2>
          <p className="text-on-surface-variant mb-8">
            Affichée à la place du pictogramme sur les cartes recette (accueil, recherche, carnet,
            profils, suggestions) quand l&apos;auteur n&apos;a pas ajouté de photo.
          </p>
          <RecipeDefaultPhotoManager initialUrl={settings.recipe_default_photo || null} />
        </section>
        <section className="mb-12 max-w-4xl">
          <h2 className="font-headline-md text-primary mb-2 text-titre-section">Carte de partage du site</h2>
          <p className="text-on-surface-variant mb-8">
            Photo affichée à droite de la carte d&apos;aperçu quand on partage l&apos;adresse du
            site sur Facebook, WhatsApp, Pinterest… Format vertical 500 × 630 px, en JPEG. Sans
            photo, la carte s&apos;affiche en texte seul.
          </p>
          <SiteCoverPhotoManager initialUrl={settings.og_site_cover || null} />
        </section>
        <section className="mb-12 max-w-4xl">
          <h2 className="font-headline-md text-primary mb-2 text-titre-section">Signature des e-mails</h2>
          <p className="text-on-surface-variant mb-8">
            Photo affichée sous « L&apos;équipe de Je pâtisse ! » en bas de tous les e-mails envoyés
            par le site, au format 1600 × 320 px (le recadrage s&apos;ouvre au dépôt). Sans photo,
            les e-mails partent avec la seule signature. Un lien facultatif rend la photo
            cliquable.
          </p>
          <EmailSignaturePhotoManager
            initialUrl={settings[CLE_PHOTO_SIGNATURE] || null}
            initialLien={settings[CLE_LIEN_SIGNATURE] || ''}
          />
        </section>
        <section className="mb-12 max-w-4xl">
          <RecipeImageBackfill
            column="hero_thumb_url"
            title="Miniatures des fournées"
            description="Génère la miniature des recettes créées avant son ajout, pour qu'elles affichent une vignette dans les listes de fournées de l'écran « En cuisine » au lieu de l'icône par défaut. Les recettes créées ou modifiées depuis en ont déjà une — relancer ne les retouche pas."
          />
        </section>
        <section className="mb-12 max-w-4xl">
          <RecipeImageBackfill
            column="hero_card_url"
            title="Vignettes des cartes recette"
            description="Génère la vignette des recettes créées avant son ajout, pour les cartes recette de l'accueil, la recherche, le carnet, les profils et les suggestions, au lieu de transporter la photo en pleine définition. Les recettes créées ou modifiées depuis en ont déjà une — relancer ne les retouche pas."
          />
        </section>
        <section className="mb-12 max-w-4xl">
          <h2 className="font-headline-md text-primary mb-2 text-titre-section">
            Reprise vers le stockage objet (lot B3)
          </h2>
          <p className="text-on-surface-variant mb-8">
            Dépose sur le stockage objet les images encore stockées en base (créées avant la
            migration), cible par cible. La donnée d&apos;origine n&apos;est jamais supprimée ici —
            reprenable sans risque, y compris en cas d&apos;interruption.
          </p>
          <StorageBackfillManager />
        </section>
      </main>
    </>
  );
}
