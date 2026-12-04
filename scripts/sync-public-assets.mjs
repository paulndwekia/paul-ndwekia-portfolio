import { mkdir, cp, copyFile, rm } from "node:fs/promises";

const projectScreenshots = [
  "buzz-social-discovery.jpg",
  "fintel-market-intelligence.jpg",
  "gdp-research-dashboard.jpg",
  "kenya-financial-analytics.jpg",
  "kenya-investment-intelligence-dashboard.jpg",
  "kenya-yield-curve-risk-engine.jpg",
  "nkaulele-contractors-home-2026.jpg",
  "standpoint-yield-curve-nov-2026.jpg"
];

await mkdir("public", { recursive: true });
await rm("public/assets", { recursive: true, force: true });
await mkdir("public/assets/previews", { recursive: true });

for (const file of projectScreenshots) {
  await copyFile(`assets/previews/${file}`, `public/assets/previews/${file}`);
}
await copyFile("assets/campus-gallery.avif", "public/assets/campus-gallery.avif");

for (const folder of ["privacy", "terms", "security", ".well-known"]) {
  await cp(folder, `public/${folder}`, { recursive: true, force: true });
}
for (const file of ["favicon.svg", "robots.txt", "sitemap.xml"]) {
  await copyFile(file, `public/${file}`);
}

console.log(`Copied ${projectScreenshots.length} project screenshots, the campus gallery, legal pages and security files for the React build.`);
