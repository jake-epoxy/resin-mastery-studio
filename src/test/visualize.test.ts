import { Jimp } from "jimp";
import { expect, it, vi } from "vitest";
import type { VercelRequest, VercelResponse } from "../../api/_types";
import { renderVisionPitch } from "../../api/visualize";

const edit = vi.hoisted(() => vi.fn());
vi.mock("openai", () => ({
  default: class {
    images = { edit };
  },
}));

it("uses a supported model for the owner image edit and returns the existing handoff format", async () => {
  const original = new Jimp({ width: 8, height: 8, color: 0xffffffff });
  const imageBase64 = (await original.getBuffer("image/png")).toString("base64");
  const req = {
    method: "POST",
    body: { imageBase64, coatingStyle: "solid-epoxy", colorDescription: "Gray", customNotes: "Preserve the doorway." },
  } as VercelRequest;
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
  edit.mockResolvedValueOnce({ data: [{ b64_json: imageBase64 }] });

  await renderVisionPitch(req, res as unknown as VercelResponse);

  expect(edit).toHaveBeenCalledWith(expect.objectContaining({
    model: "gpt-image-2.6-sunburst",
    quality: "medium",
    size: "1024x1024",
    n: 1,
    prompt: expect.stringContaining("Preserve the doorway."),
    image: expect.objectContaining({ name: "image.png", type: "image/png" }),
    mask: expect.objectContaining({ name: "mask.png", type: "image/png" }),
  }));
  expect(res.status).toHaveBeenCalledWith(200);
  expect(res.json).toHaveBeenCalledWith({ image: `data:image/png;base64,${imageBase64}` });
});
