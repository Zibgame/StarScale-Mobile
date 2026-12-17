// English is the source language. Dates and amounts follow the language shown (Intl). The web app's five other languages are
// ported here screen by screen: until a text has its translation, English is shown.
export const locales = ["en", "fr", "es", "de", "it", "pt"] as const;
export type Locale = (typeof locales)[number];
export const localeNames: Record<Locale, string> = { en: "English", fr: "Français", es: "Español", de: "Deutsch", it: "Italiano", pt: "Português" };

const fr: Record<string, string> = {
  Today: "Aujourd’hui", Tools: "Outils", Settings: "Paramètres",
  "Sales today": "Ventes du jour", "Orders to ship": "Commandes à expédier", "Tracking ready": "Suivis prêts",
  "Demo data: not your shop yet.": "Données de démonstration : pas encore votre boutique.",
  "No order today": "Aucune commande aujourd’hui", "This shop is disconnected": "Cette boutique est déconnectée",
  "AI Listings": "Annonces IA", "Sheet Sync": "Sheet Sync", CleanDrop: "CleanDrop",
  "Turn textures into listing photos": "Transformez des textures en photos d’annonces",
  "Orders to a sheet, tracking to Etsy": "Commandes vers une feuille, suivis vers Etsy",
  "Clean images in a batch": "Nettoyez des images en lot",
  "Coming next": "Bientôt", Theme: "Thème", System: "Système", Light: "Clair", Dark: "Sombre", Language: "Langue",
  Notifications: "Notifications", Updates: "Mises à jour", "Check for an update": "Rechercher une mise à jour",
  "Test the alert": "Tester l’alerte", "New sale": "Nouvelle vente", "{count} tracking numbers ready to send": "{count} suivis prêts à envoyer",
  Shop: "Boutique", "Notification history": "Historique des notifications", "Nothing yet.": "Rien pour l’instant.",
  Version: "Version", "Restart to apply": "Relancer pour appliquer", "Checking…": "Vérification…", "You are up to date.": "Vous êtes à jour.", "The update server did not answer. Try again later.": "Le serveur de mises à jour n’a pas répondu. Réessayez plus tard.", "Sale alerts": "Alertes de vente", "Tracking alerts": "Alertes de suivi", "Show the amount on the lock screen": "Afficher le montant sur l’écran verrouillé",
};
const tables: Partial<Record<Locale, Record<string, string>>> = { fr };

export function translate(locale: Locale, text: string, params?: Record<string, string | number>) {
  const found = (tables[locale]?.[text] ?? text);
  return params ? found.replace(/\{(\w+)\}/g, (_, key) => String(params[key] ?? `{${key}}`)) : found;
}

export const money = (locale: Locale, value: number, currency: string) => new Intl.NumberFormat(locale, { style: "currency", currency }).format(value);
export const day = (locale: Locale, date: Date) => new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long" }).format(date);
