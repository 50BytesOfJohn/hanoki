import { url } from "#/lib/seo";

import { plugins } from "./plugins";
import { categories, type Catalog } from "./schema";

/** The published catalog. Pictures get full addresses, because the app isn't on this site. */
export const catalog: Catalog = {
  version: 1,
  categories: [...categories],
  plugins: plugins.map((plugin) => ({
    ...plugin,
    icon: url(plugin.icon),
    images: plugin.images?.map((image) => ({ ...image, src: url(image.src) })),
  })),
};
