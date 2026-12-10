import { site } from "@/lib/site";

const contactLink =
  "w-fit max-w-full underline decoration-gold-light/40 underline-offset-4 transition-colors hover:text-gold-light hover:decoration-gold-light";

export function SiteFooter() {
  return (
    <footer aria-label="Agent and brokerage contact information" className="bg-navy-deep text-ivory">
      <div className="mx-auto grid w-full max-w-[86rem] gap-8 px-5 py-10 sm:px-8 md:grid-cols-2 md:gap-12 lg:px-10 xl:px-12">
        <div className="min-w-0">
          <h2 className="label text-gold-light">Contact Ashley</h2>
          <p className="mt-4 font-serif text-2xl">{site.agentName}, {site.designation}</p>
          <address className="mt-3 flex flex-col items-start gap-2 text-sm leading-relaxed text-ivory/80 not-italic">
            <a href={`mailto:${site.email}`} className={`${contactLink} break-all`}>
              {site.email}
            </a>
            {site.phone && (
              <a href={`tel:${site.phone}`} className={contactLink}>{site.phoneDisplay}</a>
            )}
          </address>
        </div>
        <div className="min-w-0 border-t border-gold-light/20 pt-8 md:border-t-0 md:border-l md:pt-0 md:pl-12">
          <h2 className="label text-gold-light">Brokerage</h2>
          <p className="mt-4 font-serif text-2xl">{site.brokerage}</p>
          <address className="mt-3 flex flex-col items-start gap-2 text-sm leading-relaxed text-ivory/80 not-italic">
            <p>
              {site.office.streetAddress}<br />
              {site.office.city}, {site.office.state} {site.office.postalCode}
            </p>
            <a href={`tel:${site.office.phone}`} className={contactLink}>{site.office.phoneDisplay}</a>
          </address>
        </div>
      </div>
    </footer>
  );
}
