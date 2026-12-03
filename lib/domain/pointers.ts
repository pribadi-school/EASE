/** SMP sits "Arabic"; SMA sits "Arabic/Turkish", whose Arabic part uses the same pointer as SMP Arabic. */
export const ARABIC = "Arabic";
export const ARABIC_TURKISH = "Arabic/Turkish";

export interface PointerLink {
  label: string;
  url: string | null;
}

/**
 * The pointer links a student sees for one subject. Arabic/Turkish has two:
 * Arabic (the SMP Arabic link) and Turkish (stored on Arabic/Turkish itself).
 */
export function pointerLinksFor(subject: string, urlOf: (subject: string) => string | null): PointerLink[] {
  if (subject === ARABIC_TURKISH) {
    return [
      { label: "Arabic", url: urlOf(ARABIC) },
      { label: "Turkish", url: urlOf(ARABIC_TURKISH) },
    ];
  }
  return [{ label: subject, url: urlOf(subject) }];
}

/**
 * Exam information is one text per subject. Information saved earlier in
 * separate boxes (rules, allowed, prohibited, password code, duration) is
 * joined into that text, so nothing typed before is lost.
 */
export function examInfoText(r: {
  rules: string | null;
  allowedMaterials: string | null;
  prohibitedMaterials: string | null;
  examCode: string | null;
  durationMinutes: number | null;
}): string {
  const parts = [
    r.rules?.trim() || null,
    r.allowedMaterials?.trim() ? `Allowed: ${r.allowedMaterials.trim()}` : null,
    r.prohibitedMaterials?.trim() ? `Prohibited: ${r.prohibitedMaterials.trim()}` : null,
    r.examCode?.trim() ? `Exam password code: ${r.examCode.trim()}` : null,
    r.durationMinutes ? `Duration: ${r.durationMinutes} minutes` : null,
  ];
  return parts.filter(Boolean).join("\n\n");
}
