import { createFileRoute } from "@tanstack/react-router";

import { UseCasePage, useCaseHead } from "#/components/use-case-page";
import { rolePlay } from "#/lib/use-cases";

export const Route = createFileRoute("/role-play")({
  head: () => useCaseHead(rolePlay),
  component: () => <UseCasePage page={rolePlay} />,
});
