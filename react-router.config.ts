import type {Config} from '@react-router/dev/config';
import {hydrogenPreset} from '@shopify/hydrogen/react-router-preset';

/**
 * React Router 7.9.x Configuration for Hydrogen
 *
 * This configuration uses the official Hydrogen preset to provide optimal
 * React Router settings for Shopify Oxygen deployment. The preset enables
 * validated performance optimizations while ensuring compatibility.
 */
export default {
  presets: [hydrogenPreset()],
  // The whole route list goes with the page (allowed by the Hydrogen preset).
  // The default ("lazy") asks /__manifest?paths=<the links of this page> on
  // every page: a new JSON address per page for a crawler that renders
  // (2026-12-27: 32% of the Search Console crawl requests were JSON).
  routeDiscovery: {mode: 'initial'},
} satisfies Config;
