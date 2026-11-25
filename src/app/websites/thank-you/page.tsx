import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Enquiry received",
  robots: { index: false, follow: false },
};

export default function WebsiteThankYouPage() {
  return (
    <div className="wrap py-20 md:py-28">
      <div className="card mx-auto max-w-xl p-8 text-center">
        <h1 className="display text-[clamp(2rem,1.6rem+1.6vw,2.8rem)]">Enquiry received.</h1>
        <p className="mt-4 text-[15px] leading-relaxed text-navy-950/75">
          Devs by Mystrey will reply within 24 hours.
        </p>
        <Link href="/" className="btn btn-primary mt-7">
          Back to the home page
        </Link>
      </div>
    </div>
  );
}
