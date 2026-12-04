export const getInvoiceMonth = (dateStr: string, closingDay: number) => {
  const d = new Date(dateStr + "T00:00:00");
  const month = d.getMonth();
  const year = d.getFullYear();
  
  // If the transaction date is on or after the closing day, it belongs to the next invoice
  if (d.getDate() >= closingDay) {
    const next = new Date(year, month + 1, 1);
    return { month: next.getMonth(), year: next.getFullYear() };
  }
  
  return { month, year };
};

export const getInvoiceKey = (month: number, year: number) => `${year}-${month}`;
