"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import { brand } from "@/config/brand";
import { getStore } from "@/lib/store";
import { sendEmail } from "@/lib/mail";
import { clientKey } from "@/lib/rate-limit";
import { limitFor } from "@/lib/rate-limits";
import { checkRateLimitShared } from "@/lib/rate-limit-db";
import { recordAudit } from "@/lib/audit";
import { fieldErrors, leadSchema } from "@/lib/validation";
import type { FormState } from "@/lib/form-state";

export async function submitEnquiry(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const requestHeaders = await headers();
  const limit = await checkRateLimitShared(
    clientKey(requestHeaders, "enquiry"),
    limitFor("enquiry"),
  );
  if (!limit.ok) {
    return {
      ok: false,
      errors: {},
      message: "Too many enquiries from this connection. Try again in a minute.",
    };
  }

  const parsed = leadSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    whatsapp: formData.get("whatsapp"),
    business: formData.get("business"),
    projectType: formData.get("projectType"),
    budget: formData.get("budget"),
    timeline: formData.get("timeline"),
    consent: formData.get("consent") === "on" ? true : undefined,
  });

  if (!parsed.success) {
    return { ok: false, errors: fieldErrors(parsed.error), message: "Check the fields below." };
  }

  const store = getStore();
  const lead = await store.createLead({
    id: crypto.randomUUID(),
    ...parsed.data,
    createdAt: new Date().toISOString(),
  });

  await recordAudit({
    actorId: "public",
    action: "lead.created",
    target: lead.id,
    meta: { projectType: lead.projectType },
  });

  await sendEmail({
    to: brand.contactEmail,
    subject: `New enquiry: ${lead.projectType} for ${lead.business}`,
    template: "enquiry",
    body: [
      `Name: ${lead.name}`,
      `Email: ${lead.email}`,
      `WhatsApp: ${lead.whatsapp}`,
      `Business: ${lead.business}`,
      `Project: ${lead.projectType}`,
      `Budget: ${lead.budget}`,
      `Timeline: ${lead.timeline}`,
      `Consent: yes`,
    ].join("\n"),
  });

  await sendEmail({
    to: lead.email,
    subject: "We have your enquiry",
    template: "enquiry-receipt",
    body: [
      `Hello ${lead.name},`,
      "",
      "Your enquiry reached the Udalla team. We reply within 24 hours, Monday to Saturday.",
      "",
      "Udalla Global Concepts",
    ].join("\n"),
  });

  return { ok: true, errors: {}, message: "Enquiry received. We reply within 24 hours." };
}

const websiteLeadSchema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email."),
  whatsapp: z.string().trim().min(6, "Enter a WhatsApp number.").max(40),
  business: z.string().trim().min(2, "Enter the business name.").max(160),
  siteType: z.string().trim().min(1).max(80),
  budget: z.string().trim().min(1).max(80),
  timeline: z.string().trim().min(1).max(80),
  consent: z.literal(true, { message: "Tick the consent box." }),
});

export async function submitWebsiteLead(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const requestHeaders = await headers();
  const limit = await checkRateLimitShared(
    clientKey(requestHeaders, "website-lead"),
    limitFor("website-lead"),
  );
  if (!limit.ok) {
    return {
      ok: false,
      errors: {},
      message: "Too many enquiries from this connection. Try again in a minute.",
    };
  }

  // Honeypot: a real person leaves this empty.
  if (String(formData.get("companyWebsite") ?? "").trim() !== "") {
    return { ok: true, errors: {}, message: "Received." };
  }

  const parsed = websiteLeadSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    whatsapp: formData.get("whatsapp"),
    business: formData.get("business"),
    siteType: formData.get("siteType"),
    budget: formData.get("budget"),
    timeline: formData.get("timeline"),
    consent: formData.get("consent") === "on" ? true : undefined,
  });

  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!errors[key]) errors[key] = issue.message;
    }
    return { ok: false, errors, message: "Check the fields below." };
  }

  const data = parsed.data;
  const store = getStore();
  const lead = await store.createWebsiteLead({
    id: crypto.randomUUID(),
    name: data.name,
    email: data.email,
    whatsapp: data.whatsapp,
    business: data.business,
    projectType: data.siteType,
    budget: data.budget,
    timeline: data.timeline,
    consent: true,
    marketingConsent: false,
    source: String(formData.get("source") ?? "website"),
    utmSource: String(formData.get("utm_source") ?? ""),
    utmMedium: String(formData.get("utm_medium") ?? ""),
    utmCampaign: String(formData.get("utm_campaign") ?? ""),
    country: String(formData.get("country") ?? ""),
    status: "new",
    notes: "",
    orderId: null,
    createdAt: new Date().toISOString(),
  });

  await recordAudit({
    actorId: "public",
    action: "website_lead.created",
    target: lead.id,
    meta: { siteType: lead.projectType, source: lead.source ?? "website" },
  });

  const inbox = process.env.WEBSITE_LEADS_EMAIL || "devsbymystrey@gmail.com";

  await sendEmail({
    to: inbox,
    subject: `Website enquiry: ${lead.projectType} for ${lead.business}`,
    template: "website-enquiry",
    body: [
      `Name: ${lead.name}`,
      `Email: ${lead.email}`,
      `WhatsApp: ${lead.whatsapp}`,
      `Business: ${lead.business}`,
      `Site type: ${lead.projectType}`,
      `Budget: ${lead.budget}`,
      `Timeline: ${lead.timeline}`,
      `Source: ${lead.source ?? "website"}`,
      `UTM: ${lead.utmSource ?? ""} / ${lead.utmMedium ?? ""} / ${lead.utmCampaign ?? ""}`,
      `Country: ${lead.country ?? ""}`,
    ].join("\n"),
  });

  await sendEmail({
    to: lead.email,
    subject: "We have your website enquiry",
    template: "website-enquiry-receipt",
    body: [
      `Hello ${lead.name},`,
      "",
      "Your website enquiry reached Devs by Mystrey. We reply within 24 hours.",
      "",
      "Udalla Global Concepts",
    ].join("\n"),
  });

  redirect("/websites/thank-you");
}
