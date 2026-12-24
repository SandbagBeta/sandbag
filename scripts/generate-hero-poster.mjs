import { chromium } from "playwright";
import sharp from "sharp";

const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 720, height: 540 } });
await page.goto("http://localhost:3000");

// Wait until the 3D hero is fully loaded (data-hero-state becomes "live")
await page.waitForSelector('[data-slot="hero-visual"][data-hero-state="live"]');

// Screenshot just the hero box, resize to the poster's 720x540 and
// quantize to a palette PNG so it stays under 60 KB
const shot = await page.locator('[data-slot="hero-visual"]').screenshot();
const { size } = await sharp(shot)
  .resize(720, 540)
  .png({ palette: true, colors: 96, compressionLevel: 9, quality: 85 })
  .toFile("public/hero-boulder.png");
await browser.close();

console.log(`Poster written to public/hero-boulder.png (${size} bytes)`);
if (size > 60 * 1024) {
  console.warn("Warning: poster exceeds 60 KB — reduce palette colors");
  process.exitCode = 1;
}
