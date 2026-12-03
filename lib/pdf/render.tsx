import { renderToBuffer } from "@react-pdf/renderer";
import type { ReportPdfData } from "./data";
import { ReportsDocument } from "./documents";

export type PdfType = "berita" | "hadir" | "both";

/** One PDF containing the chosen document(s) for every report, in order. */
export async function renderReportPdf(items: ReportPdfData[], type: PdfType): Promise<Buffer> {
  return renderToBuffer(<ReportsDocument items={items} type={type} />);
}
