/**
 * A student may sign in only with an address on the school domain that is
 * also on the participant list.
 */
export async function isAllowedStudentEmail(email: string, domain: string, exists: (email: string) => Promise<boolean>): Promise<boolean> {
  const e = email.trim().toLowerCase();
  const d = domain.trim().toLowerCase();
  const at = e.lastIndexOf("@");
  if (at < 1 || !d) return false;
  if (e.slice(at + 1) !== d) return false;
  return exists(e);
}
