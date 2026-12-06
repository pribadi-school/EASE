/**
 * The general exam rules: one text for invigilators, one for students.
 * The admin edits them under Admin → Exam rules; these are the starting texts.
 * Format: a line ending in ":" is a heading, "1." starts a numbered item,
 * "a)" on its own line is a sub-item of the item above, other lines are paragraphs.
 */

// Never put a real password here: this file is public on GitHub. The admin can type it in the app.
export const DEFAULT_INVIGILATOR_RULES = `Before the exam starts:
1. Enter the exam room 15 minutes before the exam starts, or when the bell rings.
2. Make sure every student sits at their own desk.
3. Make sure no student sits next to a classmate from the same class.
4. Check every student's exam card. If a student forgot or lost their exam card, send them to the admin in the secretary's office to ask for a new one; this costs a fine of Rp 10,000.
5. Make sure students put their phones (on silent) and their bags at the front of the room.
6. Make sure students use a Chromebook. Devices other than a Chromebook are not allowed.
7. Make sure students open the exam in the Latihan.id app installed on the Chromebook (not the website).
8. Students sign in with their own email account and password. The default password is [default password]. If a student forgot their password, send them to the IT team on the 4th floor to reset it.
9. Lead a prayer before the exam starts.

During the exam:
1. Students may leave the room once 75% of the exam time has passed. They may leave earlier if every student in the room has finished.
2. Keep the exam calm and orderly.
3. Walk around the room regularly to check on the students (every 15 minutes).
4. 5 minutes before the end, tell the students that 5 minutes are left.
5. Fill in the exam report for your session and room on the EASE website.
6. The standby teacher in the corridor helps make sure students enter their room on time and don't walk back and forth to the toilet. The standby teacher also brings extra scratch paper to a room that asks for it.
7. If something goes wrong, report it via WhatsApp.`;

export const DEFAULT_STUDENT_RULES = `1. Enter the exam room 15 minutes before the exam starts. Students who arrive late may still enter, but they get no extra time.
2. Bring your printed exam card to every exam. If you forgot it or lost it, go to the secretary's office straight away to ask for a new exam card; this costs a fine of Rp 10,000.
3. Put your phone and your bag at the front of the room.
4. During the exam you may only leave the room with the invigilator's permission.
5. You must not:
a) ask anyone for the answers;
b) work together with other students;
c) give or receive help with answering the questions;
d) show your work to other students or look at other students' work.
6. When you have finished, you may only leave once 75% of the exam time has passed, or when every student in the room has finished.
7. Leave the room in an orderly way and don't make noise in the corridor.`;

export type RulesBlock =
  | { type: "heading"; text: string }
  | { type: "list"; items: { n: string; text: string; sub: string[] }[] }
  | { type: "p"; text: string };

/** Turns the rules text into headings, numbered lists (with sub-items) and paragraphs. */
export function parseRules(text: string): RulesBlock[] {
  const blocks: RulesBlock[] = [];
  const list = () => {
    const last = blocks.at(-1);
    if (last?.type === "list") return last;
    const fresh: RulesBlock = { type: "list", items: [] };
    blocks.push(fresh);
    return fresh;
  };
  for (const raw of text.replace(/\r/g, "").split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const item = line.match(/^(\d{1,2})[.)]\s+(.*)$/);
    const sub = line.match(/^(?:[a-z][.)]|[-•])\s+(.*)$/);
    const last = blocks.at(-1);
    if (item) list().items.push({ n: item[1], text: item[2], sub: [] });
    else if (sub && last?.type === "list" && last.items.length) last.items.at(-1)!.sub.push(sub[1]);
    else if (line.endsWith(":")) blocks.push({ type: "heading", text: line.slice(0, -1) });
    else blocks.push({ type: "p", text: line });
  }
  return blocks;
}

/** Short fingerprint of a text, so students are asked again when the rules change. */
export function rulesVersion(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}
