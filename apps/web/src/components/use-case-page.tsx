import { Link } from "@tanstack/react-router";

import { AppWindow } from "#/components/app-window";
import { DownloadButton } from "#/components/download-button";
import { FaqList, faqNode } from "#/components/faq-list";
import { Landscape } from "#/components/landscape";
import { Footer, Nav, Reveal } from "#/components/site-chrome";
import { jsonLd, pageGraph, seo } from "#/lib/seo";
import { useCases, type UseCase } from "#/lib/use-cases";

export function useCaseHead({ path, label, title, description, lede, faq }: UseCase) {
  return {
    ...seo({ title, description, path, social: lede }),
    scripts: [
      jsonLd(
        pageGraph({
          path,
          name: title,
          description,
          breadcrumb: [{ name: label, path }],
          extra: [faqNode(path, faq)],
        }),
      ),
    ],
  };
}

export function UseCasePage({ page }: { page: UseCase }) {
  const { picture } = page;
  const isWide = picture.width / picture.height > 2;
  return (
    <div className="min-h-screen">
      <Nav />
      <main>
        <section className="story-hero">
          <Landscape evening={page.evening} />
          <div className="evening-body">
            <div className="evening-copy">
              <h1 className="rise">{page.heading}</h1>
              <p className="rise" style={{ "--i": 1 } as React.CSSProperties}>
                {page.lede}
              </p>
              <div className="rise actions" style={{ "--i": 2 } as React.CSSProperties}>
                <DownloadButton />
              </div>
            </div>
            <AppWindow
              shot={page.shot}
              alt={page.alt}
              sizes="(min-width: 1000px) 64vw, (min-width: 641px) 94vw, 165vw"
              priority
            />
          </div>
        </section>

        <section className="story-body">
          <div className="page-wrap">
            <Reveal className="section-head">
              <h2>{page.partsHeading}</h2>
            </Reveal>
            <Reveal className="story-parts">
              {page.parts.map(({ title, body }) => (
                <div key={title}>
                  <h3>{title}</h3>
                  <p>{body}</p>
                </div>
              ))}
            </Reveal>
          </div>

          <Reveal className="page-wrap story-picture">
            <div>
              <h2>{picture.title}</h2>
              <p>{picture.body}</p>
            </div>
            <img
              src={picture.src}
              alt={picture.alt}
              width={picture.width}
              height={picture.height}
              data-wide={isWide}
              loading="lazy"
              decoding="async"
            />
          </Reveal>

          <div className="page-wrap story-starts">
            <Reveal className="section-head">
              <h2>{page.startHeading}</h2>
              <p>{page.startNote}</p>
            </Reveal>
            <Reveal>
              <ul>
                {page.starts.map(({ title, prompt }) => (
                  <li key={title}>
                    <h3>{title}</h3>
                    <p>{prompt}</p>
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>

          <div className="page-wrap questions">
            <Reveal>
              <h2>Good to know</h2>
              <p>
                The rest is in <Link to="/privacy">what Hanoki stores and sends</Link>.
              </p>
            </Reveal>
            <FaqList items={page.faq} />
          </div>
        </section>

        <section className="closing">
          <Landscape evening="dusk" />
          <div className="closing-copy">
            <h2>Start with a blank page.</h2>
            <p>Free, open source, for Mac and Linux. No account needed.</p>
            <div className="actions">
              <DownloadButton />
            </div>
            <nav className="story-more" aria-label="More things to do with Hanoki">
              {useCases
                .filter(({ path }) => path !== page.path)
                .map(({ path, label, teaser }) => (
                  <Link key={path} to={path}>
                    <span>{label}</span>
                    <small>{teaser}</small>
                  </Link>
                ))}
            </nav>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
