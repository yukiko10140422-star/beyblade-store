import {SITE_URL} from '~/lib/constants';
import {useEffect, useRef} from 'react';
import type {MetaFunction} from 'react-router';
import {SITE} from '~/lib/site';
import {articleJsonLd} from '~/lib/article-ld';
import {mountVaultGuides} from '~/lib/sg-guide.mjs';
import article from '~/lib/sg-guide.html?raw';
import stylesheet from '~/styles/sg-guide.css?url';

export const links = () => [{rel: 'stylesheet', href: stylesheet}];

export const meta: MetaFunction = () => {
  const title = 'Beyblade X Singapore Guide | Which BX-53 Set Do You Need?';
  const description = "Starting Beyblade X in Singapore? Compare the complete BX-53, the no-stadium bundle and the stadium alone, with costs in SGD for two players.";
  const url = SITE_URL + '/guides/beyblade-x-singapore-bx-53-first-set';
  const image = SITE_URL + '/sg-guides/media/spin.webp';
  const publishedAt = '2026-12-28T12:00:00+08:00';
  return [
    {title},
    {name: 'description', content: description},
    {property: 'og:title', content: title},
    {property: 'og:type', content: 'article'},
    {property: 'og:description', content: description},
    {property: 'og:url', content: url},
    {property: 'og:locale', content: 'en_SG'},
    {property: 'og:image', content: image},
    {property: 'article:published_time', content: publishedAt},
    {name: 'twitter:card', content: 'summary_large_image'},
    ...articleJsonLd({
      url, headline: 'Starting Beyblade X in Singapore? Check What’s in the BX-53 Box', description, publishedAt, image,
      siteName: SITE.name, siteUrl: SITE_URL, blogTitle: 'Beyblade Guides',
      blogUrl: SITE_URL + '/blogs/news',
    }),
  ];
};

export default function SingaporeGuide() {
  const parent = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = parent.current;
    if (!el) return;
    const cleanup = mountVaultGuides(el, null);
    let stopped = false;
    let dispose: (() => void) | undefined;
    const panel = el.querySelector('.studio');
    if (panel) {
      const src = '/sg-guides/dist/studio-v2.js';
      import(/* @vite-ignore */ src).then(({setup}) => {
        if (!stopped) dispose = setup(panel);
      }).catch(() => {
        const output = panel.querySelector('output');
        if (output) output.textContent = '3D unavailable. See photos below.';
      });
    }
    return () => {
      stopped = true;
      dispose?.();
      cleanup();
    };
  }, []);
  // The markup is a reviewed, static file in this repository.
  return <div ref={parent} lang="en-SG" dangerouslySetInnerHTML={{__html: article}} />;
}

