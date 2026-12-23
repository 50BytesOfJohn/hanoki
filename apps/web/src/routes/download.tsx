import { Link, createFileRoute } from "@tanstack/react-router";
import { GithubIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";

import { DownloadButton } from "#/components/download-button";
import { Button } from "#/components/ui/button";
import { Footer, Nav, Reveal } from "#/components/site-chrome";
import { DISCORD, GITHUB, RELEASES, VERSION, jsonLd, pageGraph, seo, url } from "#/lib/seo";

const TITLE = "Download Hanoki for Mac and Linux — Free and Open Source";
const DESCRIPTION =
  "Download Hanoki, the free AI app for writing and everyday work, for Mac (Apple silicon) or Linux (.deb and .rpm). Open source, with no account needed.";

/** Kept as data so the page copy and the JSON-LD can never drift apart. */
const steps = [
  {
    name: "Download it",
    text: "On a Mac, press Download for Mac at the top of this page. You get a .dmg of roughly 130 MB.",
  },
  {
    name: "Drag Hanoki to Applications",
    text: "Open the disk image and drag the app into your Applications folder, then open it like any other. Hanoki is signed and notarized by Apple.",
  },
  {
    name: "Add a model provider",
    text: "In Settings, paste an API key for Anthropic, OpenAI, Google or OpenRouter, or point Hanoki at a local Ollama instance. Keys are encrypted by your operating system rather than written to a plaintext config file.",
  },
];

const specs = [
  ["Latest version", VERSION],
  ["Platform", "macOS on Apple silicon, Linux on x64"],
  ["Format", ".dmg, .deb or .rpm, about 130 MB on a Mac"],
  ["Price", "Free, MIT licence"],
  ["Account", "Not required"],
  ["Signing", "Signed and notarized on macOS"],
  ["Updates", "Automatic on a Mac, by hand on Linux"],
];

export const Route = createFileRoute("/download")({
  head: () => {
    const { meta, links } = seo({
      title: TITLE,
      description: DESCRIPTION,
      path: "/download",
      social: "Free, open-source, for Mac and Linux. No account, bring your own keys.",
    });
    return {
      meta,
      links,
      scripts: [
        jsonLd(
          pageGraph({
            path: "/download",
            name: "Download Hanoki",
            description: DESCRIPTION,
            breadcrumb: [{ name: "Download", path: "/download" }],
            extra: [
              {
                "@type": "HowTo",
                "@id": `${url("/download")}#install`,
                name: "How to install Hanoki on macOS",
                description:
                  "Install the macOS build of Hanoki and connect your first model provider.",
                totalTime: "PT5M",
                step: steps.map((s, i) => ({
                  "@type": "HowToStep",
                  position: i + 1,
                  name: s.name,
                  text: s.text,
                })),
                about: { "@id": `${url("/")}#app` },
              },
            ],
          }),
        ),
      ],
    };
  },
  component: Download,
});

function Download() {
  return (
    <div className="min-h-screen text-ink">
      <Nav />
      <main className="page-wrap pt-20 md:pt-24">
        <Reveal as="section" className="mx-auto max-w-3xl text-center">
          <p className="text-[0.82rem] font-medium text-faint">Version {VERSION}</p>
          <h1 className="mt-4 text-balance font-display text-[2.6rem] font-medium leading-[1.05] tracking-[-0.02em] sm:text-[3.2rem]">
            Download Hanoki
          </h1>
          <p className="mx-auto mt-6 max-w-[36rem] text-pretty text-[1.08rem] leading-relaxed text-muted">
            Free, open source, and local-first. No account, no subscription, no telemetry. You bring
            your own API keys, or run everything against a local model.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <DownloadButton />
            <Button size="lg" variant="outline" asChild>
              <a href={GITHUB} target="_blank" rel="noreferrer">
                <HugeiconsIcon icon={GithubIcon} />
                Build it from source
              </a>
            </Button>
          </div>
          <p className="mt-4 text-[0.85rem] text-faint">
            The arrow has the Linux packages and earlier versions.
          </p>
        </Reveal>

        <Reveal as="section" className="mx-auto mt-16 max-w-3xl">
          <h2 className="font-display text-[1.9rem] font-semibold leading-tight tracking-tight">
            Installing it
          </h2>
          <p className="mt-3 max-w-xl text-[1rem] leading-relaxed text-muted">
            Three steps, and then you can write.
          </p>
          <ol className="mt-8 space-y-4">
            {steps.map((step, i) => (
              <li key={step.name} className="card flex gap-5 p-6">
                <span
                  aria-hidden
                  className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-sage/15 font-display text-[1.05rem] font-semibold text-sage"
                >
                  {i + 1}
                </span>
                <div>
                  <h3 className="font-display text-[1.2rem] font-semibold tracking-tight">
                    {step.name}
                  </h3>
                  <p className="mt-2 text-pretty text-[0.97rem] leading-relaxed opacity-80">
                    {step.text}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </Reveal>

        <Reveal as="section" className="mx-auto mt-16 max-w-3xl">
          <h2 className="font-display text-[1.9rem] font-semibold leading-tight tracking-tight">
            What you're getting
          </h2>
          <dl className="spec-list mt-6">
            {specs.map(([k, v]) => (
              <div key={k} className="spec-row">
                <dt className="opacity-65">{k}</dt>
                <dd className="font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-6 text-[0.97rem] leading-relaxed text-muted">
            On a Mac, Hanoki asks GitHub for a new version while it is open, downloads it in the
            background and lets you choose when to restart. On Linux, come back here now and then,
            or follow the{" "}
            <a href={RELEASES} target="_blank" rel="noreferrer">
              releases on GitHub
            </a>
            . The rest is in <Link to="/privacy">what the app does and doesn't send</Link>.
          </p>
        </Reveal>

        <Reveal as="section" className="mx-auto mt-16 max-w-3xl pb-20">
          <h2 className="font-display text-[1.9rem] font-semibold leading-tight tracking-tight">
            Linux and Windows
          </h2>
          <p className="mt-3 text-[1rem] leading-relaxed text-muted">
            Each release has a .deb and an .rpm for Linux. There is no Windows build yet. The{" "}
            <a href={DISCORD} target="_blank" rel="noreferrer">
              Discord
            </a>{" "}
            is the fastest way to hear when there is one, and you can always build the{" "}
            <a href={GITHUB} target="_blank" rel="noreferrer">
              repository
            </a>{" "}
            yourself.
          </p>
          <p className="mt-8">
            <Link to="/" className="nav-link">
              ← Back to the home page
            </Link>
          </p>
        </Reveal>
      </main>
      <Footer />
    </div>
  );
}
