// Neutraliza fórmula de planilha (CSV injection) e garante que o arquivo abra
// em colunas no Excel pt-BR (separador `;`, BOM UTF-8).

export type LeadCsvRow = {
  created_at: string;
  name: string;
  email: string;
  phone: string | null;
  quantity: number | null;
  kind: "quote" | "sample";
  product: { name: string } | null;
  statusLabel: string;
  department: string | null;
  shipping_address: string | null;
  shipping_city: string | null;
  message: string;
};

export const LEADS_CSV_HEADER = [
  "Data",
  "Nome",
  "Email",
  "Telefone",
  "Qtd",
  "Tipo",
  "Produto",
  "Status",
  "Departamento",
  "Endereço",
  "Cidade",
  "Mensagem",
] as const;

const INJETAVEL = /^[=+\-@\t\r]/;

function escapeCsv(value: unknown): string {
  let s = value == null ? "" : String(value);
  if (INJETAVEL.test(s)) s = `'${s}`;
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function buildLeadsCsv(rows: LeadCsvRow[]): string {
  const lines = rows.map((l) =>
    [
      new Date(l.created_at).toISOString(),
      l.name,
      l.email,
      l.phone ?? "",
      l.quantity ?? "",
      l.kind === "sample" ? "Amostra" : "Orçamento",
      l.product?.name ?? "",
      l.statusLabel,
      l.department ?? "",
      l.shipping_address ?? "",
      l.shipping_city ?? "",
      l.message.replace(/\s+/g, " ").trim(),
    ]
      .map(escapeCsv)
      .join(";"),
  );
  return "\ufeff" + [LEADS_CSV_HEADER.join(";"), ...lines].join("\r\n");
}
