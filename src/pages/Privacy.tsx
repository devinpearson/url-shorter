import { Link } from "react-router-dom";
import { LegalPage, LegalSection } from "../components/LegalPage";

/**
 * Keep this true: check it whenever the site stores something new, uses another service, or the
 * server's log (30 days) or backups (14 days) change. Those are set in the server's own repository.
 */
export default function Privacy() {
  return (
    <LegalPage
      title="Privacy"
      updated="27 December 2026"
      intro={
        <p>
          This page says what Club Links keeps about you, why, and for how long. Club Links is run
          by Devin Pearson, a Toastmasters member, as a personal project. It has no adverts and no
          visitor tracking, and nobody&apos;s details are sold.
        </p>
      }
    >
      <LegalSection id="visitors" title="If you open a short link">
        <p>
          We count the click: the time, and whether it came from a QR code. The count isn&apos;t
          linked to you. Club officers see how many clicks there were each day, how many came from
          the QR code and when the last one was, but never who clicked.
        </p>
        <p>
          Separately, our server keeps a log of every request to the site, as most websites do. It
          holds your internet (IP) address, the country it&apos;s in, the kind of browser you use,
          the address you opened and the time. We use it to fix faults and stop abuse, and we
          don&apos;t show it to clubs. Entries are deleted after about 30 days.
        </p>
        <p>
          The page a short link takes you to belongs to someone else, such as Zoom or Google, and
          has its own privacy policy.
        </p>
      </LegalSection>

      <LegalSection id="officers" title="If you have an account">
        <p>We keep:</p>
        <ul>
          <li>your name and email address, from the service you sign in with;</li>
          <li>
            the links you make: their names and labels, where they go now and went before, and when
            they were opened;
          </li>
          <li>the clubs you help to run, when you joined them and the invites you made.</li>
        </ul>
        <p>
          We keep these until you delete the link or ask us to delete your account. The name of a
          deleted link is kept for you or your club, so that nobody else can take it.
        </p>
        <p>
          Other officers of your club can see your name, when you joined and the invites you made.
          If you give a link to a club, they can also see the addresses it went to before. Anyone
          who opens an invite you made can see your name and the club&apos;s name.
        </p>
        <p>
          We don&apos;t show them your email address. But if you signed up without a name, the part
          of your address before the @ is used as your name.
        </p>
        <p>
          We never see your password. Sign-in is handled by Auth0, which keeps its own record of
          your account.
        </p>
      </LegalSection>

      <LegalSection id="public" title="What anyone can see">
        <p>
          Short links are public. Anyone who has one, or guesses its name, can open it and see where
          it goes. A club&apos;s page shows the club&apos;s name and the links its officers chose to
          list. Please don&apos;t put private details in a link&apos;s name or label.
        </p>
      </LegalSection>

      <LegalSection id="messages" title="If you send us a message">
        <p>
          We keep your name, your email address, what the message is about and the message itself,
          with your account if you&apos;re logged in. A copy is emailed to Devin. We use them to
          answer you and to look into reported links, and keep them until you ask us to delete them.
        </p>
      </LegalSection>

      <LegalSection id="cookies" title="Cookies">
        <p>
          One cookie keeps you logged in, for up to 14 days after you log in. Auth0 sets its own
          cookies on its sign-in page, and Cloudflare, which protects the site, may set one to tell
          people from bots. We use none for adverts or tracking.
        </p>
        <p>
          If you fill in the form before logging in, your browser remembers what you typed until
          you&apos;re back.
        </p>
      </LegalSection>

      <LegalSection id="services" title="Who helps us run the site">
        <p>These companies handle some of this information for us:</p>
        <ul>
          <li>Hetzner: the server that holds the site and its database;</li>
          <li>Cloudflare: passes visits on to the server and blocks attacks;</li>
          <li>Auth0: signing in;</li>
          <li>Resend: emailing us the messages sent through the contact form.</li>
        </ul>
        <p>
          They may handle it outside your country. We&apos;d only give it to anyone else if the law
          required it.
        </p>
      </LegalSection>

      <LegalSection id="deleting" title="Seeing, correcting or deleting your details">
        <p>
          Ask through the <Link to="/contact">contact form</Link> and we&apos;ll do it. Please use
          the email address of your account, so that we know it&apos;s you.
        </p>
        <p>When we delete an account:</p>
        <ul>
          <li>
            your name, email address, personal links, unused invites and messages to us are deleted,
            and so is your record with Auth0;
          </li>
          <li>links that belong to a club stay with the club, without your name;</li>
          <li>
            the names of your deleted links are kept, without your details, so that nobody else can
            take over a name that&apos;s still on a poster;
          </li>
          <li>copies in our backups are gone after about two weeks.</li>
        </ul>
        <p>
          If you aren&apos;t happy with our answer, you can complain to the privacy regulator where
          you live. In South Africa that&apos;s the{" "}
          <a href="https://inforegulator.org.za" rel="noreferrer" target="_blank">
            Information Regulator
          </a>
          .
        </p>
      </LegalSection>

      <LegalSection id="changes" title="Changes to this page">
        <p>
          If what we keep changes, we&apos;ll change this page and the date at the top. The rules
          for using the site are in the <Link to="/terms">Terms of Use</Link>.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
