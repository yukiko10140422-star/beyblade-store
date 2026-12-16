# 予約の告知文 (下書き) — 12-23 発売の限定 2 品

2026-12-16 作成 (Shopify担当、台帳 #3732)。**まだどこにも出していない。** 公開の前に秘書へ戻す (オーナー 12-16)。

- 対象 (Shopify は DRAFT、どの販売チャネルにも載せていない):
  - BX-00 Cyclops Eye 7-55FB Metal Coat Green
    - 管理画面: https://admin.shopify.com/store/tokyo-spin-vault/products/8833495793730
    - handle: `takara-tomy-beyblade-x-bx-00-cyclops-eye-7-55fb-metal-coat-green`
  - UX-00 Meteor Dragoon 3-70J Metal Coat Orange
    - 管理画面: https://admin.shopify.com/store/tokyo-spin-vault/products/8833496350786
    - handle: `takara-tomy-beyblade-x-ux-00-meteor-dragoon-3-70j-metal-coat-orange`
- 典拠: タカラトミー公式の個別ページ `bx00-ce.html` / `ux00-md.html`
  - 抜き書きは `data/growth-1216/preorder-1223/sources.txt`
  - 公式ページで確かめた事実: ブースター、アプリ・イベント限定 (レアベイゲットバトル・イベント対象)、2026.12.23 発売、CE はスタミナタイプ、MD はユニークラインの左回転。
  - 公式ページに無いので書いていないこと: 内容物、JAN、状態、価格、正確な発送日。
- 写真: オーナー決定 (12-16) により、当店が 12/23 の発売後に撮った写真だけを使う。告知に画像を付けるのも、その写真ができてから。

## 1. サイトの帯 (1 行、英語)

> Pre-order now: Beyblade X app & event limited BX-00 Cyclops Eye and UX-00 Meteor Dragoon (Metal Coat). Japan release Dec 23 — ships after release.

短い版 (スマホ用):

> Pre-order: BX-00 Cyclops Eye & UX-00 Meteor Dragoon Metal Coat — Japan release Dec 23

## 2. Shop アプリ・お知らせ用 (短文、英語)

> **Now taking pre-orders: two Beyblade X app & event limited Metal Coat boosters**
>
> - BX-00 Cyclops Eye 7-55FB Metal Coat: Green (Stamina Type)
> - UX-00 Meteor Dragoon 3-70J Metal Coat: Orange (left spin, Unique Line)
>
> Both are scheduled for Japan release on December 23, 2026, and ship from Japan after the release (JST). A Beyblade X stadium and launcher are sold separately (Meteor Dragoon needs a left-spin launcher).

## 3. 使う前に決めること・確かめること

1. **値段**: まだ付けていない ($0.00)。eBay (ninjapon) の値段が決まったら、Shopify は eBay の 0.95 倍 (2026-11-25 の決まり)。値段を変えるにはオーナーの確認が要る。
2. **発送日**: 「発売後に発送 (Dec 23 JST 以降)」とだけ書いた。正確な発送日・何日以内に発送するかは確認待ち。
   - eBay は発送準備 20 日の予定 (#3731)。
   - 決まったら、商品ページの Pre-order 欄と Q&A、この文にそろえて書き足す。
3. **英名**: 「Cyclops Eye」はサイクロプスアイを英語に直したもので、公式の英名は確かめていない。「Meteor Dragoon」は通常版 UX-17 の英語表記 (MeteorDragoon) に合わせた。出品窓が eBay の題を決めたら、そちらとそろえる。
4. **書かないこと** (決まり):
   - 発売後に仕入れる・取り寄せると読める言い方 (台帳 #331)
   - Authentic / official / genuine (RULES.md)
   - 「数量限定」「残りわずか」(典拠が無い)
   - 送料無料・関税の約束
5. **公開の時**:
   - 写真・値段・在庫を入れる。
   - eBay の出品 ID ができたら、SKU `EBAY-<番号>`・タグ `ebay-<番号>`・`ebay-price-sync`・メタフィールド `ebay.item_id` をこの下書きに足す。**取込の道具で取り込み直さない** (2 件目ができる)。
   - `data/ebay-shopify/verified-preorders.json` に `{eBay 番号: {release: "2026-12-23", source: 公式 URL}}` を足す。
   - `tsv.mjs publish <handle> --site="Tokyo Spin Vault,Shop" --apply` (Online Store は道具が自動で足す)。
   - 注目商品 (`spin-vault-featured`) にはまだ入れていない。公開と同時に入れるかは秘書・オーナーが決める。
