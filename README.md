# Store by Yash12007

This is a React/Vite storefront developed by [Yash12007](https://www.yash12007.com), designed to showcase and sell applications, tools, and utilities. The store features a clean, user-friendly interface that includes dynamic product details, purchase and download options, and a stock availability display.

## Run locally

```bash
npm install
npm run dev
```

Use Node.js 18.0 or newer. This project intentionally pins Vite 5.4.21 for compatibility with Node.js 18. Avoid `npm audit fix --force`: it can replace the pinned Vite version with a major release requiring a newer Node.js runtime.

Create a production build with `npm run build`; Vite writes the deployable site to `dist/`.

`Apps/` and `contents/` are integration-owned data directories. Keep the originals at the project root as the source of truth for the other server/GitHub API; do not move or edit them as part of the frontend build. Matching copies live in `public/Apps/`, `public/contents/`, and `public/store_ads.json`, and Vite copies these to the corresponding paths in `dist/` so the static site can serve `/Apps/<id>.json`, `/Apps/index.json`, `/contents/...`, and `/store_ads.json`. If the integration data changes, sync the public copies before building and deploying.

The root `index.html` is the Vite entry point. React source lives in `src/`, with the existing visual stylesheet retained at `styles.css`.

---

## 🚀 Features

- 📦 **Product Showcase**  
  View detailed descriptions, image carousels, and download/purchase options for each product.

- 🔗 **URL-Based Product Access**  
  Open a product window directly using a link like `?id=product_id`.

- 🎞️ **Bootstrap Carousel**  
  An interactive carousel displaying multiple product screenshots or images.

- 🛒 **Purchase and Download Buttons**  
  Separate actions for downloading and navigating to purchase/subscribe links.

- 📉 **Stock Display**  
  Clearly show if a product is in stock or out of stock with colour-coded status.

- ✅ **Responsive Design**  
  Mobile-friendly and responsive layout with Bootstrap 5.

---

## 🗃️ Files Overview

```bash
.
├── index.html           # Main HTML file containing store UI and scripts
├── https://shop.yash12007.com/products  # External product catalog endpoint
├── /assets              # Optional directory for images, icons, etc.
