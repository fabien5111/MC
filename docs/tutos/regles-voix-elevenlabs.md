# Règles d'écriture des textes de voix off (ElevenLabs)

- **Les nombres s'écrivent en chiffres**, pas en lettres (« 28 centimètres », « 1,51 », « 1,62 »). ElevenLabs les interprète mieux ainsi.
- Un texte par ligne, sans numéro ni identifiant (ElevenLabs les lirait).
- Pauses internes à une phrase : `<break time="0.3s" />`.
- Entre deux phrases d'un même fichier : `<break time="2.0s" />` (silence détecté puis coupé automatiquement ; maximum 3 s par balise).
- Pas de renvoi vers « la prochaine partie » : les vidéos peuvent être vues dans le désordre.
- Prononciations littérales pour les mots anglais (ex. « lémeune keurd » pour *lemon curd*).
- Vouvoiement, phrases courtes, impératif.
