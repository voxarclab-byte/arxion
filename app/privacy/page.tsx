import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { COPYRIGHT_LINE, PUBLISHER, PUBLISHER_CEO, PUBLISHER_COUNTRY } from "@/lib/legal";

export const metadata: Metadata = { title: "Privacy" };

export default function Page() {
  const contact = process.env.NEXT_PUBLIC_CONTACT_EMAIL;
  return (
    <div className="space-y-5 text-[1.05rem]">
      <PageHeader
        kicker="Privacy"
        title="What leaves this device"
        lede={`${PUBLISHER}, a company in ${PUBLISHER_COUNTRY}, publishes Arxion. This version does not create an account, and it does not include advertising or analytics trackers.`}
      />
      <section>
        <h2 className="font-serif text-2xl">On your device</h2>
        <p className="mt-2 text-soft">Interests, theme, alerts, and saved papers are stored in this browser or installed app. Delete them from Settings. Deleting them here does not contact a server to erase a profile, because there is no profile.</p>
      </section>
      <section>
        <h2 className="font-serif text-2xl">When you search</h2>
        <p className="mt-2 text-soft">A search or question is sent to the Arxion server so it can ask arXiv, and sometimes OpenAlex or Semantic Scholar. Those services receive the query. Arxion does not attach your name. Short-lived caches store results so the same lookup is not repeated. They are not a user history.</p>
      </section>
      <section>
        <h2 className="font-serif text-2xl">AI readings</h2>
        <p className="mt-2 text-soft">A plain-language reading or an Ask answer is generated only when the operator has set an AI key. In that case the abstract, or the retrieved abstracts, are sent to the configured model provider. If no key is set, Arxion shows the authors’ text and does not call a model.</p>
      </section>
      <section>
        <h2 className="font-serif text-2xl">Notifications</h2>
        <p className="mt-2 text-soft">Daily reminders are scheduled on the device after you turn them on. Arxion does not run a push server in this version.</p>
      </section>
      <section>
        <h2 className="font-serif text-2xl">Children</h2>
        <p className="mt-2 text-soft">Arxion is a research reader. It is not directed at children under 13.</p>
      </section>
      <section>
        <h2 className="font-serif text-2xl">Who is responsible</h2>
        <p className="mt-2 text-soft">
          {PUBLISHER} ({PUBLISHER_COUNTRY}) is the publisher of Arxion. {PUBLISHER_CEO} is the chief executive officer.
        </p>
      </section>
      <section>
        <h2 className="font-serif text-2xl">Contact</h2>
        <p className="mt-2 text-soft">
          {contact ? (
            <a className="font-bold text-link" href={`mailto:${contact}`}>{contact}</a>
          ) : (
            `${PUBLISHER} has not published a contact email on this build yet.`
          )}
        </p>
      </section>
      <p className="text-sm text-muted">{COPYRIGHT_LINE}</p>
    </div>
  );
}
