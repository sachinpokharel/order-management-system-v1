/** Strip country codes and formatting for NCM-compatible storage (e.g. 9841234567). */
export function normalizePhone(phone: string): string {
  let digits = phone.replace(/\D/g, '');
  if (digits.startsWith('977')) digits = digits.slice(3);
  if (digits.startsWith('91') && digits.length > 10) digits = digits.slice(2);
  digits = digits.replace(/^0+/, '');
  return digits;
}
