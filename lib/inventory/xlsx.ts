// A small .xlsx reader for the browser, so the project needs no spreadsheet library.
// It reads the FIRST worksheet into rows of text, turning date cells into "YYYY-MM-DD".
//
// An .xlsx file is a ZIP of XML files. We read the ZIP's table of contents, unzip the few
// files we need with the browser's built-in DecompressionStream, and read the XML with
// DOMParser. Old binary .xls files are not supported (save them as .xlsx or CSV).

import { columnIndex, excelSerialToDate, isDateFormat } from "./import";

export class XlsxError extends Error {}

type ZipEntry = { name: string; method: number; compressedSize: number; localOffset: number };

function readZipDirectory(buf: ArrayBuffer): Map<string, ZipEntry> {
  const view = new DataView(buf);
  // The "end of central directory" record is in the last 64 KB; search backwards for it.
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65_557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new XlsxError("This doesn't look like an .xlsx file. If it's an old .xls, save it as .xlsx or CSV first.");

  const count = view.getUint16(eocd + 10, true);
  let p = view.getUint32(eocd + 16, true);
  const entries = new Map<string, ZipEntry>();
  const decoder = new TextDecoder();
  for (let n = 0; n < count; n++) {
    if (view.getUint32(p, true) !== 0x02014b50) throw new XlsxError("The file is damaged (bad ZIP directory).");
    const method = view.getUint16(p + 10, true);
    const compressedSize = view.getUint32(p + 20, true);
    const nameLen = view.getUint16(p + 28, true);
    const extraLen = view.getUint16(p + 30, true);
    const commentLen = view.getUint16(p + 32, true);
    const localOffset = view.getUint32(p + 42, true);
    const name = decoder.decode(new Uint8Array(buf, p + 46, nameLen));
    entries.set(name, { name, method, compressedSize, localOffset });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

async function readZipFile(buf: ArrayBuffer, entry: ZipEntry): Promise<string> {
  const view = new DataView(buf);
  const p = entry.localOffset;
  if (view.getUint32(p, true) !== 0x04034b50) throw new XlsxError("The file is damaged (bad ZIP entry).");
  const start = p + 30 + view.getUint16(p + 26, true) + view.getUint16(p + 28, true);
  const data = new Uint8Array(buf, start, entry.compressedSize);
  if (entry.method === 0) return new TextDecoder().decode(data);
  if (entry.method !== 8) throw new XlsxError("This .xlsx uses a compression method that isn't supported. Save it again, or as CSV.");
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Response(stream).text();
}

const xml = (text: string) => new DOMParser().parseFromString(text, "application/xml");
const all = (node: Document | Element, tag: string) => Array.from(node.getElementsByTagNameNS("*", tag));

/** Text of a shared string or inline string: all its <t> parts joined (rich text has several). */
const textOf = (el: Element) => all(el, "t").map((t) => t.textContent ?? "").join("");

export async function readXlsx(file: Blob): Promise<string[][]> {
  const buf = await file.arrayBuffer();
  const entries = readZipDirectory(buf);
  const get = async (name: string) => {
    const e = entries.get(name);
    return e ? readZipFile(buf, e) : null;
  };

  // Which file is the first sheet?
  const workbookXml = await get("xl/workbook.xml");
  if (!workbookXml) throw new XlsxError("No workbook found in this file.");
  const workbook = xml(workbookXml);
  const date1904 = all(workbook, "workbookPr")[0]?.getAttribute("date1904") === "1";
  const firstSheet = all(workbook, "sheet")[0];
  const relId = firstSheet?.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id") ?? firstSheet?.getAttribute("r:id");
  let sheetPath = "xl/worksheets/sheet1.xml";
  const relsXml = await get("xl/_rels/workbook.xml.rels");
  if (relsXml && relId) {
    const rel = all(xml(relsXml), "Relationship").find((r) => r.getAttribute("Id") === relId);
    const target = rel?.getAttribute("Target");
    if (target) sheetPath = target.startsWith("/") ? target.slice(1) : `xl/${target.replace(/^\.\//, "")}`;
  }

  // Shared strings (most text cells point into this list).
  const sharedXml = await get("xl/sharedStrings.xml");
  const shared = sharedXml ? all(xml(sharedXml), "si").map(textOf) : [];

  // Which cell styles are dates.
  const stylesXml = await get("xl/styles.xml");
  const dateStyles = new Set<number>();
  if (stylesXml) {
    const styles = xml(stylesXml);
    const custom = new Map(all(styles, "numFmt").map((f) => [Number(f.getAttribute("numFmtId")), f.getAttribute("formatCode") ?? ""]));
    const cellXfs = all(styles, "cellXfs")[0];
    if (cellXfs) {
      Array.from(cellXfs.children).forEach((xf, i) => {
        const id = Number(xf.getAttribute("numFmtId") ?? 0);
        if (isDateFormat(id, custom.get(id))) dateStyles.add(i);
      });
    }
  }

  const sheetXml = await get(sheetPath);
  if (!sheetXml) throw new XlsxError("The first sheet is empty or missing.");
  const rows: string[][] = [];
  for (const rowEl of all(xml(sheetXml), "row")) {
    const row: string[] = [];
    for (const c of all(rowEl, "c")) {
      const col = columnIndex(c.getAttribute("r") ?? "A");
      const type = c.getAttribute("t");
      const v = all(c, "v")[0]?.textContent ?? "";
      let value: string;
      if (type === "s") value = shared[Number(v)] ?? "";
      else if (type === "inlineStr") value = textOf(c);
      else if (type === "b") value = v === "1" ? "TRUE" : "FALSE";
      else if ((type === null || type === "n") && v !== "" && dateStyles.has(Number(c.getAttribute("s") ?? -1))) {
        value = excelSerialToDate(Number(v), date1904);
      } else value = v;
      row[col] = value.trim();
    }
    rows.push(Array.from(row, (x) => x ?? ""));
  }
  return rows.filter((r) => r.some((c) => c !== ""));
}
