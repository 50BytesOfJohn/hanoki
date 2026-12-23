import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { GithubIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";

import { DownloadButton } from "#/components/download-button";
import { Button } from "#/components/ui/button";
import { DISCORD, GITHUB, LICENSE_URL, RELEASES } from "#/lib/seo";
import { useCases, type UseCase } from "#/lib/use-cases";

/** Scroll-linked reveal, done with a native `animation-timeline: view()` in
 *  styles.css. Browsers without it simply render the content — unlike a JS
 *  reveal, nothing can leave the page stuck at opacity 0. `i` staggers
 *  siblings by nudging the animation range. */
export function Reveal({
  children,
  i = 0,
  className,
  as: Tag = "div",
}: {
  children: React.ReactNode;
  i?: number;
  className?: string;
  as?: "div" | "li" | "section";
}) {
  return (
    <Tag className={`reveal ${className ?? ""}`} style={{ "--i": i } as React.CSSProperties}>
      {children}
    </Tag>
  );
}

/** Anchor into a section of the home page. Hrefs stay absolute (`/#features`)
 *  so they're crawlable and work from any page; only when we're already on the
 *  target page do we take over the scroll, because the router's scroll
 *  restoration reacts to history changes and would yank the page back
 *  mid-scroll. */
export function JumpLink({
  href,
  className,
  children,
  ...rest
}: React.ComponentProps<"a"> & { href: string }) {
  return (
    <a
      {...rest}
      href={href}
      className={className}
      onClick={(e) => {
        const [path, hash] = href.split("#");
        if ((path || "/") !== window.location.pathname) return; // let the browser navigate
        const target = hash ? document.getElementById(hash) : document.body;
        if (!target) return;
        e.preventDefault();
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }}
    >
      {children}
    </a>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <Link to="/" className={`wordmark ${className ?? ""}`} aria-label="Hanoki home">
      <img src="/wordmark-dark-480.webp" alt="Hanoki" width={480} height={85} draggable={false} />
    </Link>
  );
}

export function Nav() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header id="top" className="site-nav" data-scrolled={scrolled}>
      <div aria-hidden className="nav-blur">
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
      </div>
      <div className="site-nav-bar">
        <Wordmark />
        <nav aria-label="Main">
          <JumpLink className="nav-link" href="/#features">
            What it's for
          </JumpLink>
          <JumpLink className="nav-link" href="/#models">
            Models
          </JumpLink>
          <JumpLink className="nav-link" href="/#faq">
            Questions
          </JumpLink>
        </nav>
        <div className="site-nav-actions">
          <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
            <a href={GITHUB} target="_blank" rel="noreferrer">
              <HugeiconsIcon icon={GithubIcon} />
              GitHub
            </a>
          </Button>
          <DownloadButton size="sm" />
        </div>
      </div>
    </header>
  );
}

type FooterLink =
  /** A route of this site — rendered with the router's `Link`. */
  | { label: string; to: "/" | "/download" | "/privacy" | UseCase["path"] }
  /** An anchor on the home page, or an off-site URL. */
  | { label: string; href: string };

const footerLinks: Array<{ title: string; links: Array<FooterLink> }> = [
  {
    title: "Product",
    links: [
      { label: "What it's for", href: "/#features" },
      { label: "Models", href: "/#models" },
      { label: "Questions", href: "/#faq" },
      { label: "Download Hanoki", to: "/download" },
    ],
  },
  {
    title: "Made for",
    links: useCases.map(({ label, path }) => ({ label, to: path })),
  },
  {
    title: "Project",
    links: [
      { label: "GitHub", href: GITHUB },
      { label: "Releases", href: RELEASES },
      { label: "Discord", href: DISCORD },
      { label: "Privacy", to: "/privacy" },
      { label: "Licence", href: LICENSE_URL },
    ],
  },
];

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="page-wrap grid gap-10 py-14 grid-cols-2 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="col-span-2 md:col-span-1">
          <Wordmark />
          <p className="mt-4 max-w-xs text-[0.92rem] leading-relaxed text-muted">
            A calm place to write and think with AI. Built in the open, one release at a time.
          </p>
        </div>
        {footerLinks.map((group) => (
          <nav key={group.title} aria-label={group.title}>
            <p className="text-[0.82rem] font-semibold text-faint">{group.title}</p>
            <ul className="mt-4 space-y-2.5 text-[0.92rem]">
              {group.links.map((link) => (
                <li key={link.label}>
                  {"to" in link ? (
                    <Link className="nav-link" to={link.to}>
                      {link.label}
                    </Link>
                  ) : link.href.startsWith("/") ? (
                    <JumpLink className="nav-link" href={link.href}>
                      {link.label}
                    </JumpLink>
                  ) : (
                    <a className="nav-link" href={link.href} target="_blank" rel="noreferrer">
                      {link.label}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="page-wrap flex flex-col items-center justify-between gap-2 border-t border-line py-6 text-[0.82rem] text-faint sm:flex-row">
        <p>MIT licensed · made with care</p>
        <p>hanoki.app</p>
      </div>
    </footer>
  );
}
