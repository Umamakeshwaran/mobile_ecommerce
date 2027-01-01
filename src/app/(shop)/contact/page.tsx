import { Clock, Mail, MapPin, Phone } from "lucide-react";
import type { Metadata } from "next";
import { WhatsAppIcon } from "@/components/icons";
import { InquiryForm } from "@/components/shop/inquiry-form";
import { telHref, whatsappHref } from "@/lib/brand";
import { getBrand } from "@/lib/settings";

export const metadata: Metadata = { title: "Contact", description: "Ask about a phone, a bulk order or an existing purchase." };
export default async function Contact() {
  const brand = await getBrand();
  return (
    <div className="wrap grid gap-10 lg:grid-cols-2 lg:gap-16">
      <div>
        <h1 className="text-5xl sm:text-6xl">Ask us anything about a phone</h1>
        <div className="mt-8 flex flex-wrap gap-2">
          <a href={whatsappHref(brand.whatsapp, `Hi ${brand.companyName}, I have a question.`)} target="_blank" rel="noreferrer" className="btn btn-primary"><WhatsAppIcon />WhatsApp</a>
          <a href={telHref(brand.phone)} className="btn btn-quiet"><Phone aria-hidden />{brand.phone}</a>
          <a href={`mailto:${brand.email}`} className="btn btn-quiet"><Mail aria-hidden />{brand.email}</a>
        </div>
        <ul className="mt-8 grid gap-4 text-lg">
          {brand.address && <li className="flex gap-3"><MapPin className="mt-1 size-5 shrink-0" aria-hidden />{brand.address}</li>}
          {brand.hours && <li className="flex gap-3"><Clock className="mt-1 size-5 shrink-0" aria-hidden />{brand.hours}</li>}
        </ul>
      </div>
      <section aria-labelledby="write" className="card p-6 sm:p-8"><h2 id="write" className="mb-5 text-2xl">Send an inquiry</h2><InquiryForm /></section>
    </div>
  );
}
