import { describe, expect, test } from "vitest";
import { isStaffLoginSegment, STAFF_LOGIN, STUDENT_LOGIN } from "@/lib/auth/paths";

describe("sign-in addresses", () => {
  test("students use the site address, staff use /supervisorEASE", () => {
    expect(STUDENT_LOGIN).toBe("/");
    expect(STAFF_LOGIN).toBe("/supervisorEASE");
  });
  test("the staff page matches any capitalisation", () => {
    for (const s of ["supervisorEASE", "supervisorease", "SUPERVISOREASE", "SupervisorEase"]) expect(isStaffLoginSegment(s)).toBe(true);
  });
  test("other words are not the staff page", () => {
    for (const s of ["login", "supervisor", "supervisorEASE2", "admin", ""]) expect(isStaffLoginSegment(s)).toBe(false);
  });
});
