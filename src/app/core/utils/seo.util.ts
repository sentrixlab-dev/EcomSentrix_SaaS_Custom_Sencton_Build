import { Meta, Title } from '@angular/platform-browser';

export interface ClientSeoParams {
  title: string;
  description: string;
  imageUrl?: string;
  type?: 'website' | 'product' | 'article';
  canonicalUrl?: string;
}

export function applyClientSeo(
  titleSvc: Title,
  metaSvc: Meta,
  doc: Document,
  isBrowser: boolean,
  params: ClientSeoParams,
): void {
  const cleanTitle = (params.title || 'Ecomsentrix').trim().slice(0, 140);
  const cleanDesc = (params.description || '').trim().slice(0, 320);
  const ogType = params.type ?? 'website';

  titleSvc.setTitle(cleanTitle);
  if (cleanDesc) {
    metaSvc.updateTag({ name: 'description', content: cleanDesc });
    metaSvc.updateTag({ property: 'og:description', content: cleanDesc });
    metaSvc.updateTag({ name: 'twitter:description', content: cleanDesc });
  }
  metaSvc.updateTag({ property: 'og:title', content: cleanTitle });
  metaSvc.updateTag({ property: 'og:type', content: ogType });
  metaSvc.updateTag({ name: 'twitter:card', content: 'summary_large_image' });
  metaSvc.updateTag({ name: 'twitter:title', content: cleanTitle });

  const resolvedUrl =
    params.canonicalUrl || (isBrowser && typeof window !== 'undefined' ? window.location.href : '');
  if (resolvedUrl) {
    metaSvc.updateTag({ property: 'og:url', content: resolvedUrl });
    if (isBrowser) {
      let canonical = doc.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
      if (!canonical) {
        canonical = doc.createElement('link');
        canonical.rel = 'canonical';
        doc.head.appendChild(canonical);
      }
      canonical.href = resolvedUrl;
    }
  }

  const rawImg = (params.imageUrl || '').trim();
  if (rawImg) {
    const absImg =
      isBrowser && typeof window !== 'undefined' && rawImg.startsWith('/')
        ? `${window.location.origin}${rawImg}`
        : rawImg;
    metaSvc.updateTag({ property: 'og:image', content: absImg });
    metaSvc.updateTag({ name: 'twitter:image', content: absImg });
  }
}
