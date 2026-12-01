import type { Metadata } from "next";
import { og } from "@/lib/site";
import { Contact } from "@/components/contact/Contact";

// Contact: in the official pages' hand (the homepage's header and footer; components/contact): a short about, the form and NEAR's social links. The form
// checks itself, sends to /api/contact (saved in the database: ContactMessage) and shows its success in place.
export const metadata: Metadata = {
  title: "Contact",
  description: "Write to NEAR about questions, press or partnerships, or follow NEAR on X, Discord, Telegram, GitHub, YouTube and LinkedIn.",
  alternates: { canonical: "/contact" },
  openGraph: og({ url: "/contact" }),
};

export default function ContactPage() {
  return <Contact />;
}
