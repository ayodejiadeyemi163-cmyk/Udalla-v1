import type { Metadata } from "next";
import Link from "next/link";

import { EnquiryForm } from "@/components/forms/EnquiryForm";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { Check } from "@/components/ui/Marks";
import { getCatalog } from "@/lib/catalog";
import { formatMoney } from "@/lib/money";
import { getStore } from "@/lib/store";
import { siteUrl } from "@/lib/env";

export const metadata: Metadata = {
  title: "Websites for new companies",
  description:
    "Starter sites from $250 and online stores from $800, built by Devs by Mystrey for companies registered with Udalla.",
  alternates: process.env.NODE_ENV === "production" ? { canonical: "/websites" } : undefined,
};

const FAQ = [
  {
    question: "How much does hosting cost?",
    answer: "Hosting and your domain are separate, and your quote lists them.",
  },
  {
    question: "How do I pay?",
    answer: "A deposit starts the work. The balance is due on delivery.",
  },
  {
    question: "What do I need to send?",
    answer:
      "Your logo, text and photos, or we write placeholders for you to replace.",
  },
];

export default async function WebsitesPage() {
  const catalog = await getCatalog();
  const store = getStore();
  const projects = await store.listWebsiteProjects(true);
  const tiers = catalog.websiteTiers;
  const starter = tiers.find((tier) => tier.slug === "starter-site");
  const onlineStore = tiers.find((tier) => tier.slug === "online-store");
  const custom = tiers.find((tier) => tier.slug === "custom-platform");

  const schema = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: "Website design and build",
    provider: { "@type": "Organization", name: "Devs by Mystrey" },
    areaServed: ["GB", "US"],
    url: `${siteUrl()}/websites`,
    description:
      "Starter websites, online stores and custom platforms for new companies.",
    offers: [
      starter
        ? {
            "@type": "Offer",
            name: starter.name,
            priceCurrency: "USD",
            price: starter.from,
          }
        : null,
      onlineStore
        ? {
            "@type": "Offer",
            name: onlineStore.name,
            priceCurrency: "USD",
            price: onlineStore.from,
          }
        : null,
    ].filter(Boolean),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
      />

      <section className="relative overflow-hidden">
        <div className="wrap py-14 md:py-20">
          <Breadcrumbs items={[{ href: "/", label: "Home" }, { label: "Websites" }]} />
          <h1 className="display mt-6 max-w-3xl text-[clamp(2.5rem,1.9rem+3.4vw,4.6rem)]">
            Websites for new companies.
          </h1>
          <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-navy-950/75">
            Starter sites from {starter ? formatMoney(starter.from, "USD") : "$250"}. Online
            stores from {onlineStore ? formatMoney(onlineStore.from, "USD") : "$800"}.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link href="#enquiry" className="btn btn-primary">
              Get a quote
            </Link>
          </div>
          <p className="mt-4 text-[12.5px] text-slate-muted">
            Built by Devs by Mystrey, our development partner.
          </p>
        </div>
      </section>

      <section id="packages" className="border-y border-cream-300 bg-cream-50">
        <div className="wrap py-14 md:py-20">
          <div className="grid gap-4 md:grid-cols-3">
            {[starter, onlineStore, custom].filter(Boolean).map((tier) => (
              <article key={tier!.slug} className="card flex flex-col p-6">
                <h2 className="font-display text-[24px] tracking-[-0.02em]">{tier!.name}</h2>
                <p className="mono mt-3 text-[20px]">
                  {tier!.quoteOnly
                    ? "By quote"
                    : `from ${formatMoney(tier!.from, tier!.currency)}`}
                </p>
                <ul className="mt-5 grid flex-1 gap-2">
                  {tier!.includes.map((item) => (
                    <li key={item} className="flex gap-2 text-[13px] text-navy-950/75">
                      <Check className="mt-0.5 h-3.5 w-3.5 flex-none text-navy-900" />
                      {item}
                    </li>
                  ))}
                </ul>
                <Link href="#enquiry" className="btn btn-outline mt-6">
                  Get a quote
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      {projects.length > 0 ? (
        <section className="bg-cream-100">
          <div className="wrap py-14 md:py-20">
            <h2 className="display text-[clamp(2rem,1.5rem+2vw,3rem)]">Our work</h2>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {projects.map((project) => (
                <a
                  key={project.id}
                  href={project.link || "#enquiry"}
                  className="card overflow-hidden"
                >
                  {project.screenshotUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={project.screenshotUrl}
                      alt={`${project.name} website`}
                      className="h-44 w-full object-cover"
                      loading="lazy"
                    />
                  ) : null}
                  <div className="p-5">
                    <p className="font-display text-[20px] tracking-[-0.02em]">{project.name}</p>
                    <p className="mt-1 text-[12.5px] text-slate-muted">{project.projectType}</p>
                  </div>
                </a>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <section className="bg-cream-50">
        <div className="wrap py-14 md:py-20">
          <h2 className="display text-[clamp(2rem,1.5rem+2vw,3rem)]">Questions</h2>
          <div className="mt-8 max-w-3xl">
            {FAQ.map((item) => (
              <details key={item.question} className="accordion">
                <summary>
                  <span>{item.question}</span>
                  <span className="plus" aria-hidden="true" />
                </summary>
                <div className="answer">{item.answer}</div>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section id="enquiry" className="border-t border-cream-300 bg-cream-100">
        <div className="wrap py-14 md:py-20">
          <h2 className="display text-[clamp(2rem,1.5rem+2vw,3rem)]">Get a quote</h2>
          <div className="mt-8 max-w-3xl">
            <EnquiryForm />
          </div>
        </div>
      </section>
    </>
  );
}
