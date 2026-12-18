import type { VercelRequest, VercelResponse } from './_types.js';
import OpenAI from 'openai';
import { Jimp } from 'jimp';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const OWNER_IMAGE_MODEL = "gpt-image-2.6-sunburst";

export default function handler(req: VercelRequest, res: VercelResponse) {
  return visualize(req, res, "gpt-image-1");
}

// The Vision Pitch route verifies owner access before calling this renderer.
export function renderVisionPitch(req: VercelRequest, res: VercelResponse) {
  return visualize(req, res, OWNER_IMAGE_MODEL, "medium");
}

async function visualize(req: VercelRequest, res: VercelResponse, model: string, quality?: "medium") {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { imageBase64, coatingStyle, colorDescription, customNotes } = req.body;

  if (!imageBase64) {
    return res.status(400).json({ error: 'Missing imageBase64' });
  }

  try {
    // Build a simple floor description
    const getFloorDesc = (style: string, color: string): string => {
      switch (style) {
        case 'marble-epoxy': return `${color} marble-look epoxy floor with realistic natural stone veining patterns, ultra high-gloss mirror finish that looks like real polished marble`;
        case 'flake-epoxy': return `${color} vinyl flake epoxy with thousands of tiny scattered paint chips under a high-gloss clear coat`;
        case 'metallic-epoxy': return `${color} metallic epoxy with swirling marbled patterns and mirror-like reflective finish`;
        case 'solid-epoxy': return `${color} solid color epoxy, perfectly smooth with ultra high-gloss finish`;
        case 'quartz-epoxy': return `${color} quartz broadcast epoxy with tiny colored sand crystals`;
        case 'polished-concrete': return `${color} polished concrete with exposed aggregate`;
        default: return `${color} glossy epoxy coating`;
      }
    };

    const floorDesc = coatingStyle === 'custom' ? colorDescription : getFloorDesc(coatingStyle, colorDescription);

    let prompt = `Replace ONLY the concrete floor/ground surface in this photo with ${floorDesc}. Keep everything else in the photo exactly the same - same walls, same sky, same landscape, same camera angle, same lighting. Only change the floor surface material.`;

    if (customNotes) {
      prompt += ` Additional instructions: ${customNotes}`;
    }

    const originalImage = await Jimp.read(Buffer.from(imageBase64, 'base64'));
    originalImage.cover({ w: 1024, h: 1024 });
    const originalBuffer = await originalImage.getBuffer("image/png");

    // Keep the floor area of the mask transparent to guide edits toward it.
    const mask = new Jimp({ width: 1024, height: 1024, color: 0x00000000 }); // Fully transparent
    mask.scan(0, 0, 1024, Math.floor(1024 * 0.6), function (x, y, idx) {
       // Fill top 60% with opaque white
       this.bitmap.data[idx] = 255;
       this.bitmap.data[idx + 1] = 255;
       this.bitmap.data[idx + 2] = 255;
       this.bitmap.data[idx + 3] = 255;
    });
    const maskBuffer = await mask.getBuffer("image/png");

    const response = await openai.images.edit({
      model,
      ...(quality ? { quality } : {}),
      image: new File([originalBuffer], "image.png", { type: "image/png" }),
      mask: new File([maskBuffer], "mask.png", { type: "image/png" }),
      prompt: prompt,
      n: 1,
      size: "1024x1024",
    });

    const url = response.data?.[0]?.url;
    const b64 = response.data?.[0]?.b64_json;
    if (!url && !b64) throw new Error("No image returned from OpenAI.");
    
    let resultBase64 = b64;
    
    if (!resultBase64 && url) {
      const resultRes = await fetch(url);
      const resultBuffer = await resultRes.arrayBuffer();
      resultBase64 = Buffer.from(resultBuffer).toString('base64');
    }

    res.status(200).json({ image: `data:image/png;base64,${resultBase64}` });

  } catch (error: any) {
    console.error('Error:', error?.message || error);
    res.status(500).json({
      error: error?.message?.includes('safety')
        ? 'Image blocked by safety filter. Try again.'
        : `Failed: ${error?.message || 'Unknown error'}`
    });
  }
}
