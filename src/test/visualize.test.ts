import { Jimp } from "jimp";
import { expect, it, vi } from "vitest";
import type { VercelRequest, VercelResponse } from "../../api/_types";
import originalSimulator, { renderVisionPitch } from "../../api/visualize";

const edit = vi.hoisted(() => vi.fn());
vi.mock("openai", () => ({
  default: class {
    images = { edit };
  },
}));

async function render(result: string, handler = renderVisionPitch) {
  edit.mockClear();
  const original = new Jimp({ width: 8, height: 8, color: 0xffffffff });
  const imageBase64 = (await original.getBuffer("image/png")).toString("base64");
  const req = {
    method: "POST",
    body: { imageBase64, coatingStyle: "solid-epoxy", colorDescription: "Gray", customNotes: "Preserve the doorway." },
  } as VercelRequest;
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
  edit.mockResolvedValueOnce({ data: [{ b64_json: result }] });
  await handler(req, res as unknown as VercelResponse);
  expect(edit).toHaveBeenCalledTimes(1);
  return res;
}

async function mockFloor(floor: number, rows = 287) {
  const image = new Jimp({ width: 1024, height: 1024, color: 0xb6a790ff });
  image.scan(0, 1024 - rows, 1024, rows, function (x, y) {
    this.setPixelColor(floor, x, y);
  });
  return (await image.getBuffer("image/png")).toString("base64");
}

it("accepts charcoal floors and returns the existing owner handoff format", async () => {
  const imageBase64 = await mockFloor(0x101214ff);
  const res = await render(imageBase64);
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

it.each([0x000000ff, 0xffffff00])("blocks a 28 percent black or transparent cutoff without a paid retry (%i)", async color => {
  const res = await render(await mockFloor(color));
  expect(res.status).toHaveBeenCalledWith(422);
  expect(res.json).toHaveBeenCalledWith({ error: expect.stringContaining("Nothing was attached") });
});

it("rejects undecodable and undersized renders", async () => {
  const small = new Jimp({ width: 1024, height: 512, color: 0xb6a790ff });
  for (const result of ["YmFk", (await small.getBuffer("image/png")).toString("base64")]) {
    const res = await render(result);
    expect(res.status).toHaveBeenCalledWith(422);
  }
});

it("allows a narrow black edge", async () => {
  const res = await render(await mockFloor(0x000000ff, 15));
  expect(res.status).toHaveBeenCalledWith(200);
});

it("leaves the original simulator response untouched", async () => {
  const result = await mockFloor(0x000000ff);
  const res = await render(result, originalSimulator);
  expect(edit).toHaveBeenCalledWith(expect.objectContaining({ model: "gpt-image-1" }));
  expect(res.status).toHaveBeenCalledWith(200);
  expect(res.json).toHaveBeenCalledWith({ image: `data:image/png;base64,${result}` });
});
