import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { site } from "@/data/site";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: `How ${site.name}'s website handles your information.`,
  alternates: { canonical: "/privacy-policy" },
  openGraph: { title: `Privacy Policy · ${site.name}`, url: "/privacy-policy", images: ["/opengraph-image"] },
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="19 December 2026">
      <section>
        <h2>The short version</h2>
        <p>
          This website does not ask you for any personal information. There are no forms, no accounts, no newsletter sign-up and no
          advertising or tracking cookies.
        </p>
      </section>
      <section>
        <h2>When you contact us</h2>
        <ul>
          <li>
            <strong>Call:</strong> tapping a phone number opens your phone&rsquo;s dialler. The call is handled by your phone network,
            not by this website.
          </li>
          <li>
            <strong>WhatsApp:</strong> tapping a WhatsApp button opens WhatsApp (run by Meta) with a suggested message. Nothing is sent
            until you press send, and the conversation is then governed by WhatsApp&rsquo;s own privacy policy.
          </li>
          <li>
            <strong>Email:</strong> email links open your own email app.
          </li>
        </ul>
        <p>We use what you send us only to reply to you, and we don&rsquo;t sell or share it.</p>
      </section>
      <section>
        <h2>Third-party services on this site</h2>
        <ul>
          <li>
            <strong>Google Maps</strong> (contact page): the embedded map is loaded from Google, which may receive your IP address and
            set its own cookies, under Google&rsquo;s privacy policy.
          </li>
          <li>
            <strong>Unsplash</strong>: some photos are served from Unsplash&rsquo;s image servers, which receive standard request
            information such as your IP address.
          </li>
          <li>
            <strong>Hosting</strong>: like any website, our host keeps short-term server logs (such as IP address and pages requested)
            for security and reliability.
          </li>
        </ul>
      </section>
      <section>
        <h2>Cookies</h2>
        <p>
          Visitors receive no cookies from this website. The only cookie we set is a sign-in cookie for the restaurant&rsquo;s staff
          area, which members of the public never see.
        </p>
      </section>
      <section>
        <h2>Your rights</h2>
        <p>
          Under India&rsquo;s Digital Personal Data Protection Act, 2023 you can ask us what information we hold about you (for example,
          a WhatsApp conversation) and ask us to correct or delete it. Contact us using the details on the Contact page.
        </p>
      </section>
    </LegalPage>
  );
}
