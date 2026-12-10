import { Hero } from "@/components/hero";
import { FeaturedProperties } from "@/components/featured-properties";
import { ActiveListingSection } from "@/components/active-listing";
import { IdxPropertySearch } from "@/components/idx-property-search";
import { Highlights } from "@/components/highlights";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { site } from "@/lib/site";

// Only facts supplied by the business are described here.
const jsonLd = {
  "@context": "https://schema.org",
  "@type": "RealEstateAgent",
  name: `${site.agentName}, ${site.designation}`,
  description:
    "Real estate guidance for buying, selling, and investing in San Antonio and surrounding Texas communities.",
  image: site.url ? `${site.url}/brand/ashley-barnes-portrait.jpg` : undefined,
  url: site.url ?? undefined,
  telephone: site.phone ?? undefined,
  email: site.email,
  parentOrganization: {
    "@type": "Organization",
    name: site.brokerage,
    telephone: site.office.phone,
    address: {
      "@type": "PostalAddress",
      streetAddress: site.office.streetAddress,
      addressLocality: site.office.city,
      addressRegion: site.office.state,
      postalCode: site.office.postalCode,
      addressCountry: "US",
    },
  },
  areaServed: site.serviceAreas.map((name) => ({
    "@type": "City",
    name,
    containedInPlace: { "@type": "State", name: "Texas" },
  })),
};

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <SiteHeader />
      <main id="main">
        <Hero />
        <FeaturedProperties />
        <ActiveListingSection />
        <IdxPropertySearch />
        <Highlights />
      </main>
      <SiteFooter />
    </>
  );
}
