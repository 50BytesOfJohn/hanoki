import { describe, expect, it } from "vitest";
import type { ChatAttachment } from "@shared/chat/attachments";

import { getSupportNote } from "./composer-attachments";

const photo: ChatAttachment = { url: "a", mediaType: "image/png", filename: "river.png" };
const scan: ChatAttachment = {
  url: "b",
  mediaType: "application/pdf",
  filename: "scan.pdf",
  hasNoText: true,
};
const model = (images: boolean, pdf: boolean) => ({
  displayName: "Small Model",
  providerModelId: "small",
  fileSupport: { images, pdf },
});

describe("getSupportNote", () => {
  it("says what the model won't be able to read", () => {
    expect(getSupportNote([photo], model(false, false))).toContain(
      "Small Model can't see pictures",
    );
    expect(getSupportNote([scan], model(true, false))).toContain("“scan.pdf” has no text to read");
  });

  it("stays quiet otherwise", () => {
    expect(getSupportNote([photo, scan], model(true, true))).toBeNull();
    expect(getSupportNote([{ ...scan, hasNoText: undefined }], model(false, false))).toBeNull();
    expect(getSupportNote([photo], null)).toBeNull();
  });
});
