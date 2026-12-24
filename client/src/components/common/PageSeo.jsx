import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const DEFAULT_TITLE = 'BookMate — Discover, Borrow & Exchange Nearby Books';
const DEFAULT_DESCRIPTION =
  'BookMate is a privacy-safe local book-sharing platform to discover, borrow, and exchange books with readers near you.';
const DEFAULT_IMAGE_PATH = '/bookmate-logo.png';

function getSiteOrigin() {
  const configured = import.meta.env.VITE_SITE_URL?.trim();
  if (configured) return configured.replace(/\/+$/, '');
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return 'https://bookmate-app.pages.dev';
}

function upsertMeta(attrName, attrValue, content) {
  if (!content) return;
  let el = document.head.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href) {
  if (!href) return;
  let link = document.head.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

/**
 * Updates document title, canonical URL, Open Graph / Twitter meta tags,
 * robots directives, and Schema.org JSON-LD structured data for the current route.
 */
export function PageSeo({
  title,
  description = DEFAULT_DESCRIPTION,
  image,
  type = 'website',
  noIndex = false,
  canonicalPath,
  jsonLd = null,
}) {
  const location = useLocation();
  const origin = getSiteOrigin();
  const path = canonicalPath ?? location.pathname;
  const fullUrl = `${origin}${path.startsWith('/') ? path : `/${path}`}`;
  const fullTitle = title
    ? title.includes('BookMate')
      ? title
      : `${title} | BookMate`
    : DEFAULT_TITLE;
  const resolvedImage = image
    ? image.startsWith('http')
      ? image
      : `${origin}${image.startsWith('/') ? image : `/${image}`}`
    : `${origin}${DEFAULT_IMAGE_PATH}`;
  const serializedJsonLd = jsonLd ? JSON.stringify(jsonLd) : '';

  useEffect(() => {
    document.title = fullTitle;

    upsertMeta('name', 'description', description);
    upsertMeta('name', 'robots', noIndex ? 'noindex, nofollow' : 'index, follow');
    upsertCanonical(fullUrl);

    upsertMeta('property', 'og:type', type);
    upsertMeta('property', 'og:site_name', 'BookMate');
    upsertMeta('property', 'og:title', fullTitle);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:url', fullUrl);
    upsertMeta('property', 'og:image', resolvedImage);

    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', fullTitle);
    upsertMeta('name', 'twitter:description', description);
    upsertMeta('name', 'twitter:image', resolvedImage);
  }, [fullTitle, description, noIndex, fullUrl, type, resolvedImage]);

  useEffect(() => {
    const existing = document.head.querySelector('script[data-bookmate-jsonld="route"]');
    if (!serializedJsonLd) {
      existing?.remove();
      return undefined;
    }

    const script = existing || document.createElement('script');
    script.type = 'application/ld+json';
    script.setAttribute('data-bookmate-jsonld', 'route');
    script.textContent = serializedJsonLd;
    if (!existing) {
      document.head.appendChild(script);
    }

    return () => {
      script.remove();
    };
  }, [serializedJsonLd]);

  return null;
}
