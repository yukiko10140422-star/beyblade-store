// 12-23 発売の限定 2 品 (台帳 #3732) の Shopify 下書き。典拠はタカラトミー公式の個別ページ (2026-12-16 取得、原文は sources.txt)。
// 写真なし・値段なし・どのチャネルにも載せない (オーナー 12-16: 公開の前に秘書へ戻す)。
const shipQA = 'This is a pre-order item. It ships after the Japan release on December 23, 2026 (JST).';
const common = (spinLine, playNote) => `<p><strong>Pre-order</strong></p>
<ul>
<li>Japan release date: December 23, 2026 (scheduled)</li>
<li>Ships after the Japan release on December 23, 2026 (JST)</li>
</ul>
<p><strong>Details</strong></p>
<ul>
<li>Booster, BEYBLADE X app and event limited item (Rare Bey Get Battle event)</li>
${spinLine}
<li>The metal coat finish may chip with use</li>
<li>${playNote}</li>
<li>Do not play with other Beyblade series (such as Beyblade Burst)</li>
</ul>
<p><strong>Photos</strong></p>
<p>Photos of the actual item will be added after the release.</p>
<h2>Questions</h2>
<p><strong>Q: When will it ship?</strong><br>A: ${shipQA}</p>`;

export const PRODUCTS = [
  {
    key: 'bx00-ce',
    source: 'https://beyblade.takaratomy.co.jp/beyblade-x/lineup/bx00-ce.html',
    handle: 'takara-tomy-beyblade-x-bx-00-cyclops-eye-7-55fb-metal-coat-green',
    title: 'Beyblade X BX-00 Cyclops Eye 7-55FB Metal Coat Green (Pre-order)',
    seoTitle: 'Beyblade X BX-00 Cyclops Eye 7-55FB Metal Coat Green',
    seoDescription: 'Beyblade X BX-00 Cyclops Eye 7-55FB Metal Coat Green, an app and event limited stamina booster. Pre-order, Japanese release, ships from Japan.',
    model: 'BX-00', series: 'BX',
    bodyHtml: `<p>Takara Tomy Beyblade X BX-00 Cyclops Eye 7-55FB Metal Coat: Green, a stamina type booster sold as a BEYBLADE X app and event limited item. This is a pre-order item.</p>\n`
      + common('<li>Stamina Type</li>', 'A Beyblade X stadium and launcher are required to play (sold separately)'),
  },
  {
    key: 'ux00-md',
    source: 'https://beyblade.takaratomy.co.jp/beyblade-x/lineup/ux00-md.html',
    handle: 'takara-tomy-beyblade-x-ux-00-meteor-dragoon-3-70j-metal-coat-orange',
    title: 'Beyblade X UX-00 Meteor Dragoon 3-70J Metal Coat Orange (Pre-order)',
    seoTitle: 'Beyblade X UX-00 Meteor Dragoon 3-70J Metal Coat Orange',
    seoDescription: 'Beyblade X UX-00 Meteor Dragoon 3-70J Metal Coat Orange, an app and event limited left-spin booster. Pre-order, Japanese release, ships from Japan.',
    model: 'UX-00', series: 'UX',
    bodyHtml: `<p>Takara Tomy Beyblade X UX-00 Meteor Dragoon 3-70J Metal Coat: Orange, a left-spin Unique Line booster sold as a BEYBLADE X app and event limited item. This is a pre-order item.</p>\n`
      + common('<li>Left spin, Unique Line</li>', 'A Beyblade X stadium and a left-spin launcher are required to play (sold separately)'),
  },
];
