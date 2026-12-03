/** The test-student sign-in exists only on a developer machine, never in production. */
export const devStudentLoginOn = () => process.env.NODE_ENV !== "production" && process.env.DEV_STUDENT_LOGIN === "true";
