/** Where each kind of user signs in. Students use the site address itself; staff use a separate page. */
export const STUDENT_LOGIN = "/";
export const STAFF_LOGIN_SEGMENT = "invigilatorEASE";
export const STAFF_LOGIN = `/${STAFF_LOGIN_SEGMENT}`;
/** The staff page's earlier address; links and bookmarks to it are sent to STAFF_LOGIN. */
const OLD_STAFF_LOGIN_SEGMENT = "supervisorEASE";

/** The staff page matches any capitalisation, so typing /invigilatorease on a phone still works. */
export function isStaffLoginSegment(segment: string): boolean {
  return segment.toLowerCase() === STAFF_LOGIN_SEGMENT.toLowerCase();
}

export function isOldStaffLoginSegment(segment: string): boolean {
  return segment.toLowerCase() === OLD_STAFF_LOGIN_SEGMENT.toLowerCase();
}
