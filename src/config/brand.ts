/**
 * Brand configuration. Every page, email and metadata reads from here.
 * Nothing in the app should type the brand name, legal name, domain or
 * contact details a second time.
 *
 * Fields marked with OWNER_TO_FILL must be supplied by the owner. Do not
 * replace them with invented values. scripts/check-placeholders.mjs lists them.
 */

const supportEmail = process.env.SUPPORT_EMAIL || "OWNER_TO_FILL";
const supportPhone = process.env.CONTACT_PHONE || "OWNER_TO_FILL";
const phoneHref = /^[+0-9][+0-9 ()-]+$/.test(supportPhone)
  ? `tel:${supportPhone.replace(/[^+0-9]/g, "")}`
  : "tel:";
const whatsappNumber = process.env.WHATSAPP_NUMBER || "";

export const brand = {
  name: "Udalla",
  legalName: "Udalla Global Concepts",
  operatorLine: "Udalla is operated by Udalla Global Concepts.",
  domain: "udalla.org",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL || "https://udalla.org",
  tagline: "Business registration and compliance, handled.",
  supportEmail,
  /** Kept for existing screens. Always the same address as supportEmail. */
  contactEmail: supportEmail,
  contactPhone: supportPhone,
  contactPhoneHref: phoneHref,
  whatsappNumber,
  whatsappHref: whatsappNumber ? `https://wa.me/${whatsappNumber}` : "",
  hours: "We reply within 24 hours, Monday to Saturday.",
  filingNote:
    "Your filing is prepared and submitted by Udalla's filing team. Licensed partner lawyers handle regulatory compliance.",
  notLawFirm:
    "Udalla is not a law firm and does not give legal advice.",
  lawyerNote:
    "Lawyers are independent, licensed practitioners engaged through Udalla.",
  priceNote:
    "Government fees are set by the registries and can change. Your total is shown before you pay.",
  proofPoints: ["US filings", "Prices shown up front", "We reply within 24 hours"],
  dataContact: supportEmail,
  company: {
    addressLine: "OWNER_TO_FILL",
    registeredState: "OWNER_TO_FILL",
    registrationNumber: "OWNER_TO_FILL",
  },
} as const;

export const socialImage = {
  alt: "Udalla, business registration and compliance",
} as const;
