import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin/login-form";
import { BrandMark } from "@/components/brand-mark";
import { getUser } from "@/lib/auth";
import { getBrand } from "@/lib/settings";

export const metadata: Metadata = { title: "Sign in" };
export default async function Login() {
  if (await getUser()) redirect("/admin");
  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <div className="card w-full max-w-md p-7 shadow-card sm:p-9"><BrandMark brand={await getBrand()} /><h1 className="mt-8 mb-6 text-4xl">Staff sign-in</h1><LoginForm /><p className="mt-6 text-sm"><Link href="/" className="link">Back to the shop</Link></p></div>
    </main>
  );
}
