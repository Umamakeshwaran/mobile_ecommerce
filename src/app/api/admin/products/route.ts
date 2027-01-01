import { adminRoute } from "@/lib/api";
import { productSchema } from "@/lib/product-input";
import { saveProduct } from "@/lib/save-product";

export const POST = adminRoute("catalogue.manage", async (req) => saveProduct(null, productSchema.parse(await req.json())));
