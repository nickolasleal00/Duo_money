import { jsPDF } from "jspdf";
import "jspdf-autotable";
import ExcelJS from "exceljs";
import html2canvas from "html2canvas";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

// Extended jsPDF type to include autoTable
interface jsPDFWithAutoTable extends jsPDF {
  autoTable: (options: any) => jsPDF;
}

export const formatCurrency = (value: number) => {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
};

export const personLabel: Record<string, string> = {
  pessoa_a: "Pessoa A",
  pessoa_b: "Pessoa B",
  casal: "Casal",
  business: "Empresa",
};

const downloadBlob = (blob: Blob, fileName: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

const addJsonSheet = (wb: ExcelJS.Workbook, name: string, rows: any[]) => {
  const ws = wb.addWorksheet(name);
  if (!rows || rows.length === 0) return;
  const columns = Object.keys(rows[0]);
  ws.columns = columns.map((key) => ({ header: key, key, width: Math.max(12, key.length + 2) }));
  rows.forEach((r) => ws.addRow(r));
  ws.getRow(1).font = { bold: true };
};

export const exportToExcel = async (
  data: any[],
  fileName: string,
  sheets: { name: string; data: any[] }[] = []
) => {
  const wb = new ExcelJS.Workbook();

  if (sheets.length > 0) {
    sheets.forEach((sheet) => addJsonSheet(wb, sheet.name, sheet.data));
  } else {
    addJsonSheet(wb, "Dados", data);
  }

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  downloadBlob(blob, `${fileName}.xlsx`);
};

export const exportToPDF = async (elementId: string, fileName: string, title: string, subtitle?: string) => {
  const element = document.getElementById(elementId);
  if (!element) return;

  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    logging: false,
    backgroundColor: "#ffffff",
  });

  const imgData = canvas.toDataURL("image/png");
  const pdf = new jsPDF("p", "mm", "a4") as jsPDFWithAutoTable;
  
  const imgProps = pdf.getImageProperties(imgData);
  const pdfWidth = pdf.internal.pageSize.getWidth();
  const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;

  // Header
  pdf.setFontSize(18);
  pdf.setTextColor(40, 40, 40);
  pdf.text(title, 15, 20);
  
  if (subtitle) {
    pdf.setFontSize(12);
    pdf.setTextColor(100, 100, 100);
    pdf.text(subtitle, 15, 28);
  }

  pdf.addImage(imgData, "PNG", 0, 35, pdfWidth, pdfHeight);
  pdf.save(`${fileName}.pdf`);
};

export const generateFinancialReportPDF = (
  userName: string,
  period: string,
  summary: { income: number; expenses: number; balance: number },
  transactions: any[],
  fileName: string
) => {
  const doc = new jsPDF() as jsPDFWithAutoTable;
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header
  doc.setFontSize(22);
  doc.setTextColor(33, 150, 243); // Primary color
  doc.text("Da Grana - Relatório Financeiro", 15, 20);
  
  doc.setFontSize(12);
  doc.setTextColor(100, 100, 100);
  doc.text(`Usuário: ${userName}`, 15, 30);
  doc.text(`Período: ${period}`, 15, 37);
  doc.text(`Gerado em: ${format(new Date(), "dd/MM/yyyy HH:mm", { locale: ptBR })}`, 15, 44);

  // Summary Cards
  doc.setDrawColor(200, 200, 200);
  doc.setFillColor(245, 245, 245);
  doc.roundedRect(15, 55, (pageWidth - 40) / 3, 30, 3, 3, "FD");
  doc.roundedRect(15 + (pageWidth - 40) / 3 + 5, 55, (pageWidth - 40) / 3, 30, 3, 3, "FD");
  doc.roundedRect(15 + 2 * ((pageWidth - 40) / 3 + 5), 55, (pageWidth - 40) / 3, 30, 3, 3, "FD");

  doc.setFontSize(10);
  doc.setTextColor(100, 100, 100);
  doc.text("Total Receitas", 20, 62);
  doc.text("Total Despesas", 20 + (pageWidth - 40) / 3 + 5, 62);
  doc.text("Saldo", 20 + 2 * ((pageWidth - 40) / 3 + 5), 62);

  doc.setFontSize(14);
  doc.setTextColor(46, 125, 50); // Green
  doc.text(formatCurrency(summary.income), 20, 75);
  
  doc.setTextColor(211, 47, 47); // Red
  doc.text(formatCurrency(summary.expenses), 20 + (pageWidth - 40) / 3 + 5, 75);
  
  doc.setTextColor(summary.balance >= 0 ? 46 : 211, summary.balance >= 0 ? 125 : 47, summary.balance >= 0 ? 50 : 47);
  doc.text(formatCurrency(summary.balance), 20 + 2 * ((pageWidth - 40) / 3 + 5), 75);

  // Transactions Table
  doc.setFontSize(16);
  doc.setTextColor(40, 40, 40);
  doc.text("Detalhamento de Transações", 15, 100);

  const tableData = transactions.map(t => [
    format(new Date(t.date + "T00:00:00"), "dd/MM/yyyy"),
    t.description || t.category?.name || "Sem descrição",
    t.category?.name || "Sem categoria",
    t.type === "income" ? "Receita" : "Despesa",
    formatCurrency(t.amount),
    personLabel[t.owner_type] || t.owner_type
  ]);

  doc.autoTable({
    startY: 105,
    head: [["Data", "Descrição", "Categoria", "Tipo", "Valor", "Pessoa"]],
    body: tableData,
    theme: "striped",
    headStyles: { fillColor: [33, 150, 243] },
    columnStyles: {
      4: { halign: "right" }
    }
  });

  doc.save(`${fileName}.pdf`);
};