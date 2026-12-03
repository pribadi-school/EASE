import { Circle, Document, Ellipse, Image, Page, Path, Polygon, Rect, StyleSheet, Svg, Text, View } from "@react-pdf/renderer";
import type { ReactNode } from "react";
import type { ReportPdfData } from "./data";
import { formatTanggalID, formatTanggalPendek, statusID, timeID, timeRangeID } from "./strings";

const NAVY = "#1F3A5F";
const TINT = "#E8EEF6";
const LINE = "#9AA3AE";
const RED = "#C62828";
// School stationery colours (letterhead icons and footer band)
const BRAND_RED = "#D7202D";
const BRAND_NAVY = "#1B2A63";
const BRAND_BLUE = "#2B55A3";

const PAGE_W = 595.28;
const BAND_H = 79;

const s = StyleSheet.create({
  page: { paddingTop: 24, paddingBottom: BAND_H + 22, paddingHorizontal: 40, fontFamily: "Helvetica", fontSize: 9.2, color: "#111111", lineHeight: 1.3 },
  head: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
  brand: { width: 245, flexDirection: "row", alignItems: "center" },
  logo: { width: 52, height: 52, objectFit: "contain" },
  wordmark: { flex: 1, marginLeft: 8 },
  wordmarkSmall: { fontFamily: "Helvetica-Bold", fontSize: 8.6, color: BRAND_BLUE, letterSpacing: 0.4, lineHeight: 1.1 },
  wordmarkBig: { fontFamily: "Helvetica-Bold", fontSize: 27, color: BRAND_RED, lineHeight: 1 },
  bar: { width: 3.5, height: 64, backgroundColor: BRAND_NAVY, marginRight: 9 },
  org: { flex: 1 },
  foundation: { fontFamily: "Helvetica-Bold", fontSize: 14.5, color: BRAND_NAVY, lineHeight: 1.1 },
  contact: { flexDirection: "row", alignItems: "center", marginTop: 1.6 },
  contactText: { fontSize: 7.4, color: "#3a3f47", marginLeft: 4 },
  title: { fontFamily: "Helvetica-Bold", fontSize: 12, textAlign: "center" },
  sub: { fontFamily: "Helvetica-Bold", fontSize: 10, textAlign: "center", marginBottom: 6 },
  draft: { color: RED, fontFamily: "Helvetica-Bold", fontSize: 9, textAlign: "center", marginTop: -5, marginBottom: 6 },
  kvRow: { flexDirection: "row", marginBottom: 1 },
  kvKey: { width: 120 },
  kvSep: { width: 10 },
  h: { fontFamily: "Helvetica-Bold", fontSize: 10.2, color: NAVY, marginTop: 6, marginBottom: 2 },
  table: { borderTopWidth: 0.5, borderLeftWidth: 0.5, borderColor: LINE },
  tr: { flexDirection: "row" },
  th: { backgroundColor: NAVY, color: "#FFFFFF", fontFamily: "Helvetica-Bold", fontSize: 8.6, paddingVertical: 2.6, paddingHorizontal: 4, borderRightWidth: 0.5, borderBottomWidth: 0.5, borderColor: NAVY, textAlign: "center" },
  td: { fontSize: 8.6, paddingVertical: 1.5, paddingHorizontal: 4, borderRightWidth: 0.5, borderBottomWidth: 0.5, borderColor: LINE },
  group: { backgroundColor: TINT, fontFamily: "Helvetica-Bold" },
  c: { textAlign: "center" },
  notes: { borderWidth: 0.5, borderColor: LINE, padding: 4, minHeight: 24 },
  signRow: { flexDirection: "row", justifyContent: "space-around", marginTop: 8 },
  signCol: { width: "44%", alignItems: "center" },
  signSpace: { height: 42, justifyContent: "center", alignItems: "center" },
  signImg: { width: 140, height: 46, objectFit: "contain" },
  signName: { fontFamily: "Helvetica-Bold", textDecoration: "underline" },
  footerBlock: { position: "absolute", left: 0, bottom: 0, width: PAGE_W, height: BAND_H + 16 },
  pageLabel: { position: "absolute", left: 40, right: 40, top: 2, textAlign: "center", fontSize: 7, color: "#888888" },
  band: { position: "absolute", left: 0, bottom: 0, width: PAGE_W, height: BAND_H },
  tagline: { position: "absolute", right: 34, bottom: 27, fontFamily: "Helvetica-BoldOblique", fontSize: 11, color: "#FFFFFF" },
});

type Col = { w: number | string; align?: "center" | "left" };

function Row({ cols, cells, header, group }: { cols: Col[]; cells: ReactNode[]; header?: boolean; group?: boolean }) {
  return (
    <View style={s.tr} wrap={false}>
      {cells.map((c, i) => (
        <Text key={i} style={[header ? s.th : s.td, group ? s.group : {}, { width: cols[i].w }, !header && cols[i].align === "center" ? s.c : {}]}>
          {c}
        </Text>
      ))}
    </View>
  );
}

/** Small red icons for the letterhead contact lines (10×10 drawing area). */
function Icon({ kind }: { kind: "pin" | "phone" | "mail" | "web" }) {
  return (
    <Svg width={8} height={8} viewBox="0 0 10 10">
      {kind === "pin" && (
        <>
          <Path d="M5 0.4C3 0.4 1.4 2 1.4 4c0 2.7 3.6 5.7 3.6 5.7S8.6 6.7 8.6 4C8.6 2 7 0.4 5 0.4Z" fill={BRAND_RED} />
          <Circle cx={5} cy={4} r={1.3} fill="#FFFFFF" />
        </>
      )}
      {kind === "phone" && (
        <>
          <Rect x={1.8} y={0.8} width={6.4} height={8.4} rx={1.2} fill={BRAND_RED} />
          <Rect x={3} y={2.2} width={4} height={4} fill="#FFFFFF" />
          <Circle cx={5} cy={7.7} r={0.6} fill="#FFFFFF" />
        </>
      )}
      {kind === "mail" && (
        <>
          <Rect x={0.5} y={1.8} width={9} height={6.6} rx={1} fill={BRAND_RED} />
          <Path d="M1 2.6L5 5.7L9 2.6" stroke="#FFFFFF" strokeWidth={0.9} fill="none" />
        </>
      )}
      {kind === "web" && (
        <>
          <Circle cx={5} cy={5} r={4.3} fill={BRAND_RED} />
          <Ellipse cx={5} cy={5} rx={1.9} ry={4.3} stroke="#FFFFFF" strokeWidth={0.7} fill="none" />
          <Path d="M0.8 5H9.2M5 0.7V9.3" stroke="#FFFFFF" strokeWidth={0.7} fill="none" />
        </>
      )}
    </Svg>
  );
}

/** Letterhead in the school's style: logo and name, a navy bar, then the foundation and its contacts. */
function Letterhead({ d, title }: { d: ReportPdfData; title: string }) {
  const [first, ...rest] = d.foundationName.split(" ");
  const lines: { icon: "pin" | "phone" | "mail" | "web"; text: string }[] = [
    { icon: "pin", text: d.address },
    { icon: "phone", text: d.phone },
    { icon: "mail", text: d.email },
    { icon: "web", text: d.website },
  ];
  return (
    <>
      <View style={s.head}>
        <View style={s.brand}>
          {/* eslint-disable-next-line jsx-a11y/alt-text */}
          <Image src={d.logo} style={s.logo} />
          <View style={s.wordmark}>
            {d.wordmarkSmall ? <Text style={s.wordmarkSmall}>{d.wordmarkSmall}</Text> : null}
            <Text style={s.wordmarkBig}>{d.wordmarkBig}</Text>
          </View>
        </View>
        <View style={s.bar} />
        <View style={s.org}>
          <Text style={s.foundation}>{first}</Text>
          {rest.length > 0 && <Text style={s.foundation}>{rest.join(" ")}</Text>}
          <View style={{ marginTop: 4 }}>
            {lines
              .filter((l) => l.text)
              .map((l) => (
                <View key={l.icon} style={s.contact}>
                  <Icon kind={l.icon} />
                  <Text style={s.contactText}>{l.text}</Text>
                </View>
              ))}
          </View>
        </View>
      </View>
      <Text style={s.title}>{title}</Text>
      <Text style={s.sub}>{d.periodLine}</Text>
      {d.isDraft && <Text style={s.draft}>DRAF — BELUM DISERAHKAN OLEH INVIGILATOR</Text>}
    </>
  );
}

function KV({ rows, keyWidth = 120 }: { rows: [string, string][]; keyWidth?: number }) {
  return (
    <View>
      {rows.map(([k, v]) => (
        <View key={k} style={s.kvRow}>
          <Text style={[s.kvKey, { width: keyWidth }]}>{k}</Text>
          <Text style={s.kvSep}>:</Text>
          <Text style={{ flex: 1 }}>{v}</Text>
        </View>
      ))}
    </View>
  );
}

function Signatures({ d }: { d: ReportPdfData }) {
  return (
    <View style={s.signRow} wrap={false}>
      <View style={s.signCol}>
        <Text>Mengetahui,</Text>
        <Text>{d.officerTitle}</Text>
        <View style={s.signSpace} />
        <Text style={s.signName}>{d.officerName}</Text>
      </View>
      <View style={s.signCol}>
        <Text>
          {d.city}, {formatTanggalPendek(d.date)}
        </Text>
        <Text>Invigilator</Text>
        <View style={s.signSpace}>
          {/* eslint-disable-next-line jsx-a11y/alt-text */}
          {d.signature && <Image src={d.signature} style={s.signImg} />}
        </View>
        <Text style={s.signName}>{d.supervisorName}</Text>
      </View>
    </View>
  );
}

/** Page label above the school's footer band (diagonal red and navy shapes, tagline in white). */
function Footer({ label, tagline }: { label: string; tagline: string }) {
  return (
    <View style={s.footerBlock} fixed>
      <Text style={s.pageLabel} render={({ subPageNumber }) => `${label} - Halaman ${subPageNumber}`} />
      <View style={s.band}>
        <Svg width={PAGE_W} height={BAND_H} viewBox="0 0 900 120">
          <Polygon points="0,12 205,120 0,120" fill={BRAND_RED} />
          <Polygon points="70,40 360,120 100,120" fill={BRAND_NAVY} />
          <Polygon points="385,48 900,48 900,120 330,120" fill={BRAND_RED} />
          <Polygon points="351,92 900,92 900,120 330,120" fill={BRAND_BLUE} />
        </Svg>
        <Text style={s.tagline}>{tagline}</Text>
      </View>
    </View>
  );
}

const room = (d: ReportPdfData) => `${d.roomNumber} (${d.roomGender === "PUTRI" ? "Putri" : "Putra"})`;
const footerTail = (d: ReportPdfData) => `Ruang ${d.roomNumber} - Sesi ${d.session} - ${formatTanggalPendek(d.date)}`;

export function BeritaAcaraPage({ d }: { d: ReportPdfData }) {
  const colsA: Col[] = [
    { w: "14%", align: "center" },
    { w: "30%" },
    { w: "20%", align: "center" },
    { w: "12%", align: "center" },
    { w: "12%", align: "center" },
    { w: "12%", align: "center" },
  ];
  const colsB: Col[] = [{ w: "8%", align: "center" }, { w: "44%" }, { w: "12%", align: "center" }, { w: "36%" }];
  const colsC: Col[] = [{ w: "8%", align: "center" }, { w: "74%" }, { w: "18%", align: "center" }];
  return (
    <Page size="A4" style={s.page}>
      <Letterhead d={d} title="BERITA ACARA PELAKSANAAN UJIAN" />
      <Text style={{ marginBottom: 4 }}>
        Pada hari ini {formatTanggalID(d.date).split(",")[0]}, tanggal {formatTanggalPendek(d.date)}, telah dilaksanakan {d.periodLine.split(" SEMESTER")[0]} dengan rincian sebagai berikut:
      </Text>
      <View style={{ flexDirection: "row" }}>
        <View style={{ width: "52%" }}>
          <KV
            keyWidth={88}
            rows={[
              ["Hari / Tanggal", formatTanggalID(d.date)],
              ["Sesi", String(d.session)],
              ["Ruang", room(d)],
            ]}
          />
        </View>
        <View style={{ width: "48%" }}>
          <KV
            keyWidth={104}
            rows={[
              ["Waktu Pelaksanaan", d.start && d.end ? timeRangeID(d.start, d.end) : "—"],
              ["Invigilator", d.supervisorName],
            ]}
          />
        </View>
      </View>

      <Text style={s.h}>A. Mata Pelajaran dan Jumlah Peserta</Text>
      <View style={s.table}>
        <Row header cols={colsA} cells={["Kelas", "Mata Pelajaran", "Jadwal", "Terdaftar", "Hadir", "Tidak Hadir"]} />
        {d.groups.map((g) => (
          <Row key={`${g.subject}-${g.end}`} cols={colsA} cells={[g.kelas, g.subject, `${timeID(g.start)} – ${timeID(g.end)}`, g.registered, g.present, g.absent]} />
        ))}
        <Row group cols={colsA} cells={["Total", "", "", d.totals.registered, d.totals.present, d.totals.absent]} />
      </View>

      <Text style={s.h}>B. Peserta Tidak Hadir</Text>
      {d.absentList.length ? (
        <View style={s.table}>
          <Row header cols={colsB} cells={["No.", "Nama", "Kelas", "Keterangan"]} />
          {d.absentList.map((a, i) => (
            <Row key={i} cols={colsB} cells={[i + 1, a.name, a.className, a.reason]} />
          ))}
        </View>
      ) : (
        <Text>{d.allMarked ? "Semua peserta hadir." : "—"}</Text>
      )}

      <Text style={s.h}>C. Prosedur Pelaksanaan Ujian</Text>
      <View style={s.table}>
        <Row header cols={colsC} cells={["No.", "Prosedur", "Hasil"]} />
        {d.checklist.map((c) => (
          <Row key={c.no} cols={colsC} cells={[c.no, c.text, c.answer]} />
        ))}
      </View>

      <Text style={s.h}>D. Catatan Invigilator</Text>
      <View style={s.notes}>
        <Text>{d.notes || "—"}</Text>
      </View>

      <Signatures d={d} />
      <Footer label={`Berita Acara Pelaksanaan Ujian ${d.periodLine.split(" SEMESTER")[0]} - ${footerTail(d)}`} tagline={d.tagline} />
    </Page>
  );
}

export function LembarKehadiranPage({ d }: { d: ReportPdfData }) {
  const cols: Col[] = [{ w: "7%", align: "center" }, { w: "15%", align: "center" }, { w: "36%" }, { w: "9%", align: "center" }, { w: "13%", align: "center" }, { w: "20%" }];
  return (
    <Page size="A4" style={s.page}>
      <Letterhead d={d} title="LEMBAR KEHADIRAN PESERTA UJIAN" />
      <View style={{ flexDirection: "row" }}>
        <View style={{ width: "55%" }}>
          <KV
            rows={[
              ["Hari / Tanggal", formatTanggalID(d.date)],
              ["Sesi", `${d.session} (${d.start && d.end ? timeRangeID(d.start, d.end) : ""})`],
            ]}
          />
        </View>
        <View style={{ width: "45%" }}>
          <KV
            rows={[
              ["Ruang", room(d)],
              ["Invigilator", d.supervisorName],
            ]}
          />
        </View>
      </View>
      <View style={[s.table, { marginTop: 8 }]}>
        <Row header cols={cols} cells={["No.", "NIS", "Nama", "Kelas", "Status", "Keterangan"]} />
        {d.groups.map((g) => (
          <View key={`${g.subject}-${g.end}`}>
            <View style={s.tr} wrap={false}>
              <Text style={[s.td, s.group, { width: "100%" }]}>{`Kelas ${g.kelas} · ${g.subject} · ${timeID(g.start)} – ${timeID(g.end)}`}</Text>
            </View>
            {g.students.map((st) => (
              <Row
                key={st.nis}
                cols={cols}
                cells={[st.no, st.nis, st.name, st.className, st.status ? statusID(st.status) : "—", st.keterangan]}
              />
            ))}
          </View>
        ))}
        <View style={s.tr} wrap={false}>
          <Text style={[s.td, s.group, s.c, { width: "100%" }]}>
            {`Terdaftar: ${d.totals.registered}   |   Hadir: ${d.totals.present}   |   Tidak Hadir: ${d.totals.absent}`}
          </Text>
        </View>
      </View>
      <Signatures d={d} />
      <Footer label={`Lembar Kehadiran Peserta Ujian ${d.periodLine.split(" SEMESTER")[0]} - ${footerTail(d)}`} tagline={d.tagline} />
    </Page>
  );
}

export function ReportsDocument({ items, type }: { items: ReportPdfData[]; type: "berita" | "hadir" | "both" }) {
  return (
    <Document title="EASE exam reports" author="EASE Exams" language="id">
      {items.flatMap((d) => [
        type !== "hadir" ? <BeritaAcaraPage key={`b${d.reportId}`} d={d} /> : null,
        type !== "berita" ? <LembarKehadiranPage key={`h${d.reportId}`} d={d} /> : null,
      ])}
    </Document>
  );
}
