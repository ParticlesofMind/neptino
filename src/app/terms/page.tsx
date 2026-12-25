import type { Metadata } from "next"
import Link from "next/link"
import { Fact, LegalPage, LegalSection } from "@/components/legal/legal-page"
import { MINIMUM_AGE } from "@/lib/legal/config"

export const metadata: Metadata = { title: "Terms of use | Neptino" }

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of use"
      intro="These terms are the agreement between you and the operator of Neptino. By creating an account you accept them."
    >
      <LegalSection title="Who runs Neptino">
        <p>
          Neptino is run by <Fact name="operatorName" label="name of the person or company" />, <Fact name="operatorAddress" label="postal address" />. You can write to <Fact name="contactEmail" label="contact email" />.
        </p>
      </LegalSection>

      <LegalSection title="Who can have an account">
        <ul>
          <li>You must be at least {MINIMUM_AGE} years old.</li>
          <li>Give your real email address and keep your password to yourself.</li>
          <li>If you create a workspace for a school or organization, you confirm that you are allowed to act for it.</li>
        </ul>
      </LegalSection>

      <LegalSection title="If you teach">
        <ul>
          <li>You decide what goes into your courses and who joins them, and you are responsible for both.</li>
          <li>Only add students’ details if your school or the law allows you to, and only what the course needs.</li>
          <li>Do not invite students under {MINIMUM_AGE} to create an account.</li>
          <li>Courses you create inside an institution’s workspace can be seen by its teachers and managed by its admins. If you leave, those courses stay with the institution.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Your content">
        <p>
          What you create stays yours. You let Neptino store it, show it to the people you share it with and process it, only as far as running the service requires. Do not upload material you have no right to use.
        </p>
      </LegalSection>

      <LegalSection title="The AI helper">
        <p>
          The AI in lessons is meant to guide students, not to do their work. It can be wrong. Do not rely on it for grades, safety, health or legal questions, and do not type private information into it. It may pause when its usage limit is reached.
        </p>
      </LegalSection>

      <LegalSection title="What is not allowed">
        <ul>
          <li>Harassing, threatening or endangering anyone, or sharing illegal content.</li>
          <li>Trying to reach other people’s accounts or data.</li>
          <li>Creating accounts automatically, overloading the service or getting around its limits.</li>
        </ul>
        <p>Accounts that break these rules can be suspended or closed.</p>
      </LegalSection>

      <LegalSection title="Availability and support">
        <p>
          Neptino is currently free and runs largely on its own. It may be interrupted, changed or ended, and answers to messages can take time. Keep your own copy of anything important. If Neptino closes for good, you will be told by email beforehand whenever possible.
        </p>
      </LegalSection>

      <LegalSection title="Responsibility">
        <p>
          Nothing in these terms limits rights that the law gives you and that cannot be limited, including your rights as a consumer. Within those bounds, Neptino is provided as it is, without a promise that it is free of errors.
        </p>
      </LegalSection>

      <LegalSection title="Ending your account and changes">
        <p>
          You can stop using Neptino and delete your account at any time on <Link href="/account">your account page</Link>. If these terms change in a way that matters to you, you will be told before the change applies. The <Link href="/privacy">privacy policy</Link> explains what happens to your data.
        </p>
      </LegalSection>

      <LegalSection title="Applicable law">
        <p>
          These terms follow the law of <Fact name="governingLaw" label="country" />. If you are a consumer, you keep the protection of the law where you live.
        </p>
      </LegalSection>
    </LegalPage>
  )
}
