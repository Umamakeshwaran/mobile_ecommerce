import { z } from "zod";
import { getDb } from "@/db";
import { inquiries } from "@/db/schema";
import { clientIp, publicRoute, rateLimit } from "@/lib/api";
import { emailField, nameField, phoneField, publishedProductName, reference } from "@/lib/orders";

const schema = z.object({
  name: nameField, phone: phoneField, email: emailField,
  message: z.string().trim().min(5, "Tell us what you would like to know").max(1000),
  productId: z.number().int().positive().nullable(),
  /** Hidden from people; only bots fill it in. */
  website: z.string().max(200).default(""),
});

export const POST = publicRoute(async (req) => {
  const { website, ...input } = schema.parse(await req.json());
  const ref = reference("INQ");
  if (website) return { reference: ref };
  await rateLimit(`inquiry:${clientIp(req)}`, Number(process.env.ORDER_RATE_LIMIT || 20), 600);
  const productName = input.productId ? await publishedProductName(input.productId) : null;
  await (await getDb()).insert(inquiries).values({ ...input, productId: productName ? input.productId : null, productName: productName ?? "", reference: ref });
  return { reference: ref };
});
