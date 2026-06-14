import { eq } from 'drizzle-orm';
import { generateId } from '../../utils/id';
import { calculateLineTotal, generateOrderNumber } from '../../utils/orders';
import { orderSources } from '../../database/schema';
import { normalizePhone } from '../../utils/phone';

export default defineEventHandler(async (event) => {
  const db = useDB();
  const session = await getUserSession(event);
  const body = await readBody(event);

  if (!body.csv?.trim()) {
    throw createError({ statusCode: 400, message: 'CSV content is required' });
  }

  const lines = body.csv.trim().split('\n').slice(1);
  const results = { created: 0, errors: [] as string[] };

  for (let i = 0; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c: string) => c.trim());
    if (cols.length < 6) {
      results.errors.push(`Row ${i + 2}: insufficient columns`);
      continue;
    }

    const [name, rawPhone, address, city, productName, quantity, unitPrice, codAmount, source] = cols;
    const phone = normalizePhone(rawPhone);

    if (!phone || phone.length < 10) {
      results.errors.push(`Row ${i + 2}: invalid phone number`);
      continue;
    }

    try {
      let customer = await db
        .select()
        .from(tables.customers)
        .where(eq(tables.customers.phone, phone))
        .get();

      if (!customer) {
        const custId = generateId('cust');
        customer = {
          id: custId,
          name,
          phone,
          alternatePhone: null,
          address,
          city,
          district: null,
          isRepeat: false,
          codRiskScore: 0,
          failedDeliveryCount: 0,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        await db.insert(tables.customers).values(customer);
      }

      if (!customer) {
        results.errors.push(`Row ${i + 2}: failed to resolve customer`);
        continue;
      }

      const orderNumber = await generateOrderNumber();
      const orderId = generateId('ord');
      const qty = Math.max(1, parseInt(quantity, 10) || 1);
      const price = parseFloat(unitPrice) || 0;
      const lineTotal = calculateLineTotal(qty, price);
      const total = lineTotal;
      const cod = codAmount ? parseFloat(codAmount) : total;
      const orderSource = orderSources.includes(source as any) ? source : 'phone';

      await db.insert(tables.orders).values({
        id: orderId,
        orderNumber,
        customerId: customer.id,
        source: orderSource,
        status: 'pending',
        totalAmount: total,
        codAmount: cod,
        codStatus: 'pending',
        createdBy: session.user?.id || null,
      });

      await db.insert(tables.orderItems).values({
        id: generateId('item'),
        orderId,
        productName: productName || 'Item',
        quantity: qty,
        unitPrice: price,
        lineTotal,
      });

      results.created++;
    } catch (err: any) {
      results.errors.push(`Row ${i + 2}: ${err.message}`);
    }
  }

  return results;
});
