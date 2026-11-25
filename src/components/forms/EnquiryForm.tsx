"use client";

import { useActionState } from "react";
import { submitWebsiteLead } from "@/app/actions/public";
import { emptyFormState } from "@/lib/form-state";

const siteTypes = ["Starter site", "Online store", "Custom platform", "Not sure yet"];

const budgets = [
  "Under $500",
  "$500 to $1,000",
  "$1,000 to $3,000",
  "Above $3,000",
  "Not sure yet",
];

const timelines = ["As soon as possible", "Within a month", "One to three months", "Just exploring"];

export function EnquiryForm({ defaultType }: { defaultType?: string }) {
  const [state, action, pending] = useActionState(submitWebsiteLead, emptyFormState);

  return (
    <form action={action} className="card grid gap-4 p-6 md:p-8">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="name">
            Name
          </label>
          <input id="name" name="name" className="field" autoComplete="name" required />
          {state.errors.name ? <p className="mt-1 text-[12px] text-danger-600">{state.errors.name}</p> : null}
        </div>
        <div>
          <label className="label" htmlFor="email">
            Email
          </label>
          <input id="email" name="email" type="email" className="field" autoComplete="email" required />
          {state.errors.email ? <p className="mt-1 text-[12px] text-danger-600">{state.errors.email}</p> : null}
        </div>
        <div>
          <label className="label" htmlFor="whatsapp">
            WhatsApp
          </label>
          <input id="whatsapp" name="whatsapp" className="field" autoComplete="tel" required />
          {state.errors.whatsapp ? (
            <p className="mt-1 text-[12px] text-danger-600">{state.errors.whatsapp}</p>
          ) : null}
        </div>
        <div>
          <label className="label" htmlFor="business">
            Business name
          </label>
          <input id="business" name="business" className="field" required />
          {state.errors.business ? (
            <p className="mt-1 text-[12px] text-danger-600">{state.errors.business}</p>
          ) : null}
        </div>
        <div>
          <label className="label" htmlFor="siteType">
            Site type
          </label>
          <select id="siteType" name="siteType" className="field" defaultValue={defaultType ?? siteTypes[0]}>
            {siteTypes.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="budget">
            Budget range
          </label>
          <select id="budget" name="budget" className="field" defaultValue={budgets[0]}>
            {budgets.map((range) => (
              <option key={range} value={range}>
                {range}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="timeline">
            Timeline
          </label>
          <select id="timeline" name="timeline" className="field" defaultValue={timelines[0]}>
            {timelines.map((entry) => (
              <option key={entry} value={entry}>
                {entry}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Honeypot. Hidden from people, filled by bots. */}
      <div aria-hidden="true" className="hidden">
        <label htmlFor="companyWebsite">Company website</label>
        <input id="companyWebsite" name="companyWebsite" tabIndex={-1} autoComplete="off" />
      </div>

      <label className="flex items-start gap-3 text-[12.5px] leading-relaxed text-navy-950/75">
        <input type="checkbox" name="consent" className="mt-0.5 h-4 w-4 flex-none accent-navy-900" />
        <span>I agree that Devs by Mystrey can contact me about this enquiry.</span>
      </label>
      {state.errors.consent ? (
        <p className="text-[12px] text-danger-600">{state.errors.consent}</p>
      ) : null}

      {state.message ? (
        <p className="rounded-[10px] bg-danger-100 px-3 py-2 text-[12.5px] text-danger-600">
          {state.message}
        </p>
      ) : null}

      <div>
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "Sending" : "Get a quote"}
        </button>
      </div>
    </form>
  );
}
