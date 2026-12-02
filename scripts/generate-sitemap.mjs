import fs from "node:fs/promises";

const SITE_URL = "https://store.yash12007.com";
const PRODUCT_API = "https://shop.yash12007.com/products";
const APPS_INDEX_PATH = new URL("../public/Apps/index.json", import.meta.url);
const OUTPUT_PATHS = [
  new URL("../public/sitemap.xml", import.meta.url),
  new URL("../sitemap.xml", import.meta.url),
];

function escapeXml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function readJson(url) {
  if (url.protocol === "file:") {
    return JSON.parse(await fs.readFile(url, "utf8"));
  }
  const response = await fetch(url, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`Request failed: ${response.status} ${response.statusText}`);
  return response.json();
}

async function generateSitemap() {
  const urls = new Map();
  urls.set(SITE_URL + "/", { changefreq: "daily", priority: "1.0" });

  try {
    const products = await readJson(PRODUCT_API);
    if (Array.isArray(products)) {
      for (const product of products) {
        if (product.instock !== "yes") continue;
        const id = product.ID || product.id;
        if (id == null || id === "") continue;
        const url = new URL("/", SITE_URL);
        url.searchParams.set("id", String(id));
        urls.set(url.toString(), { changefreq: "weekly", priority: "0.8" });
      }
    }
  } catch (error) {
    console.warn(`Could not fetch products for sitemap: ${error.message}`);
  }

  try {
    const apps = await readJson(APPS_INDEX_PATH);
    if (Array.isArray(apps)) {
      for (const app of apps) {
        if (!app?.id) continue;
        const url = new URL("/", SITE_URL);
        url.searchParams.set("PID", String(app.id));
        urls.set(url.toString(), { changefreq: "weekly", priority: "0.8" });
      }
    }
  } catch (error) {
    console.warn(`Could not read app index for sitemap: ${error.message}`);
  }

  const lastmod = new Date().toISOString().slice(0, 10);
  const entries = [...urls].map(([loc, options]) => `  <url>
    <loc>${escapeXml(loc)}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${options.changefreq}</changefreq>
    <priority>${options.priority}</priority>
  </url>`).join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries}
</urlset>
`;

  await Promise.all(OUTPUT_PATHS.map((path) => fs.writeFile(path, xml, "utf8")));
  console.log(`Updated sitemap with ${urls.size} URL(s).`);
}

await generateSitemap();
