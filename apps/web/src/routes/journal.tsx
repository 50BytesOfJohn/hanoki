import { createFileRoute } from "@tanstack/react-router";

import { UseCasePage, useCaseHead } from "#/components/use-case-page";
import { journal } from "#/lib/use-cases";

export const Route = createFileRoute("/journal")({
  head: () => useCaseHead(journal),
  component: () => <UseCasePage page={journal} />,
});
