import { brand } from "@/config/brand";

export function ConfigError() {
  return (
    <div className="min-h-screen bg-cream-100 px-6 py-20">
      <div className="mx-auto max-w-xl">
        <p className="font-display text-[30px] tracking-[-0.04em]">{brand.name}</p>
        <h1 className="display mt-10 text-[clamp(2rem,1.6rem+1.5vw,2.8rem)]">
          We are updating this site
        </h1>
        <p className="mt-5 text-[16px] leading-relaxed text-navy-950/75">
          Please try again shortly.
        </p>
        <p className="mt-6 text-[14px]">
          <a className="link-quiet" href={`mailto:${brand.contactEmail}`}>
            {brand.contactEmail}
          </a>
        </p>
      </div>
    </div>
  );
}
