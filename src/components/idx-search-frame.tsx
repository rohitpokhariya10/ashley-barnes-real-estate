import { ArrowRight, House } from "./icons";

type Props = {
  /** Frame source that the provider has authorized for this domain. */
  src: string;
  /** Accessible name of the frame, e.g. "SABOR MLS property search". */
  title: string;
  /** The same search on the provider's own site, offered if the frame cannot load. */
  fallbackUrl: string;
  /** Base for the element ids used by the skip link. */
  id?: string;
};

/**
 * The hosted search is always available from the landscape card. Visitors can
 * also expand the full-width embed; keeping it collapsed avoids a large empty
 * frame when the provider refuses embedding. Native disclosure and lazy loading
 * work without this site's JavaScript.
 */
export function IdxSearchFrame({ src, title, fallbackUrl, id = "idx-search-frame" }: Props) {
  const openInNewTab = (
    <span className="sr-only"> (opens the {title} in a new tab)</span>
  );

  return (
    <div className="w-full border border-gold-light/30 bg-navy-deep shadow-[0_20px_60px_-32px_rgba(0,0,0,0.4)]">
      <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-center lg:gap-12 lg:p-10 xl:p-12">
        <div className="min-w-0">
          <div className="flex items-center gap-3 text-gold-light">
            <House className="size-6 shrink-0" />
            <p className="label">{title}</p>
          </div>
          <h3 className="mt-5 font-serif text-[clamp(2rem,3vw,2.75rem)] font-medium leading-[1.1] tracking-[-0.015em] text-ivory">
            A home that fits your next chapter.
          </h3>
          <p className="mt-4 max-w-[34rem] text-sm leading-[1.85] text-ivory/75 sm:text-base">
            Explore homes across San Antonio and the surrounding communities. Refine your search by
            location, price, property type and more.
          </p>
        </div>

        <div className="flex min-w-0 flex-col items-start gap-4 border-t border-gold-light/20 pt-7 lg:items-center lg:border-t-0 lg:border-l lg:py-4 lg:pl-12">
          {/* Keep the origin referrer so JPAR can identify the referring website. */}
          <a
            href={fallbackUrl}
            target="_blank"
            rel="noopener"
            className="btn w-full border-gold-light bg-gold-light text-navy-deep before:bg-ivory hover:border-ivory focus-visible:border-ivory sm:w-auto lg:w-full lg:max-w-[22rem]"
          >
            Start Your Home Search <ArrowRight className="btn-arrow shrink-0" />
            {openInNewTab}
          </a>
          <p className="max-w-[22rem] text-xs leading-relaxed text-ivory/60 lg:text-center">
            Opens the JPAR property search in a new tab.
          </p>
        </div>
      </div>

      <details className="group border-t border-gold-light/20">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-6 py-5 text-sm text-ivory/80 transition-colors hover:bg-ivory/5 hover:text-ivory focus-visible:outline-offset-[-3px] sm:px-8 lg:px-10 xl:px-12 [&::-webkit-details-marker]:hidden">
          <span>Prefer to search on this page?</span>
          <span className="flex shrink-0 items-center gap-3 font-semibold text-gold-light">
            <span className="hidden sm:inline group-open:hidden">Show search</span>
            <span className="hidden sm:group-open:inline">Hide search</span>
            <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.25">
              <path d="M4 10h12" />
              <path d="M10 4v12" className="group-open:hidden" />
            </svg>
          </span>
        </summary>

        <div className="border-t border-gold-light/20">
          <p className="px-6 py-4 text-xs leading-relaxed text-ivory/65 sm:px-8 lg:px-10 xl:px-12">
            If the search doesn&rsquo;t appear, use the button above to open it in a new tab.
          </p>
          <a
            href={`#${id}-end`}
            className="sr-only focus:not-sr-only focus:block focus:px-6 focus:py-3 focus:text-sm focus:font-semibold focus:text-ivory"
          >
            Skip past the property search
          </a>

          <iframe
            id={id}
            src={src}
            title={title}
            width="100%"
            height={680}
            {...{ allowtransparency: "true" }}
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
            className="block h-[760px] w-full border-0 bg-white md:h-[680px]"
          />
          <span id={`${id}-end`} tabIndex={-1} className="block outline-none" />
        </div>
      </details>
    </div>
  );
}
