import { BarChart3, CircleHelp, Link2, Printer, RefreshCw, Users } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { buttonVariants } from "../components/ui/button";
import { Card } from "../components/ui/card";

const FIRST_STEPS: { title: string; text: ReactNode }[] = [
  {
    title: "Make a link",
    text: (
      <>
        On the <Link to="/">home page</Link>, paste your long link, such as your Zoom invite. Then
        choose a short name that&apos;s easy to say, like <strong>sunrise-zoom</strong>.
      </>
    ),
  },
  {
    title: "Log in",
    text: "The first time you log in, you get an account. It's free, and what you typed is still there when you come back.",
  },
  {
    title: "Share it",
    text: "Copy the short link into WhatsApp, read it out at the meeting, or put its QR code on a poster.",
  },
  {
    title: "Set up your club",
    text: (
      <>
        Under <Link to="/clubs">Clubs</Link>, add your club and invite the other officers. The
        club&apos;s links then stay with the club, whoever is in office.
      </>
    ),
  },
];

const TOPICS: {
  id: string;
  icon: typeof Link2;
  title: string;
  questions: { q: string; a: ReactNode }[];
}[] = [
  {
    id: "links",
    icon: RefreshCw,
    title: "Changing a link",
    questions: [
      {
        q: "We have a new Zoom link. Do I need a new poster?",
        a: (
          <>
            No. On your <Link to="/dashboard">dashboard</Link>, choose <strong>Manage</strong> next
            to the link, then paste the new address under <strong>Change where it goes</strong>. The
            short link and its QR code stay the same.
          </>
        ),
      },
      {
        q: "Can I change a link's short name?",
        a: "No, because old posters would stop working. Make a new link with the name you want, and keep the old one for as long as people may still use it.",
      },
      {
        q: "What happens when I delete a link?",
        a: "It stops working straight away, on posters and QR codes too. We keep the name for you or your club, so nobody else can take it and you can use it again.",
      },
      {
        q: "How can someone check where a link goes?",
        a: "Add a plus sign to the end, like club-roles+. That shows the address without opening it.",
      },
    ],
  },
  {
    id: "printing",
    icon: Printer,
    title: "Posters and QR codes",
    questions: [
      {
        q: "Where do I find the QR code?",
        a: (
          <>
            Choose <strong>Manage</strong> next to the link on your dashboard, then download the
            code for your poster. Print the short link next to it, for people who&apos;d rather
            type.
          </>
        ),
      },
      {
        q: "Do capital letters matter?",
        a: "No, people can type the name either way. Dashes do matter: club-roles and clubroles are different links.",
      },
    ],
  },
  {
    id: "clubs",
    icon: Users,
    title: "Clubs and handing over",
    questions: [
      {
        q: "How do I add another officer?",
        a: (
          <>
            Open your club under <Link to="/clubs">Clubs</Link>, choose{" "}
            <strong>Invite an officer</strong> and send them the link. It works once, for 14 days,
            so make one for each person.
          </>
        ),
      },
      {
        q: "How do we hand over at the end of the term?",
        a: (
          <>
            Invite the new officer first. When their name appears under Officers, the old officer
            chooses <strong>Leave club</strong>. The links, posters and QR codes keep working
            throughout.
          </>
        ),
      },
      {
        q: "Can I take a club's link with me?",
        a: "Not once another officer has joined the club. From then on its links stay with it. A link you made for just yourself is yours, and you can give it to the club whenever you like.",
      },
      {
        q: "What is the club page?",
        a: "One address that lists the club links you choose, good for a social media bio. To add a link, open Manage and tick Show on the club page.",
      },
      {
        q: "The only officer has gone. What now?",
        a: (
          <>
            The links keep working. <Link to="/contact">Contact us</Link> with the name of the club,
            and we&apos;ll see how we can help.
          </>
        ),
      },
    ],
  },
  {
    id: "clicks",
    icon: BarChart3,
    title: "Clicks",
    questions: [
      {
        q: "What counts as a click?",
        a: "Each time someone opens the link, so one person can count more than once. The previews that WhatsApp and other apps make aren't counted.",
      },
      {
        q: "Can I see who clicked?",
        a: (
          <>
            No, only how many clicks, when, and whether they came from the QR code. See{" "}
            <Link to="/privacy">Privacy</Link>.
          </>
        ),
      },
    ],
  },
  {
    id: "problems",
    icon: CircleHelp,
    title: "When something goes wrong",
    questions: [
      {
        q: "The name I want is taken.",
        a: "Every name can be used once. Try adding your club's name, like sunrise-roles instead of club-roles.",
      },
      {
        q: "I logged in and my links are gone.",
        a: "You may have logged in a different way from last time. Log out, then log in the way you did when you made the links.",
      },
      {
        q: "A link looks suspicious.",
        a: (
          <>
            Don&apos;t open it. <Link to="/contact?topic=report">Report it</Link> and we&apos;ll
            look at it.
          </>
        ),
      },
    ],
  },
];

export default function Help() {
  return (
    <div className="[&_dd_a]:text-primary [&_li_a]:text-primary mx-auto w-full max-w-3xl px-4 py-10 [&_dd_a]:underline [&_li_a]:underline">
      <h1 className="text-3xl font-bold text-gray-900">Help</h1>
      <p className="mt-2 text-gray-600">
        Four steps to get your club going, then answers to common questions.
      </p>

      <Card className="mt-6 p-6">
        <h2 className="text-xl font-semibold text-gray-900">First steps</h2>
        <ol className="mt-4 space-y-4">
          {FIRST_STEPS.map(({ title, text }, i) => (
            <li key={title} className="flex gap-4">
              <span
                aria-hidden="true"
                className="bg-primary text-primary-foreground flex size-8 shrink-0 items-center justify-center rounded-full font-semibold"
              >
                {i + 1}
              </span>
              <div>
                <h3 className="font-semibold text-gray-900">{title}</h3>
                <p className="mt-0.5 leading-relaxed text-gray-700">{text}</p>
              </div>
            </li>
          ))}
        </ol>
        <Link to="/" className={buttonVariants({ className: "mt-6 gap-2" })}>
          <Link2 className="size-4" aria-hidden="true" />
          Make a link
        </Link>
      </Card>

      {TOPICS.map(({ id, icon: Icon, title, questions }) => (
        <section key={id} id={id} aria-labelledby={`${id}-heading`} className="mt-10 scroll-mt-20">
          <h2
            id={`${id}-heading`}
            className="flex items-center gap-2 text-xl font-semibold text-gray-900"
          >
            <Icon className="text-primary size-5" aria-hidden="true" />
            {title}
          </h2>
          <dl className="mt-3 space-y-5">
            {questions.map(({ q, a }) => (
              <div key={q}>
                <dt className="font-medium text-gray-900">{q}</dt>
                <dd className="mt-1 leading-relaxed text-gray-700">{a}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}

      <Card className="bg-accent mt-10 p-6">
        <h2 className="font-semibold text-gray-900">Still stuck?</h2>
        <p className="mt-1 text-gray-700">Send us a message and we&apos;ll help.</p>
        <Link
          to="/contact"
          className={buttonVariants({ variant: "outline", className: "mt-4 bg-white" })}
        >
          Contact us
        </Link>
      </Card>
    </div>
  );
}
