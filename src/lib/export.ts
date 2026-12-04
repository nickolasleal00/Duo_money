import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { format } from "date-fns";
import { formatCurrency, personLabel } from "./format";

const escapeCsv = (value: unknown): string => {
  if (value === null || value === undefined) return "";
  let str = String(value);
  if (typeof value !== "number" && /^[=+\-@\t\r]/.test(str)) str = `'${str}`;
  if (/[",\n;]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
};

export const exportToCSV = (data: any[], filename: string) => {
  const rows = data ?? [];
  const headers = rows.length > 0 ? Object.keys(rows[0]) : [];
  const lines = [
    headers.join(","),
    ...rows.map((row) => headers.map((h) => escapeCsv((row as any)[h])).join(",")),
  ];
  // BOM for Excel UTF-8 compatibility
  const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

export const exportToPDF = (
  data: any[], 
  options: { 
    userName: string; 
    monthYear: string; 
    summary: { income: number; expense: number; balance: number };
    filename: string;
  }
) => {
  const doc = new jsPDF();

  // Header
  doc.setFontSize(20);
  doc.setTextColor(40, 40, 40);
  doc.text("Da Grana - Relatório Mensal", 14, 22);
  
  doc.setFontSize(12);
  doc.text(`Usuário/Conta: ${options.userName}`, 14, 32);
  doc.text(`Período: ${options.monthYear}`, 14, 38);

  // Summary
  doc.setFontSize(14);
  doc.text("Resumo Financeiro", 14, 50);
  
  autoTable(doc, {
    startY: 55,
    head: [["Descrição", "Valor"]],
    body: [
      ["Total de Receitas", formatCurrency(options.summary.income)],
      ["Total de Despesas", formatCurrency(options.summary.expense)],
      ["Saldo do Mês", formatCurrency(options.summary.balance)],
    ],
    theme: "striped",
    headStyles: { fillColor: [79, 70, 229] },
  });

  // Transactions
  doc.setFontSize(14);
  doc.text("Lista de Transações", 14, (doc as any).lastAutoTable.finalY + 15);

  const tableData = data.map(tx => [
    format(new Date(tx.date + "T00:00:00"), "dd/MM/yyyy"),
    tx.description || "Sem descrição",
    tx.categories?.name || "Geral",
    formatCurrency(tx.amount),
    tx.type === "income" ? "Receita" : "Despesa",
    personLabel[tx.owner_type] || tx.owner_type
  ]);

  autoTable(doc, {
    startY: (doc as any).lastAutoTable.finalY + 20,
    head: [["Data", "Nome", "Categoria", "Valor", "Tipo", "Pessoa"]],
    body: tableData,
    theme: "grid",
    headStyles: { fillColor: [79, 70, 229] },
    columnStyles: {
      3: { halign: "right" }
    }
  });

  doc.save(`${options.filename}.pdf`);
};
