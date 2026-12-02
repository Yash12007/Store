# Yash12007 Digital Store

Discover and purchase digital products from Yash12007. The store brings together software, developer utilities, and creative digital assets in one convenient catalog, with product details, screenshots, ratings, purchase options, and downloads.

**Browse the store:** [store.yash12007.com](https://store.yash12007.com)

## Shop with confidence

- Explore featured digital products and browse by platform.
- View product descriptions, specifications, screenshots, and videos.
- Find the right product with search, categories, and sorting.
- Read customer reviews and share your own rating.
- Access secure purchase and download links from each product page.
- Enjoy a responsive shopping experience with light and dark themes.

## Product links

Product details can be opened directly with a link such as:

```text
https://store.yash12007.com/?id=product_id
```

App listing details use:

```text
https://store.yash12007.com/?PID=app_id
```

## Store platform

The storefront is built with React and Vite. Product catalog data and reviews are provided by the shop service; product purchase, subscription, and download actions are configured per listing.

### Product data integration

`Apps/` and `contents/` at the project root remain integration-owned source data. The `public/Apps/`, `public/contents/`, and `public/store_ads.json` files are deployment copies that Vite publishes at matching paths. Keep these public copies synchronized with their integration-owned sources before building and deploying; do not move the source directories. Product `PaymentMethods` lists accepted methods for the selected checkout provider; the checkout itself remains the authority for regional availability and eligibility.

### Automatic sitemap

`npm run generate:sitemap` refreshes `public/sitemap.xml` and the project-root `sitemap.xml` from the live product API and `public/Apps/index.json`. The sitemap is also refreshed automatically before every Vite build, and the GitHub Actions workflow rebuilds the store daily as well as on pushes.

## Contact

For store support and business enquiries, visit [Yash12007.com](https://www.yash12007.com).
