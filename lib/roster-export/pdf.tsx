import { Document, Font, Image, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import type { PdfImage } from "@/lib/pdf/data";
import { dayLabel } from "@/lib/format";
import { NOT_ASSIGNED, dutiesByInvigilator, type Roster, type RosterDay } from "./build";

// Wrap at spaces only: the built-in English hyphenation splits Indonesian words ("Pan-casila").
Font.registerHyphenationCallback((word) => [word]);

const NAVY = "#1F3A5F";
const TINT = "#E8F3FC";
const PINK = "#FDF3F3";
const BLUE = "#F1F6FB";
const LINE = "#C9D3DE";
const GREY = "#5B6675";
const RED = "#C62828";
const ROOM_COL = 118;
const CONTENT_W = 841.89 - 2 * 30;

const s = StyleSheet.create({
  page: {
    paddingTop: 26,
    paddingBottom: 34,
    paddingHorizontal: 30,
    fontFamily: "Helvetica",
    fontSize: 8.6,
    color: "#1B2533",
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
    paddingBottom: 8,
    borderBottomWidth: 2,
    borderColor: NAVY,
  },
  logo: { width: 38, height: 38, objectFit: "contain", marginRight: 10 },
  school: {
    fontFamily: "Helvetica-Bold",
    fontSize: 9,
    color: GREY,
    letterSpacing: 0.3,
  },
  title: {
    fontFamily: "Helvetica-Bold",
    fontSize: 15,
    color: NAVY,
    marginTop: 1,
  },
  day: {
    marginLeft: "auto",
    fontFamily: "Helvetica-Bold",
    fontSize: 12,
    color: NAVY,
    backgroundColor: TINT,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 4,
  },
  tr: { flexDirection: "row" },
  th: {
    backgroundColor: NAVY,
    color: "#FFFFFF",
    fontFamily: "Helvetica-Bold",
    fontSize: 8.6,
    paddingVertical: 4,
    paddingHorizontal: 5,
    borderRightWidth: 0.6,
    borderColor: "#FFFFFF",
  },
  thSmall: { fontFamily: "Helvetica", fontSize: 7.6, color: "#DCE7F3" },
  td: {
    paddingVertical: 4,
    paddingHorizontal: 5,
    borderRightWidth: 0.6,
    borderBottomWidth: 0.6,
    borderColor: LINE,
  },
  first: { borderLeftWidth: 0.6 },
  label: { fontFamily: "Helvetica-Bold", fontSize: 9 },
  group: { fontSize: 7.2, color: GREY, marginTop: 1 },
  name: { fontFamily: "Helvetica-Bold", fontSize: 9 },
  missing: { fontFamily: "Helvetica-Bold", fontSize: 9, color: RED },
  subjects: { fontSize: 7, color: GREY, marginTop: 1.5 },
  noExam: { fontSize: 8, color: "#9AA3AE", fontFamily: "Helvetica-Oblique" },
  person: { borderBottomWidth: 0.6, borderColor: LINE, flexDirection: "row" },
  personName: {
    width: 200,
    paddingVertical: 4,
    paddingHorizontal: 5,
    fontFamily: "Helvetica-Bold",
    fontSize: 9,
    borderRightWidth: 0.6,
    borderLeftWidth: 0.6,
    borderColor: LINE,
  },
  count: { fontFamily: "Helvetica", fontSize: 7.4, color: GREY },
  dutyLine: {
    flexDirection: "row",
    paddingVertical: 2.4,
    paddingHorizontal: 5,
  },
  footer: {
    position: "absolute",
    left: 30,
    right: 30,
    bottom: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 7,
    color: "#888888",
  },
});

interface Meta {
  periodName: string;
  schoolName: string;
  academicYear: string;
  logo: PdfImage;
  printed: string;
}

function Head({ meta, right }: { meta: Meta; right: string }) {
  return (
    <View style={s.head} fixed>
      {/* eslint-disable-next-line jsx-a11y/alt-text */}
      <Image src={meta.logo} style={s.logo} />
      <View>
        <Text style={s.school}>
          {meta.schoolName} · {meta.academicYear}
        </Text>
        <Text style={s.title}>Invigilator duty roster · {meta.periodName}</Text>
      </View>
      <Text style={s.day}>{right}</Text>
    </View>
  );
}

function Footer({ meta }: { meta: Meta }) {
  return (
    <View style={s.footer} fixed>
      <Text>Printed {meta.printed} from EASE</Text>
      <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
    </View>
  );
}

function DayPage({ day, meta }: { day: RosterDay; meta: Meta }) {
  const col = (CONTENT_W - ROOM_COL) / Math.max(1, day.sessions.length);
  return (
    <Page size="A4" orientation="landscape" style={s.page}>
      <Head meta={meta} right={dayLabel(day.date)} />
      <View style={s.tr} fixed>
        <Text style={[s.th, { width: ROOM_COL }]}>Room</Text>
        {day.sessions.map((x) => (
          <Text key={x.id} style={[s.th, { width: col }]}>
            Session {x.number}
            <Text style={s.thSmall}>{`  ${x.start}–${x.end}`}</Text>
          </Text>
        ))}
      </View>
      {day.rows.map((row, ri) => {
        const bg = row.kind === "corridor" ? (row.group.startsWith("Female") ? PINK : BLUE) : undefined;
        return (
          <View key={ri} style={[s.tr, row.kind === "corridor" && ri === 1 ? { borderBottomWidth: 1.4, borderColor: NAVY } : {}]} wrap={false}>
            <View style={[s.td, s.first, { width: ROOM_COL, backgroundColor: bg }]}>
              <Text style={s.label}>{row.label}</Text>
              <Text style={s.group}>{row.group}</Text>
            </View>
            {row.cells.map((c, i) => (
              <View key={i} style={[s.td, { width: col, backgroundColor: bg }]}>
                {c.noExam ? (
                  <Text style={s.noExam}>No exam</Text>
                ) : (
                  <>
                    <Text style={c.name ? s.name : s.missing}>{c.name ?? NOT_ASSIGNED}</Text>
                    {c.subjects ? <Text style={s.subjects}>{c.subjects}</Text> : row.kind === "corridor" ? <Text style={s.subjects}>Keeps the corridor clear and quiet</Text> : null}
                  </>
                )}
              </View>
            ))}
          </View>
        );
      })}
      <Footer meta={meta} />
    </Page>
  );
}

function PeoplePage({ roster, meta }: { roster: Roster; meta: Meta }) {
  const people = dutiesByInvigilator(roster.duties);
  return (
    <Page size="A4" orientation="landscape" style={s.page}>
      <Head meta={meta} right="Duties per invigilator" />
      <View style={s.tr} fixed>
        <Text style={[s.th, { width: 200 }]}>Invigilator</Text>
        <Text style={[s.th, { width: CONTENT_W - 200 }]}>Duties</Text>
      </View>
      {people.map((p) => (
        <View key={p.name} style={s.person} wrap={false}>
          <View style={s.personName}>
            <Text>{p.name}</Text>
            <Text style={s.count}>
              {p.duties.filter((d) => d.duty === "Room").length} room · {p.duties.filter((d) => d.duty === "Corridor").length} corridor
            </Text>
          </View>
          <View
            style={{
              width: CONTENT_W - 200,
              borderRightWidth: 0.6,
              borderColor: LINE,
              paddingVertical: 1.6,
            }}
          >
            {p.duties.map((d, i) => (
              <View key={i} style={s.dutyLine}>
                <Text style={{ width: 120 }}>{dayLabel(d.date)}</Text>
                <Text style={{ width: 110 }}>
                  Session {d.session} · {d.start}–{d.end}
                </Text>
                <Text
                  style={{
                    width: 110,
                    fontFamily: "Helvetica-Bold",
                    color: d.duty === "Corridor" ? "#8A5A12" : NAVY,
                  }}
                >
                  {d.place}
                </Text>
                <Text style={{ flex: 1, color: GREY, fontSize: 7.6 }}>{d.duty === "Corridor" ? "Corridor duty" : d.subjects}</Text>
              </View>
            ))}
          </View>
        </View>
      ))}
      <Footer meta={meta} />
    </Page>
  );
}

export async function renderRosterPdf(roster: Roster, meta: Meta): Promise<Buffer> {
  return renderToBuffer(
    <Document title={`Invigilator duty roster · ${meta.periodName}`} author="EASE Exams" language="en">
      {roster.days.map((d) => (
        <DayPage key={d.date} day={d} meta={meta} />
      ))}
      <PeoplePage roster={roster} meta={meta} />
    </Document>,
  );
}
