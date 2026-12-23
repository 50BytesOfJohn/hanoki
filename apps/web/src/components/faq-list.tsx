import { Reveal } from "#/components/site-chrome";
import { url } from "#/lib/seo";

type Question = { q: string; a: string };

export function FaqList({ items }: { items: ReadonlyArray<Question> }) {
  return (
    <Reveal i={1} className="faq">
      {items.map((item) => (
        <details key={item.q} name="faq">
          <summary>
            {item.q}
            <span className="faq-mark" aria-hidden />
          </summary>
          <p>{item.a}</p>
        </details>
      ))}
    </Reveal>
  );
}

/** The same questions for crawlers, so page and markup can't drift apart. */
export const faqNode = (path: string, items: ReadonlyArray<Question>) => ({
  "@type": "FAQPage",
  "@id": `${url(path)}#faq`,
  mainEntity: items.map(({ q, a }) => ({
    "@type": "Question",
    name: q,
    acceptedAnswer: { "@type": "Answer", text: a },
  })),
});
