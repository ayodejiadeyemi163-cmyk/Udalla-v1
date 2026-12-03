import { brand } from "@/config/brand";
import { complianceServices } from "@/config/pricing";
import { guides as seedGuides } from "@/content/guides";
import { sessionVersionOnWrite } from "@/lib/session-token";
import type {
  AuditEntry,
  Draft,
  DocumentRecord,
  EmailLog,
  Faq,
  Guide,
  Lawyer,
  Lead,
  Matter,
  Message,
  Order,
  PriceChange,
  RenewalReminder,
  Review,
  SiteSettings,
  WebsiteProject,
  Store,
  User,
} from "./types";

interface Db {
  users: User[];
  drafts: Draft[];
  orders: Order[];
  documents: DocumentRecord[];
  matters: Matter[];
  messages: Message[];
  lawyers: Lawyer[];
  guides: Guide[];
  faqs: Faq[];
  leads: Lead[];
  websiteLeads: Lead[];
  websiteProjects: WebsiteProject[];
  reviews: Review[];
  settings: SiteSettings;
  priceChanges: PriceChange[];
  audit: AuditEntry[];
  emails: EmailLog[];
}

export function referenceNumber(): string {
  const random = crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase();
  return `UD-${random}`;
}

function defaultSettings(): SiteSettings {
  return {
    contactEmail: brand.contactEmail,
    contactPhone: brand.contactPhone,
    whatsappNumber: brand.whatsappNumber,
    lawyerNote: brand.lawyerNote,
    packagePrices: {},
    governmentFees: {},
    governmentFeeWaived: [],
    compliancePrices: {},
    websiteRanges: {},
    serviceCopy: {},
  };
}

const homeFaqs: Faq[] = [
  {
    id: "faq_1",
    question: "How much does it cost?",
    answer:
      "Service fee by package plus the government fee at cost, shown before you pay.",
    sortOrder: 1,
  },
  {
    id: "faq_2",
    question: "Are government fees included?",
    answer: "No, charged at cost and shown separately.",
    sortOrder: 2,
  },
  {
    id: "faq_3",
    question: "How long does it take?",
    answer: "Timing depends on the registry. Your dashboard shows each stage.",
    sortOrder: 3,
  },
  {
    id: "faq_4",
    question: "Who files my registration?",
    answer:
      "Udalla's filing team prepares and submits it. Licensed partner lawyers handle regulatory compliance.",
    sortOrder: 4,
  },
  {
    id: "faq_5",
    question: "Can I register from abroad?",
    answer:
      "Yes. The UK and US filings are completed online.",
    sortOrder: 5,
  },
];

export function seedDb(): Db {
  return {
    users: [],
    drafts: [],
    orders: [],
    documents: [],
    matters: [],
    messages: [],
    lawyers: [],
    guides: seedGuides,
    faqs: homeFaqs,
    leads: [],
    websiteLeads: [],
    websiteProjects: [],
    reviews: [],
    settings: defaultSettings(),
    priceChanges: [],
    audit: [],
    emails: [],
  };
}

const globalStore = globalThis as unknown as { __udallaDemoDb?: Db };

function db(): Db {
  if (!globalStore.__udallaDemoDb) {
    globalStore.__udallaDemoDb = seedDb();
  }
  return globalStore.__udallaDemoDb;
}

export function resetDemoStore(): void {
  globalStore.__udallaDemoDb = seedDb();
}

/**
 * The demo database is a plain object. Exporting it lets the hosted preview
 * keep demo state in the site database, so a draft survives a refresh or a
 * request handled by a different server instance.
 */
export function exportDemoState(): string {
  return JSON.stringify(db());
}

export function importDemoState(json: string): void {
  const parsed = JSON.parse(json) as Partial<Db>;
  if (!parsed || !Array.isArray(parsed.users) || !parsed.settings) {
    throw new Error("Demo state is not readable");
  }
  // Stored state can be older than the current shape. Backfill collections
  // and settings that a previous version of the demo store did not write, so
  // a page reading a newer collection does not crash on undefined.
  const seeded = seedDb();
  const merged = { ...seeded, ...parsed } as Record<string, unknown>;
  for (const key of Object.keys(seeded) as (keyof Db)[]) {
    const fallback = seeded[key];
    const current = merged[key as string];
    if (Array.isArray(fallback) && !Array.isArray(current)) {
      merged[key as string] = fallback;
    }
  }
  const state = merged as unknown as Db;
  // Stored state written by an older preview may contain seeded demo records.
  // Those never come back: only real entries a visitor made are kept.
  state.users = state.users.filter(
    (user) => !user.id.startsWith("usr_demo") && !user.email.endsWith("@udalla.org"),
  );
  state.lawyers = state.lawyers.filter((lawyer) => !lawyer.id.startsWith("law_demo"));
  state.orders = state.orders.filter((order) => !order.id.startsWith("ord_demo"));
  state.matters = state.matters.filter((matter) => !matter.id.startsWith("mat_demo"));
  state.messages = state.messages.filter((message) => !message.id.startsWith("msg_demo") && !message.id.startsWith("msg_"));
  state.emails = state.emails.filter((email) => email.id !== "email_seed");
  state.audit = state.audit.filter((entry) => entry.id !== "audit_seed");
  state.reviews = state.reviews.filter((review) => !review.id.startsWith("rev_demo"));
  state.priceChanges = state.priceChanges.filter((change) => !change.id.startsWith("price_demo"));
  globalStore.__udallaDemoDb = state;
}

function clone<T>(value: T): T {
  return structuredClone(value);
}

class DemoStore implements Store {
  readonly kind = "demo" as const;

  private get data(): Db {
    return db();
  }

  async getUser(id: string) {
    return clone(this.data.users.find((user) => user.id === id) ?? null);
  }

  async getUserByEmail(email: string) {
    const normalised = email.trim().toLowerCase();
    return clone(
      this.data.users.find((user) => user.email.toLowerCase() === normalised) ?? null,
    );
  }

  async upsertUser(user: User) {
    const index = this.data.users.findIndex(
      (entry) => entry.id === user.id || entry.email.toLowerCase() === user.email.toLowerCase(),
    );
    const existing = index >= 0 ? (this.data.users[index] ?? null) : null;
    const stored: User = {
      ...user,
      sessionVersion: sessionVersionOnWrite(existing, user),
    };
    if (index >= 0) {
      this.data.users[index] = clone(stored);
    } else {
      this.data.users.push(clone(stored));
    }
    return clone(stored);
  }

  async revokeSessions(userId: string) {
    const user = this.data.users.find((entry) => entry.id === userId);
    if (!user) return 0;
    user.sessionVersion += 1;
    return user.sessionVersion;
  }

  async getDraft(id: string) {
    return clone(this.data.drafts.find((draft) => draft.id === id) ?? null);
  }

  async saveDraft(draft: Draft) {
    const index = this.data.drafts.findIndex((entry) => entry.id === draft.id);
    if (index >= 0) this.data.drafts[index] = clone(draft);
    else this.data.drafts.push(clone(draft));
    return clone(draft);
  }

  async createOrder(order: Order) {
    this.data.orders.unshift(clone(order));
    return clone(order);
  }

  async getOrder(id: string) {
    return clone(this.data.orders.find((order) => order.id === id) ?? null);
  }

  async getOrderByReference(reference: string) {
    return clone(
      this.data.orders.find((order) => order.reference === reference) ?? null,
    );
  }

  async listOrdersByUser(userId: string) {
    return clone(
      this.data.orders
        .filter((order) => order.userId === userId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    );
  }

  async listAllOrders() {
    return clone(
      [...this.data.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    );
  }

  async updateOrder(id: string, patch: Partial<Order>) {
    const index = this.data.orders.findIndex((order) => order.id === id);
    const existing = this.data.orders[index];
    if (index < 0 || !existing) return null;
    const updated: Order = { ...existing, ...patch, updatedAt: new Date().toISOString() };
    this.data.orders[index] = updated;
    return clone(updated);
  }

  async addDocument(document: DocumentRecord) {
    this.data.documents.push(clone(document));
    const order = this.data.orders.find((entry) => entry.id === document.orderId);
    if (order) order.documents.push(clone(document));
    return clone(document);
  }

  async getDocument(id: string) {
    return clone(this.data.documents.find((document) => document.id === id) ?? null);
  }

  async listDocumentsByOrder(orderId: string) {
    return clone(this.data.documents.filter((document) => document.orderId === orderId));
  }

  async listDocumentsByUser(userId: string) {
    return clone(this.data.documents.filter((document) => document.userId === userId));
  }

  async createMatter(matter: Matter) {
    this.data.matters.unshift(clone(matter));
    return clone(matter);
  }

  async getMatter(id: string) {
    return clone(this.data.matters.find((matter) => matter.id === id) ?? null);
  }

  async listMattersByUser(userId: string) {
    return clone(this.data.matters.filter((matter) => matter.userId === userId));
  }

  async listMattersByLawyer(lawyerId: string) {
    return clone(
      this.data.matters.filter((matter) => matter.assignedLawyerId === lawyerId),
    );
  }

  async listAllMatters() {
    return clone([...this.data.matters]);
  }

  async updateMatter(id: string, patch: Partial<Matter>) {
    const index = this.data.matters.findIndex((matter) => matter.id === id);
    const existing = this.data.matters[index];
    if (index < 0 || !existing) return null;
    const updated: Matter = { ...existing, ...patch };
    this.data.matters[index] = updated;
    return clone(updated);
  }

  async addMessage(message: Message) {
    this.data.messages.push(clone(message));
    return clone(message);
  }

  async listMessages(threadId: string) {
    return clone(
      this.data.messages
        .filter((message) => message.threadId === threadId)
        .sort((a, b) => a.at.localeCompare(b.at)),
    );
  }

  async listLawyers(approvedOnly = false) {
    // Demo profiles are never shown as if they were real partner lawyers.
    const real = this.data.lawyers.filter((lawyer) => !lawyer.id.startsWith("law_demo"));
    const list = approvedOnly
      ? real.filter((lawyer) => lawyer.approved)
      : real;
    return clone(list);
  }

  async upsertLawyer(lawyer: Lawyer) {
    const index = this.data.lawyers.findIndex((entry) => entry.id === lawyer.id);
    if (index >= 0) this.data.lawyers[index] = clone(lawyer);
    else this.data.lawyers.push(clone(lawyer));
    return clone(lawyer);
  }

  async createLead(lead: Lead) {
    this.data.leads.unshift(clone(lead));
    return clone(lead);
  }

  async listLeads() {
    return clone(this.data.leads);
  }

  async createWebsiteLead(lead: Lead) {
    this.data.websiteLeads.unshift(clone(lead));
    return clone(lead);
  }

  async listWebsiteLeads() {
    return clone(
      [...this.data.websiteLeads].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    );
  }

  async updateWebsiteLead(id: string, patch: Partial<Lead>) {
    const index = this.data.websiteLeads.findIndex((lead) => lead.id === id);
    const existing = this.data.websiteLeads[index];
    if (index < 0 || !existing) return null;
    const updated = { ...existing, ...patch };
    this.data.websiteLeads[index] = updated;
    return clone(updated);
  }

  async listWebsiteProjects(publishedOnly = false) {
    const list = publishedOnly
      ? this.data.websiteProjects.filter((project) => project.published)
      : this.data.websiteProjects;
    return clone([...list].sort((a, b) => a.sortOrder - b.sortOrder));
  }

  async upsertWebsiteProject(project: WebsiteProject) {
    const index = this.data.websiteProjects.findIndex((entry) => entry.id === project.id);
    if (index >= 0) this.data.websiteProjects[index] = clone(project);
    else this.data.websiteProjects.push(clone(project));
    return clone(project);
  }

  async listReviews(approvedOnly = false) {
    const list = approvedOnly
      ? this.data.reviews.filter((review) => review.approved)
      : this.data.reviews;
    return clone(list);
  }

  async listGuides() {
    return clone([...this.data.guides].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)));
  }

  async getGuide(slug: string) {
    return clone(this.data.guides.find((guide) => guide.slug === slug) ?? null);
  }

  async upsertGuide(guide: Guide) {
    const index = this.data.guides.findIndex((entry) => entry.slug === guide.slug);
    if (index >= 0) this.data.guides[index] = clone(guide);
    else this.data.guides.push(clone(guide));
    return clone(guide);
  }

  async listFaqs() {
    return clone([...this.data.faqs].sort((a, b) => a.sortOrder - b.sortOrder));
  }

  async upsertFaq(faq: Faq) {
    const index = this.data.faqs.findIndex((entry) => entry.id === faq.id);
    if (index >= 0) this.data.faqs[index] = clone(faq);
    else this.data.faqs.push(clone(faq));
    return clone(faq);
  }

  async deleteFaq(id: string) {
    this.data.faqs = this.data.faqs.filter((faq) => faq.id !== id);
  }

  async getSettings() {
    return clone(this.data.settings);
  }

  async updateSettings(patch: Partial<SiteSettings>) {
    this.data.settings = { ...this.data.settings, ...patch };
    return clone(this.data.settings);
  }

  async listPriceChanges() {
    return clone(
      [...this.data.priceChanges].sort((a, b) => b.at.localeCompare(a.at)),
    );
  }

  async addPriceChange(change: PriceChange) {
    this.data.priceChanges.push(clone(change));
  }

  async appendAudit(entry: AuditEntry) {
    this.data.audit.push(clone(entry));
  }

  async listAudit() {
    return clone([...this.data.audit].reverse());
  }

  async logEmail(email: EmailLog) {
    this.data.emails.push(clone(email));
    return clone(email);
  }

  async listEmails() {
    return clone([...this.data.emails].reverse());
  }

  async listRenewals(withinDays: number) {
    const cutoff = new Date();
    cutoff.setUTCDate(cutoff.getUTCDate() + withinDays);
    const reminders: RenewalReminder[] = [];

    for (const matter of this.data.matters) {
      if (!matter.deadline) continue;
      if (new Date(matter.deadline) > cutoff) continue;
      const user = this.data.users.find((entry) => entry.id === matter.userId);
      reminders.push({
        id: `matter-${matter.id}`,
        label: `${matter.serviceName} for ${matter.reference}`,
        dueAt: matter.deadline,
        email: user?.email ?? "",
        channel: "email",
      });
    }

    const yearlyCompliance = new Set(
      complianceServices.filter((service) => service.billing === "yearly").map((s) => s.slug),
    );

    for (const order of this.data.orders) {
      if (order.status !== "completed") continue;
      if (!order.addOns.some((addOn) => yearlyCompliance.has(addOn))) continue;
      const due = new Date(order.createdAt);
      due.setUTCFullYear(due.getUTCFullYear() + 1);
      if (due > cutoff) continue;
      const user = this.data.users.find((entry) => entry.id === order.userId);
      reminders.push({
        id: `order-${order.id}`,
        label: `Renewal for ${order.reference}`,
        dueAt: due.toISOString().slice(0, 10),
        email: user?.email ?? order.guestEmail,
        channel: "email",
      });
    }

    return reminders;
  }
}

export const demoStore = new DemoStore();
