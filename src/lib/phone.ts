/**
 * Formate un numéro de téléphone français au format standard "XX XX XX XX XX"
 * (ex: "0556123456" ou "+33556123456" -> "05 56 12 34 56").
 */
export function formatPhoneFr(raw: string | null | undefined): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';

  const compact = trimmed.replace(/[^\d+]/g, '');

  // +33 X XX XX XX XX -> 0X XX XX XX XX
  if (/^\+33\d{9}$/.test(compact)) {
    const local = '0' + compact.slice(3);
    return local.replace(/(\d{2})(?=\d)/g, '$1 ');
  }

  // 0033 X XX XX XX XX -> 0X XX XX XX XX
  if (/^0033\d{9}$/.test(compact)) {
    const local = '0' + compact.slice(4);
    return local.replace(/(\d{2})(?=\d)/g, '$1 ');
  }

  // 10 chiffres français (ex: 0556123456)
  if (/^\d{10}$/.test(compact)) {
    return compact.replace(/(\d{2})(?=\d)/g, '$1 ');
  }

  return trimmed;
}

/**
 * Construit un lien tel: propre (chiffres et éventuel + initial uniquement).
 */
export function sanitizeTelHref(raw: string): string {
  const cleaned = raw.replace(/[^\d+]/g, '');
  return `tel:${cleaned}`;
}
