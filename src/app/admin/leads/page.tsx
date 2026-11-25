import Link from "next/link";

import { updateWebsiteLeadStatus } from "@/app/actions/admin";
import { getStore } from "@/lib/store";
import type { LeadStatus } from "@/lib/store/types";

const STATUSES: LeadStatus[] = ["new", "contacted", "quoted", "won", "lost"];

export default async function AdminLeadsPage() {
  const store = getStore();
  const leads = await store.listWebsiteLeads();
  const count = (status: LeadStatus) =>
    leads.filter((lead) => (lead.status ?? "new") === status).length;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-[22px] tracking-[-0.02em]">Website leads</h2>
          <p className="mt-1 text-[12.5px] text-slate-muted">
            Every enquiry from the websites page, the checkout and the dashboard.
          </p>
        </div>
        <Link href="/admin/export/website-leads" className="btn btn-outline h-9 px-3 text-[12px]">
          Export CSV
        </Link>
      </div>

      <div className="mt-4 grid grid-cols-5 gap-2">
        {STATUSES.map((status) => (
          <div key={status} className="card px-3 py-2">
            <p className="text-[10.5px] uppercase tracking-[0.1em] text-slate-muted">{status}</p>
            <p className="mono mt-1 text-[18px]">{count(status)}</p>
          </div>
        ))}
      </div>

      {leads.length === 0 ? (
        <div className="card mt-4 p-8 text-center">
          <p className="text-[13.5px] text-navy-950/70">No website leads yet.</p>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {leads.map((lead) => (
            <div key={lead.id} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[14px] font-medium">{lead.business || lead.name}</p>
                  <p className="mt-0.5 text-[12px] text-slate-muted">
                    {lead.projectType} · {lead.budget} · {lead.timeline}
                  </p>
                  <p className="mt-1 text-[12px]">
                    <a href={`mailto:${lead.email}`} className="text-navy-900 hover:underline">
                      {lead.email}
                    </a>{" "}
                    <span className="mono text-slate-muted">{lead.whatsapp}</span>
                  </p>
                  <p className="mt-1 text-[11px] text-slate-muted">
                    {new Date(lead.createdAt).toLocaleDateString("en-GB")} ·{" "}
                    {lead.source ?? "website"}
                    {lead.utmSource ? ` · ${lead.utmSource}/${lead.utmMedium}` : ""}
                    {lead.country ? ` · ${lead.country}` : ""}
                    {lead.orderId ? " · linked to an order" : ""}
                  </p>
                </div>
                <form action={updateWebsiteLeadStatus} className="flex items-end gap-2">
                  <input type="hidden" name="id" value={lead.id} />
                  <div>
                    <label className="label" htmlFor={`status-${lead.id}`}>
                      Status
                    </label>
                    <select
                      id={`status-${lead.id}`}
                      name="status"
                      className="field h-9 py-1"
                      defaultValue={lead.status ?? "new"}
                    >
                      {STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button type="submit" className="btn btn-outline h-9 px-3 text-[12px]">
                    Save
                  </button>
                </form>
              </div>

              <form action={updateWebsiteLeadStatus} className="mt-3 flex flex-col gap-2 sm:flex-row">
                <input type="hidden" name="id" value={lead.id} />
                <input type="hidden" name="status" value={lead.status ?? "new"} />
                <label className="sr-only" htmlFor={`notes-${lead.id}`}>
                  Notes
                </label>
                <input
                  id={`notes-${lead.id}`}
                  name="notes"
                  className="field flex-1"
                  defaultValue={lead.notes ?? ""}
                  placeholder="Notes"
                />
                <button type="submit" className="btn btn-outline px-3 text-[12px]">
                  Save note
                </button>
              </form>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
