
/**
 * Calculates the invoice date for a transaction based on the credit card's closing day.
 * 
 * @param purchaseDate The date the purchase was made
 * @param closingDay The day of the month the card invoice closes
 * @returns A Date object set to the month and year of the corresponding invoice
 */
export const calculateInvoiceCompetence = (purchaseDate: string, closingDay: number): Date => {
  const date = new Date(purchaseDate + "T00:00:00");
  
  // If the purchase was made on or after the closing day, it falls into the next invoice
  if (date.getDate() >= closingDay) {
    date.setMonth(date.getMonth() + 1);
  }
  
  return date;
};

/**
 * Generates an array of dates for installments.
 * 
 * @param startDate The date of the first installment (already adjusted for closing day if needed)
 * @param totalInstallments Total number of installments
 * @param currentInstallmentNumber The installment number we are currently processing (1-indexed)
 * @returns Array of strings in YYYY-MM-DD format
 */
export const generateInstallmentDates = (
  purchaseDate: string, 
  closingDay: number, 
  totalInstallments: number,
  currentInstallmentNumber: number = 1
): string[] => {
  const firstInvoiceDate = calculateInvoiceCompetence(purchaseDate, closingDay);
  
  const dates: string[] = [];
  
  // We want to generate the remaining installments
  // If we are at installment 1 of 3, we need to generate dates for 1, 2, 3
  // However, if we are importing an invoice and we see "3/10", maybe we only want to import that one?
  // But the prompt says "Aprimore a criação automática das parcelas futuras".
  // This usually means if I create a NEW purchase, it should create all.
  
  for (let i = 0; i < (totalInstallments - currentInstallmentNumber + 1); i++) {
    const d = new Date(firstInvoiceDate);
    d.setMonth(d.getMonth() + i);
    dates.push(d.toISOString().slice(0, 10));
  }
  
  return dates;
};
