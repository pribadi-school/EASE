import { describe, expect, test } from "vitest";
import { isOldStaffLoginSegment, isStaffLoginSegment, STAFF_LOGIN, STUDENT_LOGIN } from "@/lib/auth/paths";

describe("sign-in addresses", () => {
  test("students use the site address, staff use /invigilatorEASE", () => {
    expect(STUDENT_LOGIN).toBe("/");
    expect(STAFF_LOGIN).toBe("/invigilatorEASE");
  });
  test("the staff page matches any capitalisation", () => {
    for (const s of ["invigilatorEASE", "invigilatorease", "INVIGILATOREASE", "InvigilatorEase"]) expect(isStaffLoginSegment(s)).toBe(true);
  });
  test("other words are not the staff page", () => {
    for (const s of ["login", "invigilator", "invigilatorEASE2", "supervisorEASE", "admin", ""]) expect(isStaffLoginSegment(s)).toBe(false);
  });
  test("the old /supervisorEASE address is recognised (it forwards to the new one)", () => {
    for (const s of ["supervisorEASE", "supervisorease", "SUPERVISOREASE"]) expect(isOldStaffLoginSegment(s)).toBe(true);
    for (const s of ["invigilatorEASE", "supervisor", ""]) expect(isOldStaffLoginSegment(s)).toBe(false);
  });
});
