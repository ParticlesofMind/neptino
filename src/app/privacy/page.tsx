import type { Metadata } from "next"
import Link from "next/link"
import { Fact, LegalPage, LegalSection } from "@/components/legal/legal-page"
import { MINIMUM_AGE } from "@/lib/legal/config"

export const metadata: Metadata = { title: "Privacy policy | Neptino" }

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy policy"
      intro="Neptino stores what it needs to run your courses. It shows no advertising, does not sell personal data and uses no analytics trackers."
    >
      <LegalSection id="contact" title="Who is responsible">
        <p>
          <Fact name="operatorName" label="name of the person or company" />, <Fact name="operatorAddress" label="postal address" />. For questions and requests about your data, write to <Fact name="contactEmail" label="contact email" />.
        </p>
        <p>
          When a school or teacher adds information about students, they decide why it is needed. Neptino then processes it on their behalf, and questions should go to them first.
        </p>
      </LegalSection>

      <LegalSection title="What is stored, and why">
        <ul>
          <li><strong>Your account:</strong> name, email address, password in protected form, language, and when you accepted the terms. It is needed to give you an account.</li>
          <li><strong>Your memberships:</strong> which institutions and courses you belong to and your role there. It decides what you can see.</li>
          <li><strong>Course content:</strong> what teachers create, including uploaded files.</li>
          <li><strong>Student lists:</strong> the names and email addresses teachers enter, and any learning needs or support arrangements they choose to add. Teachers should only enter what the course needs.</li>
          <li><strong>Student work:</strong> your answers, drawings, voice recordings and conversations with the AI in a lesson, and your teacher’s comments on them. It is needed to keep your work and let your teacher respond. A copy of an answer that is not saved yet stays in your browser until it is.</li>
          <li><strong>AI use:</strong> how many requests you make per day, to keep within the daily limit. These counts are deleted after about a month.</li>
          <li><strong>Technical records:</strong> sign-in times, IP addresses and error logs, kept to protect the service.</li>
        </ul>
        <p>
          Your date of birth is used once, on your own device, to check that you are at least {MINIMUM_AGE}. It is not sent or stored.
        </p>
      </LegalSection>

      <LegalSection title="The AI helper">
        <p>
          When you write to the AI in a lesson, your message, the conversation and the lesson’s content are sent to an AI provider so it can answer: <Fact name="aiHosts" label="AI providers and their countries" />. Neptino does not add your name or email address. In a course you joined, the conversation is saved with your work so that you and your teacher can read it.
        </p>
        <p>When a teacher asks Atlas about work you handed in, the task, your written answer and its result are sent to the same AI provider. Neptino does not add your name, and it does not save that conversation.</p>
        <p>When a teacher asks for a recording to be transcribed, the recording is sent to Hugging Face.</p>
      </LegalSection>

      <LegalSection title="Who else handles data">
        <ul>
          <li>Supabase stores the database, files and accounts, in Ireland.</li>
          <li>Hosting of the website: <Fact name="hosting" label="hosting provider" />.</li>
          <li>Apple, if you choose “Continue with Apple” in the iPhone app. It tells Neptino your email address, or a private one that forwards to you, and your name if you allow it.</li>
          <li>Cloudflare Turnstile checks that a person, not a program, is signing up or signing in. It receives your IP address and technical details about your browser.</li>
          <li>Sending account emails: <Fact name="emailProvider" label="email provider" />.</li>
          <li>Some lesson material, such as maps, videos and pictures, loads from other websites. Those sites then receive your IP address.</li>
        </ul>
        <p>Some of these companies may process data outside your country, including in the United States.</p>
      </LegalSection>

      <LegalSection title="Who can see your data in Neptino">
        <p>
          Teachers see the students in their own courses. An institution’s admins see its members and courses, and its teachers can view each other’s courses, including the student lists in them. Students do not see the student list or each other’s work. Work a student hands in, and their conversations with the AI, can be read by the student, the teacher of that course and the institution’s admins, not by its other teachers. Until it is handed in, they only see that a task was started.
        </p>
      </LegalSection>

      <LegalSection title="How long data is kept">
        <p>
          Your data is kept while you have an account. If you teach at an institution, courses you made there stay with it. After deletion it can remain in backups for a limited time. Accounts that are not used are deleted after <Fact name="inactiveAccountPeriod" label="period" />.
        </p>
      </LegalSection>

      <LegalSection title="Children and young people">
        <p>
          You must be at least {MINIMUM_AGE} to create an account. If you believe a younger child has one, please write to us and it will be removed.
        </p>
      </LegalSection>

      <LegalSection title="Your rights">
        <p>
          You can download your data and delete your account yourself on <Link href="/account">your account page</Link>. Depending on where you live, you can also ask for corrections or object to how your data is used. Write to the address above. If a teacher typed your name into a student list, ask the teacher to remove it. You can also complain to your country’s data protection authority.
        </p>
      </LegalSection>

      <LegalSection title="Cookies and storage on your device">
        <p>
          Neptino uses cookies to keep you signed in and remember which workspace you chose, and stores display and editor settings in your browser. None of them are used for advertising.
        </p>
      </LegalSection>
    </LegalPage>
  )
}
