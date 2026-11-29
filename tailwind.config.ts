import type { Config } from 'tailwindcss';

// Design tokens transposés depuis le site vanilla (index.html > tailwind-config).
// Thème Material-3 « Je pâtisse ! ». Toute évolution du DA se fait ici.
const config: Config = {
  darkMode: 'class',
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      // Point de bascule du sommaire de recette : au-dessus, le rail latéral
      // (`.recipe-toc`) ; en dessous, le bouton flottant et son tiroir. La
      // valeur était jusqu'ici écrite trois fois en dur dans app/globals.css ;
      // elle est déclarée ici pour que le CSS et les composants la citent au
      // lieu de la recopier. `701px` et non `700px` : la borne du rail est
      // `max-width: 700px`, celle-ci est son complément exact.
      // `row` : point de bascule des rangées défilantes de l'accueil — trois
      // cartes visibles au-dessus, deux en dessous (et une seule sous `sm`,
      // à 85 % de large pour laisser deviner la suivante).
      screens: { rail: '701px', row: '900px' },
      colors: {
        'on-tertiary-fixed-variant': '#584044',
        'on-secondary-fixed': '#311118',
        'surface-container-low': '#fff0f0',
        'on-tertiary-container': '#aa8c90',
        'on-error-container': '#93000a',
        'surface-container-highest': '#efdfde',
        tertiary: '#251216',
        'primary-fixed': '#ffd9dd',
        'on-secondary-fixed-variant': '#633b42',
        outline: '#847374',
        'tertiary-fixed': '#fddade',
        'secondary-fixed': '#ffd9de',
        'surface-container': '#fbeae9',
        surface: '#fff8f7',
        'primary-container': '#4a1e26',
        primary: '#300a12',
        secondary: '#7e5259',
        'surface-dim': '#e7d6d6',
        'outline-variant': '#d6c2c3',
        'on-secondary': '#ffffff',
        'on-primary': '#ffffff',
        'on-tertiary': '#ffffff',
        'inverse-on-surface': '#feedec',
        background: '#fff8f7',
        'on-primary-fixed': '#350e16',
        'error-container': '#ffdad6',
        'surface-bright': '#fff8f7',
        'surface-variant': '#efdfde',
        'surface-tint': '#854f57',
        error: '#ba1a1a',
        'on-primary-fixed-variant': '#6a3840',
        'secondary-fixed-dim': '#f0b8c0',
        'on-surface-variant': '#514345',
        'on-secondary-container': '#7b5056',
        'inverse-surface': '#382e2e',
        'on-tertiary-fixed': '#291619',
        'secondary-container': '#ffc6ce',
        'on-background': '#221a1a',
        'inverse-primary': '#fab4bd',
        'surface-container-lowest': '#ffffff',
        'on-surface': '#221a1a',
        'on-primary-container': '#c1828b',
        'tertiary-container': '#3b262a',
        'surface-container-high': '#f5e4e4',
        'on-error': '#ffffff',
        'tertiary-fixed-dim': '#e0bec2',
        'primary-fixed-dim': '#fab4bd',
        // Badges d'ingrédients de la recherche avancée (inclure / exclure).
        // Ces verts et ces rouges n'appartiennent pas à la palette Material du
        // thème : ils sont nommés ici plutôt qu'écrits en dur dans les
        // composants, pour rester modifiables au même endroit que le reste du
        // DA. Le rouge d'exclusion est volontairement distinct de `error` —
        // exclure un ingrédient n'est pas une erreur.
        'ingredient-include': '#d7ecd9',
        'ingredient-include-text': '#1f4d2b',
        'ingredient-include-border': '#8fc39b',
        'ingredient-exclude': '#ffdad6',
        'ingredient-exclude-text': '#93000a',
        'ingredient-exclude-border': '#e4a49e',
      },
      borderRadius: {
        DEFAULT: '0.125rem',
        lg: '0.25rem',
        xl: '0.5rem',
        // Attention : `full` est volontairement surchargé (12 px, pas 9999 px).
        // C'est le rayon des surfaces du thème — cartes, encarts, gros boutons.
        // Les maquettes de design, elles, tournent sur un Tailwind par défaut
        // où `rounded-full` vaut 9999 px : recopier leurs classes telles quelles
        // donne des pilules là où le site veut des angles doux, et inversement.
        full: '0.75rem',
        // Vraie pilule. Réservée aux éléments dont la forme *est* la
        // signification : pastilles de filtre, badges de comptage, petits
        // boutons d'action ronds. Un chip à angles droits ne se lit pas comme
        // un chip. Ne pas l'étendre aux cartes ni aux blocs.
        pill: '999px',
      },
      spacing: {
        unit: '8px',
        gutter: '24px',
        'margin-desktop': '64px',
        'container-max': '1200px',
        'margin-mobile': '16px',
      },
      // Référencent les variables CSS posées par `next/font/google`
      // (`app/fonts.ts`, appliquées sur `<html>` dans `app/layout.tsx`),
      // jamais le nom de famille littéral : c'est ce qui permet à Next de
      // servir la police depuis `/_next/static` plutôt que d'aller la
      // chercher sur `fonts.googleapis.com` à chaque page.
      fontFamily: {
        'headline-lg': ['var(--font-playfair-display)', 'serif'],
        'body-md': ['var(--font-work-sans)', 'sans-serif'],
        'body-lg': ['var(--font-work-sans)', 'sans-serif'],
        'headline-md': ['var(--font-playfair-display)', 'serif'],
        'display-lg': ['var(--font-playfair-display)', 'serif'],
        'label-md': ['var(--font-work-sans)', 'sans-serif'],
        logo: ['var(--font-parisienne)', 'cursive'],
      },
      fontSize: {
        'headline-lg': ['40px', { lineHeight: '48px', fontWeight: '600' }],
        'body-md': ['16px', { lineHeight: '24px', fontWeight: '400' }],
        'body-lg': ['18px', { lineHeight: '28px', fontWeight: '400' }],
        'headline-md': ['28px', { lineHeight: '36px', fontWeight: '500' }],
        'display-lg': ['64px', { lineHeight: '72px', letterSpacing: '-0.02em', fontWeight: '700' }],
        'label-md': ['14px', { lineHeight: '20px', letterSpacing: '0.05em', fontWeight: '600' }],
        // Échelle des titres (JEP-428) : trois niveaux, une seule classe chacun.
        // Un titre ne porte jamais de taille propre. Page : 32 px sur téléphone
        // (375 px), 40 px dès 1 024 px, fluide entre les deux ; section : 28 px ;
        // sous-section et titre de fenêtre : 20 px.
        'titre-page': ['clamp(2rem, 1.711rem + 1.233vw, 2.5rem)', { lineHeight: '1.2', fontWeight: '600' }],
        'titre-section': ['1.75rem', { lineHeight: '2.25rem', fontWeight: '500' }],
        'titre-sous': ['1.25rem', { lineHeight: '1.75rem', fontWeight: '600' }],
      },
    },
  },
  plugins: [],
};

export default config;
