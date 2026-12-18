import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { site } from "@/data/site";

export const metadata: Metadata = {
  title: "Terms of Use",
  description: `Terms for using the ${site.name} website.`,
  alternates: { canonical: "/terms" },
  openGraph: { title: `Terms of Use · ${site.name}`, url: "/terms", images: ["/opengraph-image"] },
};

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Use" updated="19 December 2026">
      <section>
        <h2>About this website</h2>
        <p>
          This website shares information about {site.name}: our menu, opening hours and how to reach us. It does not take
          reservations, orders or payments.
        </p>
      </section>
      <section>
        <h2>Menu and prices</h2>
        <ul>
          <li>{site.priceNote}</li>
          <li>Dishes, prices and availability can change without notice. The menu at the restaurant is the final word.</li>
          <li>
            Dietary marks and labels are a guide. Our kitchen handles nuts, dairy, gluten, egg and meat, so please tell your server
            about any allergy before you order.
          </li>
          <li>Photos are illustrative; plating may vary.</li>
        </ul>
      </section>
      <section>
        <h2>Contacting us</h2>
        <p>
          A message or call is an enquiry, not a confirmed booking or order. We&rsquo;ll reply as soon as we can during opening hours.
        </p>
      </section>
      <section>
        <h2>Content</h2>
        <p>
          Text and design on this site belong to {site.name}. Some photographs are used under the Unsplash licence. Please don&rsquo;t
          copy the site&rsquo;s content for commercial use without asking.
        </p>
      </section>
      <section>
        <h2>Governing law</h2>
        <p>These terms are governed by the laws of India, and the courts of Ahmedabad, Gujarat have jurisdiction.</p>
      </section>
    </LegalPage>
  );
}
