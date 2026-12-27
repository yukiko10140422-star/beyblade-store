/**
 * Store-specific values for signup / mystery discount / contact / SNS
 * (growth-1227). Shared logic: ~/lib/growth (synced from tokyo-vaults).
 * SNS accounts: only those in the SNS ledger (~/.claude/agents/sns-vault.md,
 * "アカウント台帳") with a confirmed handle — never a guessed URL.
 */
export type SocialNetwork = 'instagram' | 'tiktok' | 'x' | 'facebook';

export interface SocialProfile {
  network: SocialNetwork;
  handle: string;
  /** profile page */
  url: string;
  /** direct-message link (Instagram ig.me / Facebook m.me), if any */
  dmUrl?: string;
}

export interface ArtImage {
  w640: string;
  w960: string;
}

export const GROWTH_STORE = {
  key: 'spin',
  clubName: 'Vault Spin Club',
  /** Start of the one-time codes, e.g. SPIN-7KQ2MZPA */
  codePrefix: 'SPIN',
  /**
   * Popup art from the 3D team (assets-src/growth-1227/spin/, uploaded to
   * Shopify Files). null → drawn placeholder. WebP ≤ 120 KB each.
   */
  art: {
    // 3D team (Blender), assets-src/growth-1227/spin, Shopify Files 2026-12-27.
    closed: {
      w640: 'https://cdn.shopify.com/s/files/1/0675/6945/1074/files/growth-mystery-spin-popup-closed-640_7f0ed05c-6573-4cf8-8078-f1c84be6141c.webp?v=1798364268',
      w960: 'https://cdn.shopify.com/s/files/1/0675/6945/1074/files/growth-mystery-spin-popup-closed-960_f954edd9-0629-4873-b2e3-412cd8c877f9.webp?v=1798364272',
    } as ArtImage | null,
    open: {
      w640: 'https://cdn.shopify.com/s/files/1/0675/6945/1074/files/growth-mystery-spin-popup-open-640_626ce537-7f0a-4fd0-9941-7507e0a5f052.webp?v=1798364275',
      w960: 'https://cdn.shopify.com/s/files/1/0675/6945/1074/files/growth-mystery-spin-popup-open-960_b52eef3f-cb92-475e-b252-8ebcc730fa71.webp?v=1798364279',
    } as ArtImage | null,
    // 3 s: the box shakes and opens (played once while the draw runs).
    motionWebm: 'https://cdn.shopify.com/s/files/1/0675/6945/1074/files/growth-mystery-spin-popup-loop_2907d0fd-b967-4591-84bd-c872ef1e7cb3.webm?v=1798364453' as string | null,
    motionMp4: 'https://cdn.shopify.com/s/files/1/0675/6945/1074/files/growth-mystery-spin-popup-loop_00f73ad7-8def-407a-a945-b7795cdc94e5.mp4?v=1798364457' as string | null,
    poster: 'https://cdn.shopify.com/s/files/1/0675/6945/1074/files/growth-mystery-spin-popup-loop-poster.webp?v=1798364294' as string | null,
  },

  /**
   * WhatsApp: nothing shows until a real number (international format,
   * e.g. '+81 90-0000-0000') / channel URL (https://whatsapp.com/channel/…)
   * is set here. Do not guess.
   */
  whatsapp: {
    // Shop phone (same as CONTACT_PHONE). Owner 2026-12-27: may be used for WhatsApp chat.
    number: '+81 80-2071-8587' as string | null,
    // One-way channel (no DMs). Created 2026-12-27 (owner).
    channelUrl: 'https://whatsapp.com/channel/0029VbEALZe8PgsOFyba2g08' as string | null,
  },
  socials: [
    {network: 'instagram', handle: '@tsv_2026', url: 'https://www.instagram.com/tsv_2026/', dmUrl: 'https://ig.me/m/tsv_2026'},
    {network: 'tiktok', handle: '@tokyo.spin.vault', url: 'https://www.tiktok.com/@tokyo.spin.vault'},
    // X @TokyoSpinVault: not confirmed as ours (ledger) — not shown.
    // Facebook page id: Meta Business Suite (portfolio tsv_2026), 2026-12-27.
    {network: 'facebook', handle: 'Tokyo Spin Vault', url: 'https://www.facebook.com/1382284181644918', dmUrl: 'https://m.me/1382284181644918'},
  ] as ReadonlyArray<SocialProfile>,
} as const;
