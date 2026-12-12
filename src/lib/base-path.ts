/**
 * Préfixe d'URL du site (vide en production normale, « /NewGeorge » pour la
 * vitrine GitHub Pages) et mode vitrine (pages figées, sans serveur).
 */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
export const VITRINE = process.env.NEXT_PUBLIC_VITRINE === "1";
export const asset = (path: string) => `${BASE_PATH}${path}`;
