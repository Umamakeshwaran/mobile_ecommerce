import { adminRoute, ApiError } from "@/lib/api";
import { isPurpose, storeUpload } from "@/lib/storage";

export const maxDuration = 60;

export const POST = adminRoute("catalogue.manage", async (req) => {
  const form = await req.formData();
  const [file, purpose] = [form.get("file"), form.get("purpose")];
  if (!(file instanceof File) || !file.size || !isPurpose(purpose)) throw new ApiError(400, "Choose a file to upload.");
  return { url: await storeUpload(file, purpose) };
});
