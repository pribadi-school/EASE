/** Where each kind of user signs in. Students use the site address itself; staff use a separate page. */
export const STUDENT_LOGIN = "/";
export const STAFF_LOGIN_SEGMENT = "supervisorEASE";
export const STAFF_LOGIN = `/${STAFF_LOGIN_SEGMENT}`;

/** The staff page matches any capitalisation, so typing /supervisorease on a phone still works. */
export function isStaffLoginSegment(segment: string): boolean {
  return segment.toLowerCase() === STAFF_LOGIN_SEGMENT.toLowerCase();
}
