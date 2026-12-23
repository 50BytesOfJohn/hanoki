import { useEffect, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { GithubIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";

import { AppWindow } from "#/components/app-window";
import { DownloadButton } from "#/components/download-button";
import { FaqList, faqNode } from "#/components/faq-list";
import { GrainScene } from "#/components/grain-scene";
import type { GrainShape } from "#/components/grain-shapes";
import { Landscape, type Evening } from "#/components/landscape";
import { MascotWalk } from "#/components/mascot";
import { Footer, Nav, Reveal } from "#/components/site-chrome";
import { Button } from "#/components/ui/button";
import type { UseCase } from "#/lib/use-cases";
import { DISCORD, GITHUB, jsonLd, pageGraph, seo } from "#/lib/seo";

const TITLE = "Hanoki — Calm AI App for Writing, Role-Play and Notes";
const DESCRIPTION =
  "A free, open-source AI desktop app for Mac and Linux. Write novels, role-play, keep a journal and ask anything, with any model. Your work stays on your computer.";
const SOCIAL_DESCRIPTION =
  "A calm desktop app for stories, role-play, notes and everyday work with any AI model.";

const faq = [
  {
    q: "What is Hanoki?",
    a: "Hanoki is a free, open-source desktop app for writing and everyday work with AI on Mac and Linux. It keeps chats, notes, journals and stories side by side in one library, works with models from Anthropic, OpenAI, Google and others, and saves everything on your own computer.",
  },
  {
    q: "Is Hanoki free?",
    a: "Yes. It's MIT-licensed, with no account and no subscription. You pay your model providers directly with your own API keys, or nothing at all if you run local models.",
  },
  {
    q: "What is it good for?",
    a: "Writing of any kind, role-play, journals and notes, planning, learning, and the everyday questions you'd ask an AI anyway. It isn't a coding tool, and it isn't trying to become one.",
  },
  {
    q: "Which models can I use?",
    a: "Anthropic, OpenAI, Google, OpenRouter, Groq, xAI, Mistral, DeepSeek, Together AI, Cohere and Hugging Face out of the box, plus local runtimes like Ollama and any OpenAI-compatible endpoint. You can change model in the middle of a conversation.",
  },
  {
    q: "Can I use it offline?",
    a: "Yes, with a local model. Run one through Ollama or another local runtime and your messages never leave your computer. Your notes and past chats open without a connection either way.",
  },
  {
    q: "Where does my writing live?",
    a: "In a database file on your own machine. API keys are encrypted by the operating system, which on a Mac means the Keychain. There is no Hanoki server. When you send a message, it goes straight to the provider you picked.",
  },
  {
    q: "Windows or Linux?",
    a: "Linux, yes: every release comes as a .deb and an .rpm. Windows, not yet. On a Mac you need Apple silicon.",
  },
  {
    q: "How does it update?",
    a: "On a Mac, Hanoki looks for a new version on GitHub, downloads it in the background and asks before it restarts. On Linux, download the new package here and install it over the old one.",
  },
];

export const Route = createFileRoute("/")({
  head: () => {
    const { meta, links } = seo({
      title: TITLE,
      description: DESCRIPTION,
      path: "/",
      social: SOCIAL_DESCRIPTION,
    });
    return {
      meta,
      links,
      scripts: [
        jsonLd(
          pageGraph({
            path: "/",
            name: TITLE,
            description: DESCRIPTION,
            extra: [faqNode("/", faq)],
          }),
        ),
      ],
    };
  },
  component: Home,
});

function Home() {
  return (
    <div className="min-h-screen">
      <Nav />
      <main>
        <Hero />
        <Opening />
        <Evenings />
        <Looks />
        <Details />
        <Ownership />
        <Faq />
        <Closing />
      </main>
      <Footer />
    </div>
  );
}

/* ------------------------------------------------------------------ hero */

const kinds = [
  { word: "novels", shape: "lighthouse" },
  { word: "adventures", shape: "inn" },
  { word: "journals", shape: "book" },
  { word: "recipes", shape: "pot" },
  { word: "big questions", shape: "night" },
] as const satisfies ReadonlyArray<{ word: string; shape: GrainShape }>;

const KIND_MS = 5200;

function Hero() {
  // Goes through every kind once and ends as the bush again. Picking a word stops the tour.
  const [step, setStep] = useState(-1);
  const [isTouring, setIsTouring] = useState(true);
  const shape = kinds[step]?.shape ?? "bush";

  useEffect(() => {
    if (!isTouring || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setTimeout(() => {
      const isLast = step + 1 >= kinds.length;
      setStep(isLast ? -1 : step + 1);
      if (isLast) setIsTouring(false);
    }, KIND_MS);
    return () => window.clearTimeout(timer);
  }, [step, isTouring]);

  const word = (index: number) => {
    const kind = kinds[index];
    if (!kind) return null;
    const show = () => {
      setIsTouring(false);
      setStep(index);
    };
    return (
      <button
        type="button"
        className="kind"
        aria-pressed={step === index}
        onClick={show}
        onPointerEnter={(event) => event.pointerType === "mouse" && show()}
      >
        {kind.word}
      </button>
    );
  };

  return (
    <section className="hero">
      <div className="hero-copy">
        <h1 className="rise">Good things grow in quiet places.</h1>
        <p className="rise lede" style={{ "--i": 1 } as React.CSSProperties}>
          Hanoki is a calm desktop app for {word(0)}, {word(1)}, {word(2)}, {word(3)} and {word(4)}.
          Everything you do with AI that isn't code.
        </p>
        <div className="rise actions" style={{ "--i": 2 } as React.CSSProperties}>
          <DownloadButton />
          <Button size="lg" variant="outline" asChild>
            <a href={GITHUB} target="_blank" rel="noreferrer">
              <HugeiconsIcon icon={GithubIcon} />
              Free and open source
            </a>
          </Button>
        </div>
      </div>
      <GrainScene shape={shape} />
      <AppWindow
        shot="hero"
        alt="Hanoki with a novel open: a library of stories, recipes and notes on the left, and a conversation about a character called Mara on the right"
        sizes="(min-width: 1240px) 1180px, (min-width: 641px) 94vw, 175vw"
        priority
        className="hero-window"
      />
    </section>
  );
}

/* --------------------------------------------------------------- opening */

function Opening() {
  return (
    <section className="page-wrap opening">
      <Reveal>
        <p>
          There are plenty of AI apps for writing code.{" "}
          <span>
            This one is for the chapter you're stuck on, the character who won't talk, the letter
            you keep putting off, and dinner for six on Saturday.
          </span>
        </p>
      </Reveal>
    </section>
  );
}

/* -------------------------------------------------------------- evenings */

const scenes: ReadonlyArray<{
  evening: Evening;
  shot: string;
  title: string;
  body: string;
  alt: string;
  more?: { to: UseCase["path"]; label: string };
}> = [
  {
    evening: "plum",
    shot: "novel",
    title: "Write the long thing",
    body: "Keep the chapter and the character sheet side by side. Talk a scene through, ask for it another way, and hold on to both versions until you know which one is right.",
    alt: "A chapter conversation next to a character sheet for Mara, who repairs old maps",
    more: { to: "/writing", label: "Writing fiction with Hanoki" },
  },
  {
    evening: "ember",
    shot: "roleplay",
    title: "Walk into a story",
    body: "Set the scene once, choose a model with a good voice, and push open the door. The inn, the badger and the river will still be there next week.",
    alt: "A role-play set in an inn, where a river has just been handed a pencil",
    more: { to: "/role-play", label: "Role-play with Hanoki" },
  },
  {
    evening: "moss",
    shot: "journal",
    title: "Keep a page for yourself",
    body: "Journals, documents and lists sit right beside your chats and can link to each other. Write on your own first, and ask for a hand when you want one.",
    alt: "A journal page called Small good things, with a line for each day of the week",
    more: { to: "/journal", label: "Journaling with Hanoki" },
  },
  {
    evening: "sea",
    shot: "learning",
    title: "Ask, just because",
    body: "Why the night sky is dark. Why the sourdough is flat. What to see in four slow days in Lisbon, and how to turn down an invitation kindly.",
    alt: "A conversation about why the night sky is dark",
  },
];

/** Four evenings, each rising over the last. Stacking is plain `position: sticky`. */
function Evenings() {
  return (
    <div id="features" className="evenings">
      {scenes.map(({ evening, shot, title, body, alt, more }) => (
        <section key={shot} className="evening">
          <Landscape evening={evening} />
          <div className="evening-body">
            <div className="evening-copy">
              <h2>{title}</h2>
              <p>{body}</p>
              {more && (
                <Link className="evening-more" to={more.to}>
                  {more.label}
                </Link>
              )}
            </div>
            <AppWindow
              shot={shot}
              alt={alt}
              sizes="(min-width: 1000px) 64vw, (min-width: 641px) 94vw, 165vw"
            />
          </div>
        </section>
      ))}
    </div>
  );
}

/* ----------------------------------------------------------------- looks */

const looks = [
  { id: "greenhouse", name: "Greenhouse", note: "Your own picture" },
  { id: "jellyfish", name: "Deep space", note: "Your own picture" },
  { id: "canyon", name: "Paper canyon", note: "Your own picture" },
  { id: "noodles", name: "Midnight noodles", note: "Your own picture" },
  { id: "glass", name: "Frosted glass", note: "Your desktop, softly" },
  { id: "ink", name: "Ink", note: "Nothing at all" },
] as const;

function Looks() {
  const [look, setLook] = useState<(typeof looks)[number]["id"]>("greenhouse");
  // Only fetch the other windows once somebody shows interest in them.
  const [isCurious, setIsCurious] = useState(false);

  return (
    <section className="looks">
      <div className="looks-body">
        <Reveal className="section-head">
          <h2>Make it look like yours</h2>
          <p>
            Put a picture you love behind your words. Hanoki takes its colours from it and keeps the
            text easy to read.
          </p>
        </Reveal>
        <div
          className="look-list"
          role="group"
          aria-label="Choose a look"
          onPointerEnter={() => setIsCurious(true)}
          onFocus={() => setIsCurious(true)}
        >
          {looks.map(({ id, name, note }) => (
            <button
              key={id}
              type="button"
              aria-pressed={look === id}
              onClick={() => {
                setIsCurious(true);
                setLook(id);
              }}
            >
              <img src={`/app/thumb-${id}.webp`} alt="" width={192} height={119} loading="lazy" />
              <span>
                {name}
                <small>{note}</small>
              </span>
            </button>
          ))}
        </div>
        <div className="look-stage">
          <MascotWalk />
          {looks.map(({ id, name }) =>
            id === look || isCurious ? (
              <AppWindow
                key={id}
                shot={`theme-${id}`}
                alt={id === look ? `Hanoki in the ${name} look` : ""}
                sizes="(min-width: 1000px) 70vw, 94vw"
                className="look"
                data-current={id === look}
              />
            ) : null,
          )}
        </div>
      </div>
    </section>
  );
}

/* --------------------------------------------------------------- details */

const providers = [
  "Anthropic",
  "OpenAI",
  "Google",
  "OpenRouter",
  "Groq",
  "xAI",
  "Mistral",
  "DeepSeek",
  "Together AI",
  "Cohere",
  "Hugging Face",
  "Ollama",
];

function Details() {
  return (
    <section id="models" className="page-wrap details">
      <Reveal className="detail detail-models">
        <div>
          <h2>Any model, one place</h2>
          <p>
            Bring your own keys, or run a model on your own machine. Pick a poet for the poem and a
            pedant for the edit, and swap them in the middle of a conversation.
          </p>
          <p className="providers">
            Works with {providers.join(", ")} and anything that speaks the OpenAI format.
          </p>
        </div>
        <img
          src="/app/models.webp"
          alt="The model picker, listing models from several providers"
          width={1400}
          height={875}
          loading="lazy"
          decoding="async"
        />
      </Reveal>
      <Reveal className="detail detail-map">
        <img
          src="/app/map.webp"
          alt="A map of a conversation where the first question has two different replies"
          width={1200}
          height={1081}
          loading="lazy"
          decoding="async"
        />
        <div>
          <h2>Nothing you liked gets lost</h2>
          <p>
            Ask for another version and the first one stays. The map shows every path a conversation
            has taken, so you can always walk back.
          </p>
        </div>
      </Reveal>
      <Reveal className="detail detail-workflow">
        <img
          src="/app/workflow.webp"
          alt="A workflow that drafts a reply, reviews it, then rewrites it"
          width={1800}
          height={512}
          loading="lazy"
          decoding="async"
        />
        <h2>Small routines for big drafts</h2>
        <p>
          Draw the steps you'd take anyway: draft, review, rewrite. Then send a message and let it
          go through all of them.
        </p>
      </Reveal>
    </section>
  );
}

/* ------------------------------------------------------------- ownership */

function Ownership() {
  return (
    <section className="page-wrap ownership">
      <Reveal>
        <h2>It's your writing. It stays with you.</h2>
        <p>
          There is no Hanoki account and no Hanoki server. Your chats and notes are a file on your
          computer, and messages go straight to the model you chose.{" "}
          <Link to="/privacy">Read exactly what is stored and sent</Link>.
        </p>
      </Reveal>
      <Reveal i={1}>
        <dl className="spec-list">
          {[
            ["Chats and notes", "A file on your computer"],
            ["API keys", "Encrypted by your system"],
            ["Account", "None"],
            ["Tracking", "None"],
            ["Price", "Free, MIT licence"],
          ].map(([k, v]) => (
            <div key={k} className="spec-row">
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </Reveal>
    </section>
  );
}

/* ------------------------------------------------------------------- faq */

function Faq() {
  return (
    <section id="faq" className="page-wrap questions">
      <Reveal>
        <h2>Before you download</h2>
        <p>
          Something missing? Ask on{" "}
          <a href={DISCORD} target="_blank" rel="noreferrer">
            Discord
          </a>
          .
        </p>
      </Reveal>
      <FaqList items={faq} />
    </section>
  );
}

/* --------------------------------------------------------------- closing */

function Closing() {
  return (
    <section className="closing">
      <Landscape evening="dusk" />
      <div className="closing-copy">
        <h2>Start with a blank page.</h2>
        <p>
          Hanoki is young, so expect a rough edge here and there. If you like watching things grow,
          this is a good time to arrive.
        </p>
        <div className="actions">
          <DownloadButton />
          <Button size="lg" variant="outline" asChild>
            <a href={DISCORD} target="_blank" rel="noreferrer">
              Join the Discord
            </a>
          </Button>
        </div>
      </div>
    </section>
  );
}
