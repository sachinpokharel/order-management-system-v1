import { normalizePhone } from '../../shared/utils/phone';

export { normalizePhone };

export function assertValidNepalMobile(phone: string, label = 'Phone'): string {
  const normalized = normalizePhone(phone);
  if (!normalized || normalized.length < 10) {
    throw createError({
      statusCode: 400,
      message: `${label} must be a valid 10-digit Nepal mobile number`,
    });
  }
  return normalized;
}
