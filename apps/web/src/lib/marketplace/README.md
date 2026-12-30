# Marketplace registry

The list of things people can add to their agents in Hanoki. The app reads it from
`https://hanoki.app/api/marketplace/v1/catalog`.

This is about what an agent can use: MCP servers today, later skills and agent instructions.
Extensions that change the Hanoki app itself are a separate thing and don't belong here.

| File                       | What                                                        |
| -------------------------- | ----------------------------------------------------------- |
| `schema.ts`                | The shape of the catalog, and the rules for changing it     |
| `plugins.ts`               | The plugins, most popular first                             |
| `catalog.ts`               | What the route answers with                                 |
| `public/marketplace/<id>/` | Each plugin's `icon.webp` and, if it has one, `banner.webp` |

## How it fits together

A **plugin** is what a person sees and installs. Its **components** are what the install brings.
One plugin can bring several, so a service can later ship its MCP server together with a skill.

New kinds of component are new `type` values. Older copies of the app will meet types they don't
know, so a reader of the catalog has to:

- skip a component whose `type`, `transport` or `auth.type` it doesn't know;
- hide a plugin that has no component left;
- ignore fields it doesn't know.

## Adding a plugin

1. The server is remote, run by the company behind the service, and documented by them.
2. Add it to `plugins.ts`. Write the description yourself, in one plain sentence.
3. Save a square `icon.webp` (up to 256 px) and, if the service has one, a wide `banner.webp` (up to
   1200 px) in `public/marketplace/<id>/`. We host pictures ourselves so that looking through the
   marketplace doesn't tell other companies who is visiting.
4. Run `pnpm --filter @hanoki/web marketplace:check <id>` and `pnpm web:test`.

The check reads what a server publishes. It can't tell whether a company only lets in apps it has
approved, as Figma does, so sign in once from the app too.

Services that need a client ID made by hand (GitHub, Slack, Google, HubSpot, Asana, Zoom, Box) are
left out until Hanoki has one for them.
