import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import "../styles.css";
import {FallingLeaves } from 'falling-leaves/react';

const PRODUCT_API = "https://shop.yash12007.com/products";
const REVIEWS_API = "https://shop.yash12007.com/api/reviews";
const EVENTS_API_URL = "https://www.yash12007.com/app/events.json";
const APPS_INDEX_URL = "/Apps/index.json";
const BRAND_IMAGE = "https://www.yash12007.com/192x192.png";

function priceOf(product) {
  return product.Price || product.price || "Get Free";
}

function productId(product) {
  return product.ID || product.id;
}

function safeExternalUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

function summarizeRatings(values) {
  const ratings = values
    .map((value) => Number(value?.rating ?? value))
    .filter((rating) => Number.isFinite(rating) && rating >= 1 && rating <= 5);
  return ratings.length
    ? { average: ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length, count: ratings.length }
    : null;
}

function createSoftwareApplicationSchema(product, url, ratingSummary) {
  const amount = String(product.Price || product.price || "0");
  const schema = {
    "@type": "SoftwareApplication",
    name: product.Name,
    description: product.Description,
    url,
    applicationCategory: product.Type || product.type || "UtilitiesApplication",
    operatingSystem: "Windows, Android, Web",
    fileSize: product.Size || product.size || "42 MB",
    image: product.Image?.[0] || BRAND_IMAGE,
    offers: {
      "@type": "Offer",
      price: Number(amount.replace(/[^0-9.]/g, "")) || 0,
      priceCurrency: amount.includes("₹") ? "INR" : "USD",
      priceValidUntil: "2027-12-31",
      availability: "https://schema.org/InStock",
    },
    author: { "@type": "Organization", name: "Yash12007", url: "https://www.yash12007.com" },
  };
  if (ratingSummary) {
    schema.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: Number(ratingSummary.average.toFixed(1)),
      ratingCount: ratingSummary.count,
      reviewCount: ratingSummary.count,
      bestRating: 5,
      worstRating: 1,
    };
  }
  return schema;
}

function addJsonLdScript(id, schema) {
  const script = document.createElement("script");
  script.id = id;
  script.type = "application/ld+json";
  script.textContent = JSON.stringify(schema).replace(/</g, "\\u003c");
  document.head.appendChild(script);
  return () => script.remove();
}

async function shareProduct(product) {
  const id = productId(product);
  const url = new URL(window.location.href);
  url.search = `?id=${encodeURIComponent(id)}`;
  const shareData = {
    title: product.Name || "Yash12007 Store product",
    text: product.Description || `View ${product.Name || "this product"} at the Yash12007 Store.`,
    url: url.toString(),
  };
  if (typeof navigator.share === "function") {
    try {
      await navigator.share(shareData);
      return;
    } catch (error) {
      if (error?.name === "AbortError") return;
      // Fall through to a share-link fallback if the device share sheet fails.
    }
  }

  try {
    await navigator.clipboard.writeText(shareData.url);
    window.dispatchEvent(new CustomEvent("store-share-status", { detail: "Product link copied to clipboard." }));
  } catch {
    const input = document.createElement("textarea");
    input.value = shareData.url;
    input.setAttribute("readonly", "");
    input.style.position = "fixed";
    input.style.opacity = "0";
    document.body.appendChild(input);
    input.select();
    const copied = document.execCommand("copy");
    input.remove();
    window.dispatchEvent(new CustomEvent("store-share-status", { detail: copied ? "Product link copied to clipboard." : shareData.url }));
  }
}

function App() {
  const [products, setProducts] = useState([]);
  const [specialEvents, setSpecialEvents] = useState(null);
  const [specialEventsError, setSpecialEventsError] = useState(false);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState("featured");
  const [platform, setPlatform] = useState("all");
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("yash12007-store-theme") === "dark" ? "dark" : "light";
    } catch {
      return "light";
    }
  });
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [pidDetails, setPidDetails] = useState(null);
  const [banner, setBanner] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [productRatings, setProductRatings] = useState({});
  const [shareNotice, setShareNotice] = useState("");

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#111318" : "#f7f8fa");
    try { localStorage.setItem("yash12007-store-theme", theme); } catch { /* Theme remains active for this page. */ }
  }, [theme]);

  useEffect(() => {
    let active = true;
    fetch(PRODUCT_API).then((response) => {
      if (!response.ok) throw new Error("Catalog unavailable");
      return response.json();
    }).then((items) => {
      if (active && Array.isArray(items)) setProducts(items.filter((item) => item.instock === "yes"));
    }).catch(() => { if (active) setLoadError(true); });

    fetch("/store_ads.json").then((response) => response.ok ? response.json() : []).then((items) => {
      if (active && Array.isArray(items) && items.length) setBanner(items[0]);
    }).catch(() => {});

    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    fetch(EVENTS_API_URL).then((response) => {
      if (!response.ok) throw new Error(`Events request failed with status ${response.status}.`);
      return response.json();
    }).then((payload) => {
      if (!Array.isArray(payload?.events)) throw new Error("Events response has an invalid format.");
      if (active) setSpecialEvents(payload.events.filter((event) => event && typeof event.name === "string"));
    }).catch((error) => {
      if (active) {
        console.error("Error fetching special events:", error);
        setSpecialEvents([]);
        setSpecialEventsError(true);
      }
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    const ids = products.map((product) => String(productId(product) || "")).filter(Boolean);
    if (!ids.length) return () => { active = false; };

    Promise.all(ids.map((id) => fetch(`https://shop.yash12007.com/api/reviews?product_id=${encodeURIComponent(id)}`, { headers: { Accept: "application/json" }, cache: "no-store" })
      .then((response) => response.ok ? response.json() : null)
      .then((result) => {
        if (result?.status !== true || !Array.isArray(result.reviews) || !result.reviews.length) return null;
        const summary = summarizeRatings(result.reviews);
        return summary ? [id, summary] : null;
      }).catch(() => null)))
      .then((results) => {
        if (active) setProductRatings(Object.fromEntries(results.filter(Boolean)));
      });
    return () => { active = false; };
  }, [products]);

  useEffect(() => {
    const onShareStatus = (event) => {
      setShareNotice(event.detail || "");
      window.setTimeout(() => setShareNotice(""), 3500);
    };
    window.addEventListener("store-share-status", onShareStatus);
    return () => window.removeEventListener("store-share-status", onShareStatus);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("id");
    const pid = params.get("PID");
    if (id) {
      setSelectedProduct(products.find((product) => String(productId(product)) === id) || null);
      setPidDetails(null);
      return;
    }
    setSelectedProduct(null);
    if (!pid) {
      setPidDetails(null);
      return;
    }
    let active = true;
    fetch(`/Apps/${encodeURIComponent(pid)}.json`).then((response) => {
      if (!response.ok) throw new Error("App details unavailable");
      return response.json();
    }).then((details) => {
      if (!active) return;
      return fetch(APPS_INDEX_URL).then((response) => response.ok ? response.json() : []).then((apps) => {
        if (active) setPidDetails({ ...details, catalogEntry: Array.isArray(apps) ? apps.find((app) => app.id === details.id) : null });
      });
    }).catch(() => {});
    return () => { active = false; };
  }, [products]);

  useEffect(() => {
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      const id = params.get("id");
      const pid = params.get("PID");
      setSelectedProduct(id ? products.find((product) => String(productId(product)) === id) || null : null);
      setPidDetails(null);
      if (pid) {
        fetch(`/Apps/${encodeURIComponent(pid)}.json`).then((response) => response.ok ? response.json() : null).then((details) => {
          if (!details) return;
          return fetch(APPS_INDEX_URL).then((response) => response.ok ? response.json() : []).then((apps) => setPidDetails({ ...details, catalogEntry: Array.isArray(apps) ? apps.find((app) => app.id === details.id) : null }));
        }).catch(() => {});
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [products]);

  const visibleProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    let result = products.filter((product) => {
      const text = `${product.Name || ""} ${product.Description || ""}`.toLowerCase();
      const categoryText = text;
      const matchCategory = category === "all"
        || (category === "security" && /sera|antivirus|security|malware|virus/.test(categoryText))
        || (category === "productivity" && /metrica|workspace|utility|performance|manager/.test(categoryText))
        || (category === "creative" && !/sera|antivirus|security|malware|virus|metrica|workspace|utility|performance|manager/.test(categoryText));
      const platformValue = product.Platform || product.platform || product.platforms || product.OS || product.os || product.OperatingSystem || product.operatingSystem || "";
      const productPlatforms = (Array.isArray(platformValue) ? platformValue : [platformValue]).join(",").toLowerCase() || `${product.Name || ""} ${product.Description || ""} ${product.DN || ""} ${product.PPF || ""}`.toLowerCase();
      const platformAliases = { windows: ["windows", "win32", "win64"], android: ["android"], ios: ["ios", "iphone", "ipad"], macos: ["macos", "mac os", "mac os x", "darwin"], linux: ["linux", "ubuntu", "debian", "fedora"], web: ["web", "browser"] };
      const matchesPlatform = platform === "all" || (platformAliases[platform] || [platform]).some((alias) => productPlatforms.includes(alias));
      return (!query || text.includes(query)) && matchCategory && matchesPlatform;
    });
    if (sort === "name") result = [...result].sort((a, b) => (a.Name || "").localeCompare(b.Name || ""));
    if (sort === "price-low" || sort === "price-high") result = [...result].sort((a, b) => {
      const value = (product) => Number(String(priceOf(product)).replace(/[^0-9.]/g, "")) || 0;
      return sort === "price-low" ? value(a) - value(b) : value(b) - value(a);
    });
    return result;
  }, [products, search, category, sort, platform]);

  const hasPid = new URLSearchParams(window.location.search).has("PID");
  const hasProductId = new URLSearchParams(window.location.search).has("id");
  useEffect(() => {
    if (selectedProduct || pidDetails || hasPid || hasProductId) return undefined;
    const catalogUrl = "https://store.yash12007.com/";
    const schema = {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "WebSite",
          name: "Yash12007 Store",
          url: catalogUrl,
          publisher: { "@type": "Organization", name: "Yash12007", url: "https://www.yash12007.com" },
        },
        {
          "@type": "CollectionPage",
          name: "Yash12007 Store products",
          url: catalogUrl,
          mainEntity: {
            "@type": "ItemList",
            itemListElement: visibleProducts.map((product, index) => {
              const id = productId(product);
              const productUrl = new URL(catalogUrl);
              productUrl.searchParams.set("id", id);
              return {
                "@type": "ListItem",
                position: index + 1,
                item: createSoftwareApplicationSchema(product, productUrl.toString(), productRatings[String(id)]),
              };
            }),
          },
        },
      ],
    };
    return addJsonLdScript("yash12007CatalogJsonLdSchema", schema);
  }, [hasPid, hasProductId, pidDetails, productRatings, selectedProduct, visibleProducts]);

  function openProduct(product) {
    const id = productId(product);
    window.history.pushState({ appID: id }, "", `?id=${encodeURIComponent(id)}`);
    setPidDetails(null);
    setSelectedProduct(product);
    window.scrollTo(0, 0);
  }

  function closeDetails() {
    window.history.pushState({}, "", window.location.pathname);
    setSelectedProduct(null);
    setPidDetails(null);
  }

  return <>
    <FallingLeaves fullScreen />
    <div className="identity-node-tag-fixed trust-badge-fixed"><span className="status-dot" /> <span>Store ID:</span> <strong>MID-5587645429</strong></div>
    <header className="store-navbar">
      <a className="nav-branding" href="/"><img src={BRAND_IMAGE} alt="Yash12007" width="28" height="28" />Yash12007 Store</a>
      <label className="nav-search" htmlFor="storeSearch"><span aria-hidden="true">⌕</span><input id="storeSearch" type="search" placeholder="Search apps and tools" autoComplete="off" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
      <div className="nav-actions">
        <button className="theme-toggle" type="button" aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"} aria-pressed={theme === "dark"} title={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"} onClick={() => setTheme(theme === "dark" ? "light" : "dark")}><svg className="theme-toggle-icon" viewBox="0 0 24 24" aria-hidden="true">{theme === "dark" ? <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" /></> : <path d="M20.4 15.1A8.5 8.5 0 0 1 8.9 3.6 8.5 8.5 0 1 0 20.4 15.1Z" />}</svg><span className="theme-toggle-label">Theme</span></button>
        <a className="btn-publish" href="https://paradise.yash12007.com" target="_blank" rel="noreferrer">Publish</a>
      </div>
    </header>

    {selectedProduct ? <ProductDetails product={selectedProduct} onClose={closeDetails} /> : pidDetails ? <PidDetails details={pidDetails} onClose={closeDetails} /> : new URLSearchParams(window.location.search).has("PID") ? <section className="pid-detail-loading"><p>Loading app details…</p></section> : <>
    {banner && <div className="hero-banner-wrapper"><a className="hero-banner-frame" href={banner.click || banner.link_to_trigger_on_click_banner || undefined} target="_blank" rel="noreferrer" style={{ backgroundImage: `url("${banner.BannerImage || banner.heroImage || BRAND_IMAGE}")` }} aria-label="Featured announcement" /></div>}
    <section className="platform-filter" aria-label="Filter apps by platform">
      <span className="platform-filter-label">Browse by platform</span>
      <div className="platform-filter-options" role="group" aria-label="Choose an operating system">
        {[
          { id: "all", label: "All platforms", icon: <AllPlatformsIcon /> },
          { id: "windows", label: "Windows", icon: <WindowsIcon /> },
          { id: "android", label: "Android", icon: <AndroidIcon /> },
          { id: "ios", label: "iOS", icon: <AppleIcon /> },
          { id: "macos", label: "macOS", icon: <AppleIcon /> },
          { id: "linux", label: "Linux", icon: <LinuxIcon /> },
          { id: "web", label: "Web", icon: <WebIcon /> },
        ].map((item) => <button key={item.id} type="button" className={`platform-filter-button ${platform === item.id ? "active" : ""}`} aria-pressed={platform === item.id} onClick={() => setPlatform(item.id)}>{item.icon}<span>{item.label}</span></button>)}
      </div>
    </section>
      <main id="section">
        {specialEvents !== null && <section className="special-events-section" aria-labelledby="special-events-heading">
          <h2 id="special-events-heading">Special Events</h2>
          {specialEventsError
            ? <p className="special-events-status" role="status">Special events are temporarily unavailable.</p>
            : specialEvents.length
              ? <div className="special-events-grid">{specialEvents.map((event, index) => {
                const eventUrl = safeExternalUrl(event.link);
                const eventImageUrl = safeExternalUrl(event.data);
                return <article className="special-event-card" key={event.id || `${event.name}-${index}`}>
                  {eventImageUrl && <img className="special-event-image" src={eventImageUrl} alt={`${event.name} event artwork`} loading="lazy" decoding="async" />}
                  <span className="special-event-category">{event.category || "Special event"}</span>
                  <h3>{event.name}</h3>
                  {event.description && <p className="special-event-description">{event.description}</p>}
                  <div className="special-event-footer">
                    {event.price && <strong className="special-event-price">{event.price}</strong>}
                    {eventUrl && <a className="special-event-link" href={eventUrl} target="_blank" rel="noopener noreferrer">Explore event <span aria-hidden="true">↗</span></a>}
                  </div>
                </article>;
              })}</div>
              : <p className="special-events-status">No special events are available right now.</p>}
        </section>}
        <h2 style={{ margin: "20px auto" }}>Featured apps</h2>
        <div className="catalog-toolbar" aria-label="Catalog controls">
          <div className="category-tabs" role="tablist">{[["all", "All apps"], ["security", "Security"], ["productivity", "Productivity"], ["creative", "Creative"]].map(([value, label]) => <button key={value} className={`category-tab ${category === value ? "active" : ""}`} type="button" role="tab" aria-selected={category === value} onClick={() => setCategory(value)}>{label}</button>)}</div>
          <select className="catalog-sort" aria-label="Sort apps" value={sort} onChange={(event) => setSort(event.target.value)}><option value="featured">Sort: Featured</option><option value="price-low">Price: Low to high</option><option value="price-high">Price: High to low</option><option value="name">Name: A to Z</option></select>
        </div>
        <div className="catalog-meta"><span>Curated software</span><span><strong>{loadError ? "Catalog unavailable" : visibleProducts.length}</strong>{!loadError && ` ${visibleProducts.length === 1 ? "app" : "apps"}`}</span></div>
        <div id="viewer">{visibleProducts.map((product) => { const summary = productRatings[String(productId(product))]; return <article className="product-box-card" key={productId(product)} onClick={() => openProduct(product)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); openProduct(product); } }} role="button" tabIndex={0} aria-label={`View ${product.Name} details`}><img src={product.Image?.[0] || BRAND_IMAGE} title={`${product.Name} icon`} alt={`${product.Name} application icon`} loading="lazy" /><button type="button" className="product-card-share" aria-label={`Share ${product.Name}`} title={`Share ${product.Name}`} onClick={(event) => { event.stopPropagation(); event.preventDefault(); shareProduct(product); }}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.7 10.6 6.6-4.2m-6.6 7 6.6 4.2" /></svg></button><b>{product.Name}</b><span className="product-card-description" title={product.Description || ""}>{product.Description || ""}</span><span className="product-card-rating" aria-label={summary ? `${summary.average.toFixed(1)} out of 5 from ${summary.count} ratings` : "No ratings yet"}><strong>{summary ? summary.average.toFixed(1) : "—"}</strong><span className="product-rating-stars" aria-hidden="true">{[1, 2, 3, 4, 5].map((star) => <span key={star} className={summary && star <= Math.round(summary.average) ? "filled" : ""}>★</span>)}</span><span className="product-rating-count">({summary?.count || 0})</span></span><span className="product-delivery-time">Delivery time: 0-1 day</span><div className="box-card-price">{priceOf(product)}</div></article>; })}{!loadError && products.length > 0 && visibleProducts.length === 0 && <p className="empty-state">No apps match your search yet.</p>}</div>
        {shareNotice && <div className="store-share-status" role="status">{shareNotice.startsWith("http") ? <><span>Copy link:</span> <a href={shareNotice}>{shareNotice}</a></> : shareNotice}</div>}
      </main>
    </>}
    <Footer />
  </>;
}

function ProductDetails({ product, onClose }) {
  const [reviews, setReviews] = useState([]);
  const [reviewState, setReviewState] = useState("loading");
  const [reviewMessage, setReviewMessage] = useState("");
  const [reviewBusy, setReviewBusy] = useState(false);
  const [draftRating, setDraftRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [mediaIndex, setMediaIndex] = useState(0);
  const id = String(productId(product) || "");
  useEffect(() => {
    const controller = new AbortController();
    setReviewState("loading");
    fetch(`${REVIEWS_API}?product_id=${encodeURIComponent(id)}`, { headers: { Accept: "application/json" }, cache: "no-store", signal: controller.signal })
      .then((response) => response.json().then((data) => ({ response, data })))
      .then(({ response, data }) => { if (!response.ok || data.status !== true || !Array.isArray(data.reviews)) throw new Error("Unavailable"); setReviews(data.reviews); setReviewState("ready"); })
      .catch((error) => { if (error.name !== "AbortError") setReviewState("error"); });
    return () => controller.abort();
  }, [id]);

  const ratingSummary = useMemo(() => summarizeRatings(reviews), [reviews]);
  const rating = ratingSummary ? ratingSummary.average.toFixed(1) : "New";
  const images = Array.isArray(product.Image) ? product.Image : [];
  const mediaItems = [
    ...(product.YoutubeID || product.youtubeID || product.VideoID ? [{ type: "video", id: product.YoutubeID || product.youtubeID || product.VideoID, key: `video-${product.YoutubeID || product.youtubeID || product.VideoID}` }] : []),
    ...images.map((src, index) => ({ type: "image", src, key: `image-${index}-${src}` })),
  ];
  const install = product.PPF || "#";
  const paymentOptions = normalizePaymentOptions(product.PaymentMethods || product.paymentMethods || product.payment_methods || product.PaymentOptions || product.paymentOptions);
  const publisherName = product.Publisher?.Name || product.Publisher?.name || product.PublisherName || product.publisherName || "Yash12007";
  const publisherUrl = product.Publisher?.URL || product.Publisher?.Url || product.Publisher?.url || product.PublisherURL || product.publisherUrl || "https://www.yash12007.com";
  const publisherEmail = product.Publisher?.Email || product.Publisher?.email || product.PublisherEmail || product.publisherEmail || "info@yash12007.com";

  useEffect(() => {
    const schema = {
      "@context": "https://schema.org",
      ...createSoftwareApplicationSchema(product, window.location.href, ratingSummary),
    };
    return addJsonLdScript("yash12007JsonLdSchema", schema);
  }, [product, ratingSummary]);

  async function submitReview(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    const payload = { product_id: id, reviewer_name: String(data.get("reviewer_name")).trim(), rating: draftRating, title: String(data.get("title")).trim(), content: String(data.get("content")).trim() };
    if (!payload.rating) {
      setReviewMessage("Please select a star rating.");
      return;
    }
    setReviewBusy(true); setReviewMessage("");
    try {
      const response = await fetch(REVIEWS_API, { method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result.status !== true) throw new Error("Review could not be submitted");
      setReviews((previous) => [result.review || { ...payload, created_at: new Date().toISOString() }, ...previous]);
      form.reset(); setDraftRating(0); setHoverRating(0); setReviewMessage("Thank you. Your review was submitted successfully.");
    } catch { setReviewMessage("The review could not be submitted. Please try again."); }
    finally { setReviewBusy(false); }
  }

  return <section id="detailedContainer" className="product-details-page">
    <button className="detail-back" type="button" onClick={onClose}>← Back to store</button>
    <div className="detail-header-block product-detail-header">
      <div className="product-detail-identity"><img id="detailAppLogo" src={images[0] || BRAND_IMAGE} alt={`${product.Name} icon`} className="app-logo-large" /><div className="product-detail-title-group"><h1 className="detail-app-name">{product.Name}</h1><a className="product-developer-link" href={publisherUrl} target="_blank" rel="noreferrer">{publisherName}</a><a className="product-developer-email" href={`mailto:${publisherEmail}`}>{publisherEmail}</a></div></div>
      <div className="detail-header-info"><div className="detail-price-tag">{priceOf(product)}</div><p className="product-delivery-time product-detail-delivery">Delivery time: 0-1 day</p></div>
    </div>
    <div className="app-spec-meta-grid">{[["File Weight / Size", product.Size || product.size || "0 MB"], ["System Type", product.Type || product.type || "Native Executable"], ["QC Quality Check", product.QC || product.qc || "Passed Verified"], ["Security Protocol", product.Security || product.security || "Sera Secured"]].map(([label, value]) => <div className="spec-meta-item" key={label}><div className="spec-meta-label">{label}</div><div className="spec-meta-value">{value}</div></div>)}</div>
    <PaymentOptions options={paymentOptions} buyUrl={product.BuyURL || product.buyUrl || product.PPF || product.DN} price={priceOf(product)} />
    <p className="detail-short-description product-detail-description">{product.Description || "No short description available."}</p>
    {mediaItems.length > 0 && <MediaCarousel key={id} items={mediaItems} productName={product.Name || "Product"} index={mediaIndex} onIndexChange={setMediaIndex} />}
    <div className="product-long-description"><h2>Detailed Specifications Analysis</h2><p>{product.LongDescription || product.longDescription || product.Description || "No additional specifications available."}</p></div>
    <div className="publisher-profile-card"><img src={product.Publisher?.Avatar || product.Publisher?.avatar || BRAND_IMAGE} alt="Publisher" className="publisher-avatar" /><div className="publisher-info-box"><h3>{product.Publisher?.Name || product.Publisher?.name || "Yash12007 Systems Network"}</h3><p><a href={`mailto:${product.Publisher?.Email || product.Publisher?.email || "info@yash12007.com"}`}>{product.Publisher?.Email || product.Publisher?.email || "info@yash12007.com"}</a></p><p>Verified System Software Distribution</p></div></div>
    <section id="appReviewsContainer" aria-busy={reviewState === "loading"}><div className="review-section-header"><h2>Product reviews &amp; ratings</h2><p>Ratings and customer feedback for {product.Name}.</p></div>{reviewMessage && <p className={`review-status ${reviewMessage.startsWith("Thank you") ? "is-success" : "is-error"}`} role="status">{reviewMessage}</p>}{reviewState === "loading" ? <p className="review-loading">Loading product reviews...</p> : reviewState === "error" ? <p className="review-error">Reviews are temporarily unavailable.</p> : <><div className="review-summary"><strong className="review-average">{rating}</strong><div className="review-summary-copy"><span className="review-stars" aria-label={`${rating} average rating`}>★★★★★</span><small>{reviews.length ? `Based on ${reviews.length} ${reviews.length === 1 ? "review" : "reviews"}` : "No ratings submitted yet"}</small></div></div><div className="review-layout"><form className="product-review-form" onSubmit={submitReview}><h3>Write a review</h3><p>Share your experience with this product.</p><div className="review-form-grid"><label className="review-field"><span>Your name</span><input className="review-input" name="reviewer_name" maxLength="80" autoComplete="name" required /></label><fieldset className="review-field review-field-full review-rating-field"><legend>Your rating</legend><div className="interactive-rating" role="radiogroup" aria-label="Choose a rating from 1 to 5 stars" onMouseLeave={() => setHoverRating(0)}>{[1, 2, 3, 4, 5].map((value) => <button key={value} type="button" className={`rating-star ${value <= (hoverRating || draftRating) ? "selected" : ""}`} role="radio" aria-checked={draftRating === value} aria-label={`${value} ${value === 1 ? "star" : "stars"}`} onMouseEnter={() => setHoverRating(value)} onFocus={() => setHoverRating(value)} onBlur={() => setHoverRating(0)} onClick={() => setDraftRating(value)}>★</button>)}</div><span className="rating-hint">{draftRating ? `${draftRating} out of 5 stars` : "Select a star rating"}</span></fieldset><label className="review-field review-field-full"><span>Review title (optional)</span><input className="review-input" name="title" maxLength="120" /></label><label className="review-field review-field-full"><span>Your review</span><textarea className="review-input" name="content" maxLength="2000" required /></label></div><button className="review-submit" type="submit" disabled={reviewBusy}>{reviewBusy ? "Submitting..." : "Submit review"}</button></form><div className="review-list" role="list">{reviews.length ? reviews.map((review, index) => <article className="review-item" role="listitem" key={review.review_id || review.id || index}><div className="review-item-header"><div className="review-item-author"><strong>{review.reviewer_name || review.author || "Customer"}</strong>{review.created_at && <span className="review-date">{new Date(review.created_at).toLocaleDateString()}</span>}</div><span className="review-stars">{"★".repeat(Math.max(0, Math.min(5, Number(review.rating) || 0)))}{"☆".repeat(5 - Math.max(0, Math.min(5, Number(review.rating) || 0)))}</span></div>{review.title && <h3>{review.title}</h3>}<p>{review.content || review.comment || review.text || "No written comment was provided."}</p></article>) : <p className="review-empty">Be the first to share a rating and written review for this product.</p>}</div></div></>}</section>
  </section>;
}

function normalizePaymentOptions(value) {
  if (Array.isArray(value)) return value.map((option) => typeof option === "string" ? { name: option } : option).filter(Boolean);
  if (typeof value === "string" && value.trim()) return value.split(/[,;]+/).map((name) => ({ name: name.trim() })).filter((option) => option.name);
  return [];
}

function PaymentOptions({ options, buyUrl, price }) {
  return <div className="payment-options-card">
    <h2>Accepted payment methods</h2>
    <div className="payment-methods-list">{options.map((option, index) => <div className="payment-method" key={`${option.name || option.provider || "method"}-${index}`}><span className="payment-method-check" aria-hidden="true">✓</span><span className="payment-option-copy"><strong>{option.name || option.provider || "Payment method"}</strong>{(option.description || option.details) && <small>{option.description || option.details}</small>}</span>{option.logo && <img className="payment-option-logo" src={option.logo} alt="" />}</div>)}</div>
    <div className="payment-options-footer"><strong>{price}</strong><a className="action-install-anchor payment-buy-button" href={buyUrl || "#"} target="_blank" rel="noreferrer">Buy now</a></div>
  </div>;
}

function MediaCarousel({ items, productName, index, onIndexChange }) {
  const current = Math.min(index, items.length - 1);
  const item = items[current];
  const move = (direction) => onIndexChange((current + direction + items.length) % items.length);
  return <section className="product-media-carousel" aria-label={`${productName} media`}>
    <div className="product-media-stage">
      {item.type === "video"
        ? <iframe title={`${productName} demo video`} src={`https://www.youtube.com/embed/${encodeURIComponent(item.id)}`} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen />
        : <img src={item.src} alt={`${productName} screenshot ${current + 1}`} onLoad={(event) => { const image = event.currentTarget; image.parentElement.style.setProperty("--media-ratio", `${image.naturalWidth} / ${image.naturalHeight}`); }} />}
    </div>
    {items.length > 1 && <div className="product-media-controls">
      <button type="button" className="media-arrow" aria-label="Previous media" onClick={() => move(-1)}>‹</button>
      <div className="media-dots" role="tablist" aria-label="Choose media">{items.map((media, itemIndex) => <button key={media.key} type="button" className={`media-dot ${itemIndex === current ? "active" : ""}`} aria-label={`Show media ${itemIndex + 1}`} aria-selected={itemIndex === current} onClick={() => onIndexChange(itemIndex)} />)}</div>
      <span className="media-position">{current + 1} / {items.length}</span>
      <button type="button" className="media-arrow" aria-label="Next media" onClick={() => move(1)}>›</button>
    </div>}
  </section>;
}

function PidDetails({ details, onClose }) {
  const app = details.catalogEntry || {};
  const scan = details.scan || {};
  const checks = scan.checks || {};
  const [shareMessage, setShareMessage] = useState("");

  async function shareCurrentApp() {
    const shareData = {
      title: details.Name || app.Name || "App",
      text: `Take a look at ${details.description || details.Description || app.Name || "this app"}`,
      url: window.location.href,
    };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
        setShareMessage("Shared successfully.");
        return;
      }
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareData.url);
        setShareMessage("Link copied to clipboard.");
        return;
      }
      const input = document.createElement("textarea");
      input.value = shareData.url;
      input.setAttribute("readonly", "");
      input.style.position = "fixed";
      input.style.opacity = "0";
      document.body.appendChild(input);
      input.select();
      const copied = document.execCommand("copy");
      input.remove();
      setShareMessage(copied ? "Link copied to clipboard." : "Copy this page link from your browser's address bar.");
    } catch (error) {
      if (error?.name === "AbortError") return;
      setShareMessage("Could not share automatically. Copy this page link from your browser's address bar.");
    }
  }

  return <section id="PDADetailsContainer" className="pid-detail-enhanced">
    <button className="pid-detail-close" type="button" onClick={onClose}>Close</button>
    <div className="pid-detail-hero"><img src={app.logoURL || details.PublisherLogo || BRAND_IMAGE} alt={details.Name || app.Name || "App"} /><div><b>{details.Name || app.Name}</b><p>{details.description || details.Description || ""}</p><i>In-app purchase • ${app.price ?? "0"}</i></div></div>
    <div className="pid-detail-actions"><a className="action-install-anchor" href={details.DN || "#"} target="_blank" rel="noreferrer">Download Now</a><button type="button" onClick={shareCurrentApp}>Share</button></div><PaymentOptions options={normalizePaymentOptions(details.PaymentMethods || app.PaymentMethods)} buyUrl={details.PPF || details.DN} price={`$${app.price ?? "0"}`} />{shareMessage && <p className="share-status" role="status">{shareMessage}</p>}
    <b>Scan Results:</b><div className="pid-detail-scan">{[["Check", scan.safe ?? "N/A"], ["Score", scan.score == null ? "N/A" : `${scan.score}%`], ["HTTPS", checks.https ?? "N/A"], ["Reachable", checks.reachable ?? "N/A"], ["<500MB", checks.sizeValid ?? "N/A"]].map(([label, value]) => <div key={label}><b>{label}</b><p>{String(value)}</p></div>)}</div>
    <p>Published on: {details.createdAt ? new Date(details.createdAt).toLocaleString() : "N/A"}</p><b>Publisher:</b><div className="pid-detail-publisher"><img src={details.PublisherLogo || BRAND_IMAGE} alt="" /><div><b>{details.Publisher || "Yash12007"}</b><p>Email: <a href={`mailto:${details.PublisherEmail || "info@yash12007.com"}`}>{details.PublisherEmail || "info@yash12007.com"}</a></p></div></div>
  </section>;
}

function Footer() {
  const columns = [["Store", ["Home|/", "About|https://www.yash12007.com/Max/#about", "Services|https://www.yash12007.com/Max/#services", "Contact|https://www.yash12007.com/Max/contact"]], ["Resources", ["Blog|https://blog.yash12007.com", "Medium|https://medium.com/@Yash12007", "GitHub|https://www.github.com/Yash12007", "Q&A|https://yash12007ofc.quora.com"]], ["Legal", ["Terms & Conditions|https://www.yash12007.com/Max/#terms-conditions", "Privacy Policy|https://www.yash12007.com/Max/#privacy-policy", "Sitemap|https://www.yash12007.com/sitemap.xml", "Shipping Policy|https://www.yash12007.com/shipping-policy", "Returns & Refunds|https://www.yash12007.com/return-policy"]], ["Our products", ["Sera Antivirus|https://www.yash12007.com/Sera", "NovaStream|https://www.yash12007.com/NovaStream", "Nexus|https://www.yash12007.com/Nexus", "Nexus Beta|https://www.yash12007.com/Nexus/beta", "Alice AI|https://github.com/Yash12007/Alice_AI/blob/main/README.md"]]];
  return <footer><div className="footer-top"><div className="footer-brand"><img src={BRAND_IMAGE} alt="" width="32" height="32" /><div><b>Yash12007 Store</b><p>Software and tools for work, creativity, and security.</p></div></div><a href="https://github.com/sponsors/yash12007-com/" target="_blank" rel="noreferrer" className="btn btn-primary btn-sm">Support us</a></div><div className="footer-grid-wrapper">{columns.map(([title, links]) => <div className="footer-link-col-tree" key={title}><b>{title}</b>{links.map((entry) => { const [label, href] = entry.split("|"); return <a key={label} href={href}>{label}</a>; })}</div>)}</div><div className="footer-copyright">© 2026 Yash12007. All rights reserved.</div></footer>;
}

function AllPlatformsIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h6v6H4zM14 5h6v6h-6zM4 15h6v6H4zM14 15h6v6h-6z" /></svg>;
}

function WindowsIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 5.2 10.3 4v7.5H2zm9.4-1.35L22 2.3v9.2H11.4zM2 12.5h8.3V20L2 18.8zm9.4 0H22v9.2l-10.6-1.55z" /></svg>;
}

function AndroidIcon() {
  return <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M1,18q0.25-2.63 1.6-4.78t3.48-3.5L4.15,6.5Q3.93,6.15 4.04,5.75T4.5,5.15Q4.85,4.93 5.25,5.02q0.4,0.1 0.6,0.45l2,3.33Q8.8,8.4 9.84,8.2T12,8t2.16,0.2t1.99,0.6l2-3.33q0.2-0.35 0.6-0.45q0.4-0.1 0.75,0.13q0.35,0.2 0.45,0.6T19.85,6.5L17.93,9.73q2.13,1.35 3.48,3.5T23,18H1Zm17.01-3.79q0.04-0.44-0.24-0.86T17.1,12.8t-0.73,0.1Q16.05,13.13 16,13.55q-0.05,0.43 0.23,0.85q0.27,0.43 0.69,0.56t0.74-0.09t0.36-0.66ZM7.1,14.95q0.4-0.13 0.67-0.55q0.28-0.42 0.24-0.86T7.65,12.88T6.91,12.79T6.23,13.35Q5.95,13.77 6,14.2t0.38,0.65t0.73,0.1Z"/></svg>
}

function AppleIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16.7 12.8c0-2.2 1.8-3.2 1.9-3.3a4.1 4.1 0 0 0-3.2-1.7c-1.3-.1-2.5.8-3.1.8s-1.6-.8-2.7-.8a4.2 4.2 0 0 0-3.5 2.1c-1.5 2.6-.4 6.4 1.1 8.5.7 1 1.5 2.1 2.6 2.1 1 0 1.4-.7 2.7-.7s1.7.7 2.8.7 1.8-1 2.5-2.1a9 9 0 0 0 1.1-2.2 3.8 3.8 0 0 1-2.2-3.4ZM14.6 6.4a4 4 0 0 0 1-2.9 4.1 4.1 0 0 0-2.7 1.4 3.8 3.8 0 0 0-1 2.8 3.4 3.4 0 0 0 2.7-1.3Z" /></svg>;
}

function LinuxIcon() {
  return <svg xmlns="http://www.w3.org/2000/svg" className="bi bi-tux" viewBox="0 0 16 16"><path d="M8.996 4.497c.104-.076.1-.168.186-.158s.022.102-.098.207c-.12.104-.308.243-.46.323-.291.152-.631.336-.993.336s-.647-.167-.853-.33c-.102-.082-.186-.162-.248-.221-.11-.086-.096-.207-.052-.204.075.01.087.109.134.153.064.06.144.137.241.214.195.154.454.304.778.304s.702-.19.932-.32c.13-.073.297-.204.433-.304M7.34 3.781c.055-.02.123-.031.174-.003.011.006.024.021.02.034-.012.038-.074.032-.11.05-.032.017-.057.052-.093.054-.034 0-.086-.012-.09-.046-.007-.044.058-.072.1-.089m.581-.003c.05-.028.119-.018.173.003.041.017.106.045.1.09-.004.033-.057.046-.09.045-.036-.002-.062-.037-.093-.053-.036-.019-.098-.013-.11-.051-.004-.013.008-.028.02-.034"/><path fillRule="evenodd" d="M8.446.019c2.521.003 2.38 2.66 2.364 4.093-.01.939.509 1.574 1.04 2.244.474.56 1.095 1.38 1.45 2.32.29.765.402 1.613.115 2.465a.8.8 0 0 1 .254.152l.001.002c.207.175.271.447.329.698.058.252.112.488.224.615.344.382.494.667.48.922-.015.254-.203.43-.435.57-.465.28-1.164.491-1.586 1.002-.443.527-.99.83-1.505.871a1.25 1.25 0 0 1-1.256-.716v-.001a1 1 0 0 1-.078-.21c-.67.038-1.252-.165-1.718-.128-.687.038-1.116.204-1.506.206-.151.331-.445.547-.808.63-.5.114-1.126 0-1.743-.324-.577-.306-1.31-.278-1.85-.39-.27-.057-.51-.157-.626-.384-.116-.226-.095-.538.07-.988.051-.16.012-.398-.026-.648a2.5 2.5 0 0 1-.037-.369c0-.133.022-.265.087-.386v-.002c.14-.266.368-.377.577-.451s.397-.125.53-.258c.143-.15.27-.374.443-.56q.036-.037.073-.07c-.081-.538.007-1.105.192-1.662.393-1.18 1.223-2.314 1.811-3.014.502-.713.65-1.287.701-2.016.042-.997-.705-3.974 2.112-4.2q.168-.015.321-.013m2.596 10.866-.03.016c-.223.121-.348.337-.427.656-.08.32-.107.733-.13 1.206v.001c-.023.37-.192.824-.31 1.267s-.176.862-.036 1.128v.002c.226.452.608.636 1.051.601s.947-.304 1.36-.795c.474-.576 1.218-.796 1.638-1.05.21-.126.324-.242.333-.4.009-.157-.097-.403-.425-.767-.17-.192-.217-.462-.274-.71-.056-.247-.122-.468-.26-.585l-.001-.001c-.18-.157-.356-.17-.565-.164q-.069.001-.14.005c-.239.275-.805.612-1.197.508-.359-.09-.562-.508-.587-.918m-7.204.03H3.83c-.189.002-.314.09-.44.225-.149.158-.276.382-.445.56v.002h-.002c-.183.184-.414.239-.61.31-.195.069-.353.143-.46.35v.002c-.085.155-.066.378-.029.624.038.245.096.507.018.746v.002l-.001.002c-.157.427-.155.678-.082.822.074.143.235.22.48.272.493.103 1.26.069 1.906.41.583.305 1.168.404 1.598.305.431-.098.712-.369.75-.867v-.002c.029-.292-.195-.673-.485-1.052-.29-.38-.633-.752-.795-1.09v-.002l-.61-1.11c-.21-.286-.43-.462-.68-.5a1 1 0 0 0-.106-.008M9.584 4.85c-.14.2-.386.37-.695.467-.147.048-.302.17-.495.28a1.3 1.3 0 0 1-.74.19.97.97 0 0 1-.582-.227c-.14-.113-.25-.237-.394-.322a3 3 0 0 1-.192-.126c-.063 1.179-.85 2.658-1.226 3.511a5.4 5.4 0 0 0-.43 1.917c-.68-.906-.184-2.066.081-2.568.297-.55.343-.701.27-.649-.266.436-.685 1.13-.848 1.844-.085.372-.1.749.01 1.097.11.349.345.67.766.931.573.351.963.703 1.193 1.015s.302.584.23.777a.4.4 0 0 1-.212.22.7.7 0 0 1-.307.056l.184.235c.094.124.186.249.266.375 1.179.805 2.567.496 3.568-.218.1-.342.197-.664.212-.903.024-.474.05-.896.136-1.245s.244-.634.53-.791a1 1 0 0 1 .138-.061q.005-.045.013-.087c.082-.546.569-.572 1.18-.303.588.266.81.499.71.814h.13c.122-.398-.133-.69-.822-1.025l-.137-.06a2.35 2.35 0 0 0-.012-1.113c-.188-.79-.704-1.49-1.098-1.838-.072-.003-.065.06.081.203.363.333 1.156 1.532.727 2.644a1.2 1.2 0 0 0-.342-.043c-.164-.907-.543-1.66-.735-2.014-.359-.668-.918-2.036-1.158-2.983M7.72 3.503a1 1 0 0 0-.312.053c-.268.093-.447.286-.559.391-.022.021-.05.04-.119.091s-.172.126-.321.238q-.198.151-.13.38c.046.15.192.325.459.476.166.098.28.23.41.334a1 1 0 0 0 .215.133.9.9 0 0 0 .298.066c.282.017.49-.068.673-.173s.34-.233.518-.29c.365-.115.627-.345.709-.564a.37.37 0 0 0-.01-.309c-.048-.096-.148-.187-.318-.257h-.001c-.354-.151-.507-.162-.705-.29-.321-.207-.587-.28-.807-.279m-.89-1.122h-.025a.4.4 0 0 0-.278.135.76.76 0 0 0-.191.334 1.2 1.2 0 0 0-.051.445v.001c.01.162.041.299.102.436.05.116.109.204.183.274l.089-.065.117-.09-.023-.018a.4.4 0 0 1-.11-.161.7.7 0 0 1-.054-.22v-.01a.7.7 0 0 1 .014-.234.4.4 0 0 1 .08-.179q.056-.069.126-.073h.013a.18.18 0 0 1 .123.05c.045.04.08.09.11.162a.7.7 0 0 1 .054.22v.01a.7.7 0 0 1-.002.17 1.1 1.1 0 0 1 .317-.143 1.3 1.3 0 0 0 .002-.194V3.23a1.2 1.2 0 0 0-.102-.437.8.8 0 0 0-.227-.31.4.4 0 0 0-.268-.102m1.95-.155a.63.63 0 0 0-.394.14.9.9 0 0 0-.287.376 1.2 1.2 0 0 0-.1.51v.015q0 .079.01.152c.114.027.278.074.406.138a1 1 0 0 1-.011-.172.8.8 0 0 1 .058-.278.5.5 0 0 1 .139-.2.26.26 0 0 1 .182-.069.26.26 0 0 1 .178.081c.055.054.094.12.124.21.029.086.042.17.04.27l-.002.012a.8.8 0 0 1-.057.277c-.024.059-.089.106-.122.145.046.016.09.03.146.052a5 5 0 0 1 .248.102 1.2 1.2 0 0 0 .244-.763 1.2 1.2 0 0 0-.11-.495.9.9 0 0 0-.294-.37.64.64 0 0 0-.39-.133z"/></svg>;
}

function WebIcon() {
  return <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M8.1,21.21q-1.82-0.79-3.17-2.14Q3.58,17.73 2.79,15.9T2,12Q2,9.92 2.79,8.1Q3.58,6.27 4.93,4.93Q6.28,3.57 8.1,2.79Q9.93,2 12,2t3.9,0.79t3.17,2.14q1.35,1.35 2.14,3.17Q22,9.92 22,12t-0.79,3.9t-2.14,3.17q-1.35,1.35-3.17,2.14T12,22q-2.07,0-3.9-0.79ZM11,19.95V18q-0.82,0-1.41-0.59T9,16V15L4.2,10.2q-0.08,0.45-0.14,0.9T4,12q0,3.03 1.99,5.3T11,19.95Zm6.9-2.55q1.02-1.13 1.56-2.51T20,12q0-2.45-1.36-4.48Q17.28,5.5 15,4.6V5q0,0.82-0.59,1.41T13,7H11V9q0,0.42-0.29,0.71T10,10H8v2h6q0.43,0 0.71,0.29T15,13v3h1q0.65,0 1.18,0.39T17.9,17.4Z"/></svg>;
}

createRoot(document.getElementById("root")).render(<App />);
