type Cell = string | number | boolean | Date | null | undefined;

function cell(value: Cell): string {
  if (value == null) return "";
  let text = value instanceof Date ? value.toISOString() : String(value);
  // A leading = + - @ would run as a formula when the file is opened in a spreadsheet.
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function csvResponse(filename: string, header: string[], rows: Cell[][]): Response {
  const body = "\ufeff" + [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(body, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${filename}-${stamp}.csv"`, "Cache-Control": "no-store" },
  });
}
