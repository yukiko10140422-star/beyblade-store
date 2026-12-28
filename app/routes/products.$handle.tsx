import {daySpan, transitRange} from '~/lib/transit-window';
import {campaignMsLeft, campaignNow, isCodeProduct} from '~/lib/campaign';
import {CampaignCodeNote} from '~/components/Campaign';
import {detectedCountry, hasChosenCountry} from '~/lib/buyer-country';
import {
  NO_COUNTRY_BUTTON_NOTE,
  NO_SHIP_BUTTON_NOTE,
  PARTS_DISCOUNT,
  PARTS_DISCOUNT_LINE,
  standardShippingLine,
  usOrdersLineFor,
} from '~/lib/shipping';
import {
  Await,
  Link,
  redirect,
  useLoaderData,
  useRouteLoaderData,
} from 'react-router';
import type {RootLoader} from '~/root';
import {Suspense} from 'react';
import type {Route} from './+types/products.$handle';
import {withoutOnlyVersion} from '~/lib/only-version';
import {
  japanDay,
  offerAvailability,
  ogAvailability,
  preOrderState,
  type PreOrderState,
} from '~/lib/pre-order-state';
import {
  getSelectedProductOptions,
  Analytics,
  useOptimisticVariant,
  getProductOptions,
  getAdjacentAndFirstAvailableVariants,
  useSelectedOptionInUrlParam,
} from '@shopify/hydrogen';
import type {
  ProductItemFragment,
  RelatedProductsQuery,
} from 'storefrontapi.generated';
import {ProductPrice} from '~/components/ProductPrice';
import {ProductImage} from '~/components/ProductImage';
import {ProductForm} from '~/components/ProductForm';
import {
  PartColors,
  PartGrid,
  PartTabs,
  usePartGroups,
} from '~/components/PartPicker';
import {splitPartName} from '~/lib/part-groups';
import {partPageNote} from '~/lib/part-fit';
import {freshDescription, preOrderText} from '~/lib/pre-order';
import {StickyAtcBar} from '~/components/StickyAtcBar';
import {useOptionChoice} from '~/lib/option-choice';
import {ProductCard} from '~/components/ProductCard';
import {ProductCardSkeleton} from '~/components/home/ProductCardSkeleton';
import {PaymentMethods} from '~/components/PaymentMethods';
import {SimilarInStock} from '~/components/SimilarInStock';
import {
  DeliveryBox,
  EbayTrustLine,
  RandomNote,
  ReturnsNote,
  StockNote,
} from '~/components/PurchaseInfo';
import {ProductEbayReviews} from '~/components/EbayReviews';
import {reviewTotal, reviewsForProduct} from '~/lib/ebay-reviews.server';
import {GuideLinkLine} from '~/components/article/ArticleExtras';
import {guideForProduct} from '~/lib/article-guides';
import {getDeliveryEstimate, parseHandlingDays} from '~/lib/delivery-estimate';
import {strikethroughPrice, offerPolicies, offerSku} from '~/lib/structured-data';
import {brandName} from '~/lib/brand';
import {Breadcrumbs} from '~/components/Breadcrumbs';
import {redirectIfHandleIsLocalized} from '~/lib/redirect';
import {bestPartForTerm, partOptionUrl} from '~/lib/part-filter';
import {sisterProductRedirect} from '~/lib/sister-store';
import {MONEY_FRAGMENT, PRODUCT_ITEM_FRAGMENT} from '~/lib/fragments';
import {SITE_URL} from '~/lib/constants';
import {partsBuilderReady} from '~/lib/parts-builder';
import {
  GOOGLE_PRODUCT_CATEGORY,
  PARTS_BUILDER,
  SHELVES,
  SITE,
  isOwnProduct,
  isPartsHandle,
} from '~/lib/site';
import {buildMetaTitle as buildMetaTitleLib} from '~/lib/meta-title';
import {
  getBeyDetailRows,
  getItemCondition,
  metaValue,
  type BeyMetafields,
} from '~/lib/bey-attributes';
import {htmlToPlainText} from '~/lib/plain-text';
import {SHARED_BARCODES} from '~/lib/shared-barcodes';

export const meta: Route.MetaFunction = ({data}) => {
  const product = data?.product;
  const shelf = data?.shelf;
  const bey: BeyMetafields = product ?? {};
  const condition = getItemCondition(bey);
  const rawTitle = product?.title ?? '';
  const title = buildMetaTitle(rawTitle, product?.seo?.title?.trim());
  const description =
    product?.seo?.description?.trim() ||
    buildProductMetaDescription({
      title: rawTitle,
      available: product?.selectedOrFirstAvailableVariant?.availableForSale,
      bey,
    });
  const variantImage = product?.selectedOrFirstAvailableVariant?.image;
  const rawImage = variantImage?.url ?? '';
  // Request a 1200x630 crop from Shopify CDN for OG / Twitter summary_large_image.
  const image = rawImage
    ? rawImage.includes('?')
      ? `${rawImage}&width=1200&height=630&crop=center`
      : `${rawImage}?width=1200&height=630&crop=center`
    : '';
  const productUrl = `${SITE_URL}/products/${product?.handle ?? ''}`;
  const sku = sanitizeSku(product?.selectedOrFirstAvailableVariant?.sku);
  const price = product?.selectedOrFirstAvailableVariant?.price?.amount ?? '0';
  const currency =
    product?.selectedOrFirstAvailableVariant?.price?.currencyCode ?? 'USD';
  const available =
    product?.selectedOrFirstAvailableVariant?.availableForSale ?? false;
  const preOrder = isPreOrderProduct(product)
    ? preOrderState({
        releaseDate: product?.expectedShipDate?.value,
        shipsBy: product?.shipsBy?.value,
        today: data?.japanToday ?? '',
      })
    : null;

  return [
    {title},
    {name: 'description', content: description},
    {property: 'og:title', content: title},
    {property: 'og:description', content: description},
    {property: 'og:type', content: 'product'},
    {property: 'og:url', content: productUrl},
    {property: 'og:image', content: image},
    {property: 'og:image:width', content: '1200'},
    {property: 'og:image:height', content: '630'},
    {property: 'og:site_name', content: SITE.name},
    {property: 'product:price:amount', content: price},
    {property: 'product:price:currency', content: currency},
    {
      property: 'product:availability',
      content: ogAvailability(available, preOrder),
    },
    ...(condition
      ? [{property: 'product:condition', content: condition.og}]
      : []),
    ...(brandName(product?.vendor)
      ? [{property: 'product:brand', content: brandName(product?.vendor)}]
      : []),
    ...(sku ? [{property: 'product:retailer_item_id', content: sku}] : []),
    {name: 'twitter:card', content: 'summary_large_image'},
    {name: 'twitter:title', content: title},
    {name: 'twitter:description', content: description},
    {name: 'twitter:image', content: image},
    {
      'script:ld+json': {
        '@context': 'https://schema.org',
        '@graph': [
          buildProductJsonLd({
            product,
            productUrl,
            // 元の正方形の写真 (OG 用の 1200x630 中央切り抜きを渡さない、2026-12-11 seo-auditor)
            images: jsonLdImages(rawImage, product?.media?.nodes),
            sku,
            barcode: product?.selectedOrFirstAvailableVariant?.barcode,
            variantId: product?.selectedOrFirstAvailableVariant?.id,
            handlingDays: parseHandlingDays(product?.handlingDays?.value),
            serviceValue: product?.shippingService?.value,
            price,
            currency,
            available,
            preOrder,
            compareAtPrice:
              product?.selectedOrFirstAvailableVariant?.compareAtPrice?.amount,
            siteUrl: SITE_URL,
          }),
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {name: 'Home', item: SITE_URL},
              ...(shelf
                ? [
                    {
                      name: shelf.title,
                      item: `${SITE_URL}/collections/${shelf.handle}`,
                    },
                  ]
                : []),
              {name: rawTitle, item: productUrl},
            ].map((crumb, index) => ({
              '@type': 'ListItem',
              position: index + 1,
              ...crumb,
            })),
          },
        ],
      },
    },
  ];
};

export async function loader(args: Route.LoaderArgs) {
  // Await the critical data required to render initial state of the page
  const criticalData = await loadCriticalData(args);

  // Start loading related products (deferred — does not block initial render)
  const deferredData = loadDeferredData({
    ...args,
    productId: criticalData.product.id,
    variantId: criticalData.product.selectedOrFirstAvailableVariant?.id,
    shelfHandle: criticalData.shelf?.handle,
    productHandle: criticalData.product.handle,
  });

  return {
    ...criticalData,
    ...deferredData,
    // eBay photo reviews: same item, then same line, then newest (owner 2026-12-27)
    ebayReviews: reviewsForProduct(criticalData.product, 3),
    ebayReviewTotal: reviewTotal(),
  };
}

/**
 * Load data that can be deferred (streams after initial render).
 * Related products are non-critical — the PDP is usable without them.
 */
function loadDeferredData({
  context,
  productId,
  variantId,
  shelfHandle,
  productHandle,
}: Route.LoaderArgs & {
  productId: string;
  variantId?: string;
  shelfHandle?: string;
  productHandle: string;
}) {
  const relatedProducts = context.storefront
    .query(RELATED_PRODUCTS_QUERY, {
      variables: {productId},
      cache: context.storefront.CacheShort(),
    })
    .catch((error: unknown) => {
      console.error('Related products query failed:', error);
      return null;
    });

  // Stock count. quantityAvailable needs the Storefront token scope
  // `unauthenticated_read_product_inventory`; without it the query errors,
  // so it is isolated here and resolves to null (UI then says "Available").
  const stockQuantity: Promise<number | null> = variantId
    ? context.storefront
        .query(VARIANT_STOCK_QUERY, {
          variables: {id: variantId},
          cache: context.storefront.CacheShort(),
        })
        .then((res) => {
          const node = res.node;
          return node && 'quantityAvailable' in node
            ? (node.quantityAvailable ?? null)
            : null;
        })
        .catch(() => null)
    : Promise.resolve(null);

  // "More from this shelf": products from the first shelf this product is in.
  const shelfProducts: Promise<ProductItemFragment[] | null> = shelfHandle
    ? context.storefront
        .query(SHELF_PRODUCTS_QUERY, {
          variables: {handle: shelfHandle},
          cache: context.storefront.CacheShort(),
        })
        .then((res) =>
          (res.collection?.products.nodes ?? []).filter(
            (p) => p.id !== productId && isOwnProduct(p),
          ),
        )
        .catch((error: unknown) => {
          console.error('Shelf products query failed:', error);
          return null;
        })
    : Promise.resolve(null);

  // "You May Also Like" never repeats a product already in "More from".
  const relatedDeduped = Promise.all([relatedProducts, shelfProducts]).then(
    ([res, shelf]) => {
      if (!res) return res;
      const shown = new Set((shelf ?? []).map((p) => p.id));
      return {
        ...res,
        productRecommendations: (res.productRecommendations ?? []).filter(
          // 商品自身も出さない (2026-12-11 seo-auditor: You may also like に同じ商品が出た)
          (p) => p.id !== productId && !shown.has(p.id),
        ),
      };
    },
  );

  // Part products link to the builder only when all three parts are live.
  const partsReady: Promise<boolean> = isPartsHandle(productHandle)
    ? partsBuilderReady(context.storefront)
    : Promise.resolve(false);

  return {
    relatedProducts: relatedDeduped,
    stockQuantity,
    shelfProducts,
    partsReady,
  };
}

/**
 * Load data necessary for rendering content above the fold. This is the critical data
 * needed to render the page. If it's unavailable, the whole page should 400 or 500 error.
 */
async function loadCriticalData({context, params, request}: Route.LoaderArgs) {
  const {handle} = params;
  const {storefront} = context;

  // Old addresses with ?Title=Default+Title go to the plain one.
  const plain = withoutOnlyVersion(request.url);
  if (plain) throw redirect(plain, 301);

  if (!handle) {
    throw new Error('Expected product handle to be defined');
  }

  const [{product}] = await Promise.all([
    storefront.query(PRODUCT_QUERY, {
      variables: {handle, selectedOptions: getSelectedProductOptions(request).filter((option) => !(option.name === 'market' && option.value === 'SG'))},
      cache: storefront.CacheShort(),
    }),
    // Add other queries here, so that they are loaded in parallel
  ]);

  // Shared Shopify store: products of the sister stores are not served here.
  if (!product?.id || !isOwnProduct(product)) {
    // A sister site's product (e.g. a ChatGPT product card via myshopify): send it there.
    const sister = sisterProductRedirect(product, request, 'spin');
    if (sister) throw sister;
    throw new Response(null, {status: 404});
  }

  // The API handle might be localized, so redirect to the localized handle
  redirectIfHandleIsLocalized(request, {handle, data: product});

  // Parts products (119–131 choices): a search result link carries ?q=. When
  // no part is chosen yet, open the page with the best matching part chosen
  // (in stock first), e.g. q=3-60 → ?Ratchet=3-60 [UX-15] (2026-12-23 parts item 1).
  const partDef = PARTS_BUILDER.parts.find((p) => p.handle === product.handle);
  const searchParams = new URL(request.url).searchParams;
  const term = searchParams.get('q');
  if (partDef && term && !searchParams.has(partDef.label)) {
    const option = product.options.find((o) => o.name === partDef.label);
    const best = option
      ? bestPartForTerm(
          option.optionValues.map((v) => ({
            name: v.name,
            available: v.firstSelectableVariant?.availableForSale ?? false,
          })),
          term,
          partDef.label,
        )
      : null;
    if (best) {
      throw redirect(partOptionUrl(product.handle, partDef.label, best.name), 302);
    }
  }

  // First shelf (allowlisted collection) this product belongs to.
  const shelf =
    SHELVES.find((sh) =>
      product.collections.nodes.some((c) => c.handle === sh.handle),
    ) ?? null;

  // Christmas & New Year code: only on the products it works on, only while it runs.
  const campaignCode =
    campaignMsLeft(request) > 0 &&
    (await isCodeProduct(storefront, product.handle));

  // Part pages: did the address name a real part (?Ratchet=3-60 [UX-15])?
  // Without one the page is about all the parts (its H1), even though the
  // first part in stock is already shown and can be bought (2026-12-26).
  const asked = partDef ? searchParams.get(partDef.label) : null;
  const shown = product.selectedOrFirstAvailableVariant?.selectedOptions.find(
    (o) => o.name === partDef?.label,
  )?.value;
  const partChosen =
    !!asked && !!shown && asked.trim().toLowerCase() === shown.toLowerCase();

  const japanToday = japanDay(campaignNow(request));
  const fresh = (text: string) =>
    freshDescription(text, product.shipsBy?.value, japanToday);
  return {
    product: {
      ...product,
      description: fresh(product.description),
      descriptionHtml: fresh(product.descriptionHtml),
    },
    // Today in Japan: a pre-order changes on its release day.
    japanToday,
    shelf,
    campaignCode,
    partLabel: partDef?.label ?? null,
    partChosen,
    // Delivery dates for the buyer's country (Oxygen geo / country cookie).
    deliveryEstimate: {
      // The buyer chose a country with the picker (cookie), not only the geo header (2026-12-23 A4).
      countryChosen: hasChosenCountry(request),
      usLine: usOrdersLineFor(
        detectedCountry(request),
        hasChosenCountry(request),
        product.selectedOrFirstAvailableVariant?.price,
      ),
      ...getDeliveryEstimate(
        storefront.i18n.country,
        parseHandlingDays(product.handlingDays?.value),
        product.shippingService?.value,
      ),
      standardLine: standardShippingLine(detectedCountry(request)),
    },
  };
}

export default function Product() {
  const {ebayReviews, ebayReviewTotal} = useLoaderData<typeof loader>();
  const {
    product,
    relatedProducts,
    shelf,
    shelfProducts,
    stockQuantity,
    deliveryEstimate,
    partsReady,
    campaignCode,
    partLabel,
    partChosen,
    japanToday,
  } = useLoaderData<typeof loader>();
  const rootData = useRouteLoaderData<RootLoader>('root');
  const isPreOrder = isPreOrderProduct(product);
  const preOrder = isPreOrder
    ? preOrderText({
        releaseDate: product.expectedShipDate?.value,
        description: product.descriptionHtml,
        shipsBy: product.shipsBy?.value,
        today: japanToday,
      })
    : null;
  // Days after dispatch, for a buyer in a country we ship to (US by default).
  const transit = deliveryEstimate.standard && transitRange(deliveryEstimate.countryCode, false, deliveryEstimate.standard.transitDays);
  const afterShip =
    deliveryEstimate.shipsHere && transit != null
      ? `about ${daySpan(transit)} days by standard mail to ${deliveryEstimate.countryCode === 'US' ? 'the US' : deliveryEstimate.destination} (estimate)`
      : null;
  const isRandom =
    product.tags?.some((t) => t.toLowerCase() === 'random-assortment') ?? false;
  const blockedReason = deliveryEstimate.shipsHere
    ? undefined
    : (deliveryEstimate.countryChosen ? NO_SHIP_BUTTON_NOTE : NO_COUNTRY_BUTTON_NOTE);
  // Quantity limit until stock is known.
  const defaultMax = 99;

  // Optimistically selects a variant with given available variant information
  const selectedVariant = useOptimisticVariant(
    product.selectedOrFirstAvailableVariant,
    getAdjacentAndFirstAvailableVariants(product),
  );

  // Sets the search param to the selected variant without navigation
  // only when no search params are set in the url
  // Products with a single "Default Title" variant must not get ?Title=Default+Title
  // in the URL: Google renders the page, finds that URL and crawls it as a
  // second copy of the product (Search Console, 2026-12-02).
  // Part pages with no part chosen keep their plain address too: with the
  // first part written into it, a reload or a shared link would look like a
  // choice (2026-12-26).
  useSelectedOptionInUrlParam(
    partLabel && !partChosen
      ? []
      : selectedVariant.selectedOptions.filter(
          (o) => !(o.name === 'Title' && o.value === 'Default Title'),
        ),
  );

  // Get the product options array
  const productOptions = getProductOptions({
    ...product,
    selectedOrFirstAvailableVariant: selectedVariant,
  });
  const {chosen, missing, choose} = useOptionChoice(product.id, productOptions);

  const {title, descriptionHtml} = product;

  // Part pages (Blade / Ratchet / Bit): choose the part and its colour by photo.
  const isParts = isPartsHandle(product.handle);
  const partGroups = usePartGroups(productOptions);
  const partValue = selectedVariant.selectedOptions[0]?.value ?? '';
  const partName = splitPartName(partValue).name;
  const partGroup = isParts
    ? partGroups.find((g) => g.name === partName)
    : undefined;

  // A part with a limit on what it goes with (Clock Mirage, UX Expand, Tr/Op).
  const fitNote = partPageNote(isParts ? partValue : title);

  // Extract media images for gallery
  const mediaImages = (product.media?.nodes ?? []).filter(
    (
      n,
    ): n is {
      __typename: 'MediaImage';
      id: string;
      image: {
        id?: string;
        url: string;
        altText?: string | null;
        width?: number;
        height?: number;
      };
    } => n.__typename === 'MediaImage' && !!n.image,
  );

  const model = metaValue(product.modelNumber);
  const series = metaValue(product.series);
  const altText = title;
  const handlingDays = parseHandlingDays(product.handlingDays?.value);

  return (
    <div className="mx-auto max-w-[1200px] px-4 pb-10 md:px-10">
      <Breadcrumbs
        className="pb-4 pt-[18px] md:pb-5"
        truncateLast
        items={[
          {label: 'Home', href: '/'},
          shelf
            ? {label: shelf.title, href: `/collections/${shelf.handle}`}
            : {label: 'All products', href: '/collections/all'},
          {label: title},
        ]}
      />

      {isParts && <PartTabs handle={product.handle} />}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-10">
        <div className={isParts ? 'lg:col-span-6' : 'lg:col-span-7'}>
          <ProductImage
            follow={chosen.length > 0}
            key={product.id}
            image={selectedVariant?.image}
            media={isParts ? undefined : mediaImages}
            alt={isParts ? partValue : altText}
            square={isParts}
          />
        </div>

        <div
          className={`flex flex-col gap-4 ${isParts ? 'lg:col-span-6' : 'lg:sticky lg:top-24 lg:col-span-5 lg:self-start'}`}
        >
          {isParts && (
            <span className="text-[13px] text-chrome-400">{title}</span>
          )}
          {(model || series) && (
            <span className="text-[13px] text-chrome-400">
              {model && <span className="font-mono">{model}</span>}
              {model && series && ' · '}
              {series}
            </span>
          )}
          <h1 className="m-0 text-[22px] font-bold leading-tight text-chrome-200 md:text-[28px]">
            {!partLabel
              ? title
              : partChosen
                ? `${partName} ${partLabel} for Beyblade X`
                : `Beyblade X ${partLabel} Parts (Takara Tomy)`}
          </h1>
          {/* The price, photo and cart below are for this part. */}
          {partLabel && !partChosen && (
            <p className="m-0 text-[15px] text-chrome-300">
              Shown here:{' '}
              <b className="font-semibold text-chrome-200">{partName}</b>
            </p>
          )}
          <div className="flex flex-wrap items-baseline gap-3">
            <ProductPrice
              price={selectedVariant?.price}
              compareAtPrice={selectedVariant?.compareAtPrice}
            />
            <StockNote
              quantity={stockQuantity}
              available={selectedVariant?.availableForSale ?? false}
              isPreOrder={isPreOrder}
              inHand={product.inHand?.value === 'true'}
            />
          </div>

          {partGroup && (
            <PartColors group={partGroup} selected={partValue} />
          )}

          {/* Add to cart (observed by StickyAtcBar) */}
          {isRandom && <RandomNote />}
          {fitNote && (
            <p
              data-fit-note
              className="m-0 rounded-[4px] border border-vault-700 bg-white px-3 py-2 text-sm text-chrome-200"
            >
              {fitNote}
            </p>
          )}

          {/* data-ships-by: read by nexsus scripts/shopify/after-listing-check.mjs --preorders. */}
          <div
            data-primary-atc
            data-ships-by={isPreOrder ? (product.shipsBy?.value ?? 'none') : undefined}
          >
            <Suspense
              fallback={
                <ProductForm
                  onChoose={choose}
                  // a new colour starts at quantity 1 (its stock can be lower)
                  key={isParts ? selectedVariant.id : product.id}
                  showOptions={!isParts}
                  productOptions={productOptions}
                  selectedVariant={selectedVariant}
                  preOrder={preOrder}
                  releaseDate={product.expectedShipDate?.value}
                  afterShip={afterShip}
                  maxQuantity={defaultMax}
                  blockedReason={blockedReason}
                />
              }
            >
              <Await resolve={stockQuantity} errorElement={null}>
                {(q) => (
                  <ProductForm
                    onChoose={choose}
                    // a new colour starts at quantity 1 (its stock can be lower)
                    key={isParts ? selectedVariant.id : product.id}
                    showOptions={!isParts}
                    productOptions={productOptions}
                    selectedVariant={selectedVariant}
                    preOrder={preOrder}
                    releaseDate={product.expectedShipDate?.value}
                    afterShip={afterShip}
                    maxQuantity={q ?? defaultMax}
                    blockedReason={blockedReason}
                  />
                )}
              </Await>
            </Suspense>
          </div>
          {campaignCode && <CampaignCodeNote />}
          <Suspense fallback={null}>
            <Await resolve={partsReady} errorElement={null}>
              {(ready) => (ready ? <BuilderLink /> : null)}
            </Await>
          </Suspense>
          {!isParts && !isPreOrder && selectedVariant?.availableForSale === false && (
            <SimilarInStock related={relatedProducts} shelf={shelfProducts} />
          )}
          <PaymentMethods settings={rootData?.header?.shop.paymentSettings} />
          <EbayTrustLine />
          <ProductEbayReviews reviews={ebayReviews} total={ebayReviewTotal} />
          <KeyFacts product={product} />

          <DeliveryBox
            estimate={deliveryEstimate}
            price={selectedVariant?.price}
            preOrder={isPreOrder}
          />
          <ReturnsNote />
        </div>
      </div>

      {isParts && <PartGrid groups={partGroups} current={partName} />}

      <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
        <div className="flex flex-col gap-8 lg:col-span-8">
          <DetailsTable product={product} />
          {descriptionHtml && (
            <section>
              <h2 className="mb-3 mt-0 text-xl font-bold text-chrome-200">
                Description
              </h2>
              <div
                className="text-[15px] leading-relaxed [&>p]:mb-3 [&>ul]:mb-3 [&>ul]:list-disc [&>ul]:pl-5 [&_a]:text-holo-500 [&_a]:underline [&_strong]:font-semibold [&_strong]:text-chrome-200"
                dangerouslySetInnerHTML={{__html: descriptionHtml}}
              />
            </section>
          )}
          <GuideLinkLine guide={guideForProduct(product)} from="guide_from_product" />
        </div>
      </div>

      <Analytics.ProductView
        data={{
          products: [
            {
              id: product.id,
              title: product.title,
              price: selectedVariant?.price.amount || '0',
              vendor: product.vendor,
              variantId: selectedVariant?.id || '',
              variantTitle: selectedVariant?.title || '',
              quantity: 1,
            },
          ],
        }}
      />

      {shelf && (
        <ProductRail
          title={`More from ${shelf.title}`}
          products={shelfProducts}
          viewAllHref={`/collections/${shelf.handle}`}
        />
      )}
      <RelatedProducts products={relatedProducts} />

      {/* Mobile sticky ATC — appears after scrolling past primary ATC */}
      <StickyAtcBar
        missing={partLabel ? (partChosen ? [] : [partLabel]) : missing}
        isPreOrder={isPreOrder}
        blocked={Boolean(blockedReason)}
        selectedVariant={selectedVariant}
        productTitle={isParts ? partValue : title}
        productImage={selectedVariant?.image}
      />
    </div>
  );
}

function ProductRail({
  title,
  products,
  viewAllHref,
}: {
  title: string;
  products: Promise<ProductItemFragment[] | null>;
  viewAllHref: string;
}) {
  return (
    <Suspense fallback={null}>
      <Await resolve={products} errorElement={null}>
        {(items) => {
          const list = (items ?? []).slice(0, 8);
          if (list.length === 0) return null;
          return (
            <section className="py-12 md:py-16 border-t border-vault-700 mt-12">
              <div className="flex items-end justify-between gap-4 mb-6">
                <h2 className="font-display text-2xl md:text-3xl font-semibold text-vault-50 tracking-tight">
                  {title}
                </h2>
                <Link
                  to={viewAllHref}
                  prefetch="intent"
                  className="shrink-0 text-holo-500 hover:text-holo-600 text-xs font-heading font-semibold"
                >
                  View all &rarr;
                </Link>
              </div>
              {/* Mobile: horizontal swipe rail. Desktop: 4-column grid. */}
              <div className="-mx-4 px-4 flex gap-4 overflow-x-auto snap-x snap-mandatory pb-2 md:mx-0 md:px-0 md:grid md:grid-cols-4 md:gap-6 md:overflow-visible">
                {list.map((p) => (
                  <div
                    key={p.id}
                    className="w-[46%] shrink-0 snap-start md:w-auto"
                  >
                    <ProductCard product={p} loading="lazy" />
                  </div>
                ))}
              </div>
            </section>
          );
        }}
      </Await>
    </Suspense>
  );
}

function RelatedProducts({
  products,
}: {
  products: Promise<RelatedProductsQuery | null>;
}) {
  return (
    <Suspense
      fallback={
        <section
          aria-busy="true"
          aria-label="Loading related products"
          className="py-16 md:py-24 border-t border-vault-700 mt-16"
        >
          <h2 className="font-heading text-xl md:text-2xl text-silver-metallic mb-8">
            Related items
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
            {Array.from({length: 4}).map((_, i) => (
              <ProductCardSkeleton key={i} />
            ))}
          </div>
        </section>
      }
    >
      <Await resolve={products}>
        {(response) => {
          const items = (response?.productRecommendations ?? [])
            .filter(isOwnProduct)
            .slice(0, 4);
          if (items.length === 0) return null;
          return (
            <section className="py-16 md:py-24 border-t border-vault-700 mt-16">
              <h2 className="font-heading text-xl md:text-2xl text-silver-metallic mb-8">
                Related items
              </h2>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
                {items.map((p) => (
                  <ProductCard key={p.id} product={p} loading="lazy" />
                ))}
              </div>
            </section>
          );
        }}
      </Await>
    </Suspense>
  );
}

const PRODUCT_VARIANT_FRAGMENT = `#graphql
  fragment ProductVariant on ProductVariant {
    availableForSale
    compareAtPrice {
      amount
      currencyCode
    }
    id
    image {
      __typename
      id
      url
      altText
      width
      height
    }
    price {
      amount
      currencyCode
    }
    product {
      title
      handle
    }
    selectedOptions {
      name
      value
    }
    sku
    barcode
    title
    unitPrice {
      amount
      currencyCode
    }
  }
` as const;

const PRODUCT_FRAGMENT = `#graphql
  fragment Product on Product {
    id
    title
    vendor
    handle
    descriptionHtml
    description
    encodedVariantExistence
    encodedVariantAvailability
    options {
      name
      optionValues {
        name
        firstSelectableVariant {
          ...ProductVariant
        }
        swatch {
          color
          image {
            previewImage {
              url
            }
          }
        }
      }
    }
    selectedOrFirstAvailableVariant(selectedOptions: $selectedOptions, ignoreUnknownOptions: true, caseInsensitiveMatch: true) {
      ...ProductVariant
    }
    adjacentVariants (selectedOptions: $selectedOptions) {
      ...ProductVariant
    }
    media(first: 30) {
      nodes {
        __typename
        ... on MediaImage {
          id
          image {
            id
            url
            altText
            width
            height
          }
        }
      }
    }
    tags
    seo {
      description
      title
    }
    collections(first: 10) {
      nodes {
        handle
      }
    }
    expectedShipDate: metafield(namespace: "custom", key: "expected_ship_date") { value }
    shipsBy: metafield(namespace: "custom", key: "ships_by") { value }
    shippingService: metafield(namespace: "shipping", key: "service") { value }
    beybladeType: metafield(namespace: "beyblade", key: "type") { value }
    bladeName: metafield(namespace: "beyblade", key: "blade_name") { value }
    ratchetSpec: metafield(namespace: "beyblade", key: "ratchet_spec") { value }
    bitSpec: metafield(namespace: "beyblade", key: "bit_spec") { value }
    series: metafield(namespace: "beyblade", key: "series") { value }
    modelNumber: metafield(namespace: "beyblade", key: "model_number") { value }
    condition: metafield(namespace: "beyblade", key: "condition") { value }
    ebayCondition: metafield(namespace: "ebay", key: "condition") { value }
    isLimitedEdition: metafield(namespace: "beyblade", key: "is_limited_edition") { value }
    generation: metafield(namespace: "beyblade", key: "generation") { value }
    handlingDays: metafield(namespace: "shipping", key: "handling_days") { value }
    inHand: metafield(namespace: "shipping", key: "in_hand") { value }
  }
  ${PRODUCT_VARIANT_FRAGMENT}
` as const;

const PRODUCT_QUERY = `#graphql
  query Product(
    $country: CountryCode
    $handle: String!
    $language: LanguageCode
    $selectedOptions: [SelectedOptionInput!]!
  ) @inContext(country: $country, language: $language) {
    product(handle: $handle) {
      ...Product
    }
  }
  ${PRODUCT_FRAGMENT}
` as const;

const VARIANT_STOCK_QUERY = `#graphql
  query VariantStock($id: ID!, $country: CountryCode, $language: LanguageCode)
    @inContext(country: $country, language: $language) {
    node(id: $id) {
      ... on ProductVariant {
        quantityAvailable
      }
    }
  }
` as const;

const SHELF_PRODUCTS_QUERY = `#graphql
  ${MONEY_FRAGMENT}
  ${PRODUCT_ITEM_FRAGMENT}
  query ShelfProducts(
    $handle: String!
    $country: CountryCode
    $language: LanguageCode
  ) @inContext(country: $country, language: $language) {
    collection(handle: $handle) {
      products(first: 9, sortKey: CREATED, reverse: true) {
        nodes {
          ...ProductItem
        }
      }
    }
  }
` as const;

const RELATED_PRODUCTS_QUERY = `#graphql
  ${MONEY_FRAGMENT}
  ${PRODUCT_ITEM_FRAGMENT}
  query RelatedProducts(
    $productId: ID!
    $country: CountryCode
    $language: LanguageCode
  ) @inContext(country: $country, language: $language) {
    productRecommendations(productId: $productId) {
      ...ProductItem
    }
  }
` as const;

/**
 * Product JSON-LD for rich results.
 *
 * Only facts carried by the product data are emitted: no invented brand.
 * Shipping (free-standard destinations) and the return policy come from
 * lib/structured-data.ts (shipping.ts facts, as shown on the page).
 * itemCondition: factory-sealed = New, everything else = Used.
 */
function buildProductJsonLd({
  product,
  productUrl,
  images,
  sku,
  barcode,
  variantId,
  handlingDays,
  serviceValue,
  price,
  currency,
  available,
  preOrder,
  compareAtPrice,
  siteUrl,
}: {
  product:
    | (BeyMetafields & {
        title?: string;
        description?: string;
        descriptionHtml?: string;
        vendor?: string;
        tags?: string[];
      })
    | undefined;
  productUrl: string;
  images: string[];
  sku: string | undefined;
  barcode?: string | null;
  variantId?: string | null;
  handlingDays: number | null;
  serviceValue?: string | null;
  price: string;
  currency: string;
  available: boolean;
  /** Pre-orders only (~/lib/pre-order-state). */
  preOrder: PreOrderState | null;
  /** The price before a sale, when the version has one. */
  compareAtPrice?: string | null;
  siteUrl: string;
}) {
  const bey: BeyMetafields = product ?? {};
  const additionalProperty = getBeyDetailRows(bey).map((r) => ({
    '@type': 'PropertyValue' as const,
    name: r.label,
    value: r.value,
  }));
  const condition = getItemCondition(bey);

  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product?.title,
    description:
      htmlToPlainText(product?.descriptionHtml) || product?.description,
    image: images,
    url: productUrl,
    sku: offerSku(sku, variantId),
    ...(barcode &&
      /^(?:\d{8}|\d{12,14})$/.test(barcode) &&
      // 複数の商品で同じ JAN (ランダム封入のシリーズの JAN 等) は GTIN として出さない (shared-barcodes.ts)
      !SHARED_BARCODES.has(barcode) && {
        [`gtin${barcode.length}`]: barcode,
      }),
    // 店の名前・Unbranded は出さない、表記ゆれはそろえる (feed と同じ app/lib/brand.ts)
    ...(brandName(product?.vendor) && {
      brand: {'@type': 'Brand', name: brandName(product?.vendor)},
    }),
    category: GOOGLE_PRODUCT_CATEGORY,
    ...(additionalProperty.length > 0 && {additionalProperty}),
    offers: {
      '@type': 'Offer',
      url: productUrl,
      price: parseFloat(price),
      priceCurrency: currency,
      ...strikethroughPrice(price, compareAtPrice, currency),
      ...(condition && {itemCondition: condition.schema}),
      ...offerAvailability(available, preOrder),
      ...offerPolicies({
        siteUrl,
        currency,
        handlingDays,
        serviceValue,
        preorder: isPreOrderProduct(product),
        itemCondition: condition?.schema,
      }),
      seller: {
        '@type': 'Organization',
        name: SITE.name,
        url: siteUrl,
      },
    },
  };
}

/**
 * JSON-LD の image: 選んだ variant の写真を先頭に、商品の全写真 (元の正方形・重複なし)。
 * 2026-12-15 seo-agentic の点検 #5 (業務台帳 #3368)。
 */
function jsonLdImages(
  first: string,
  media:
    | ReadonlyArray<{__typename?: string; image?: {url?: string | null} | null}>
    | undefined,
): string[] {
  const urls = [first, ...(media ?? []).map((m) => m.image?.url ?? '')];
  return [...new Set(urls.filter(Boolean))];
}

/**
 * Returns the SKU only if it looks valid.
 * Rejects: empty, too short, ends with hyphen (= truncated by Shopify 40-char limit),
 * placeholder patterns like "SKU" or "TSV-".
 */
function sanitizeSku(sku: string | null | undefined): string | undefined {
  if (!sku) return undefined;
  const trimmed = sku.trim();
  if (trimmed.length < 4) return undefined;
  if (trimmed.endsWith('-')) return undefined;
  if (/^(sku|na|tbd|placeholder)$/i.test(trimmed)) return undefined;
  return trimmed;
}

/** Product <title>: see ~/lib/meta-title (keeps model code, condition, Pre-order and series; 2026-12-23 A1). */
function buildMetaTitle(productTitle: string, seoTitle?: string): string {
  if (!productTitle && !seoTitle) return SITE.name;
  return buildMetaTitleLib(productTitle, seoTitle, SITE.shortName);
}

/**
 * Meta description (SEO 欄が空の時だけ): title, grade / condition, origin. < 160 chars.
 */
function buildProductMetaDescription({
  title,
  available,
  bey,
}: {
  title: string;
  available?: boolean;
  bey: BeyMetafields;
}): string {
  const parts: string[] = [];
  const trimmedTitle = title.replace(/\s*—.*$/, '').trim();
  // 値段は書かない (変わるため、RULES.md §3。2026-12-01 #1620)
  parts.push(trimmedTitle);
  const model = metaValue(bey.modelNumber);
  if (model) parts.push(`Model ${model}, Japanese version`);
  parts.push(available === false ? 'Currently sold out' : 'Ships from Japan');
  const full = parts.join('. ') + '.';
  return full.length > 160 ? full.substring(0, 157) + '...' : full;
}

/** Model number and version, above Add to cart. */
function KeyFacts({product}: {product: BeyMetafields}) {
  const model = metaValue(product.modelNumber);
  const series = metaValue(product.series);
  if (!model && !series) return null;
  return (
    <section
      aria-label="Key facts"
      className="flex flex-col gap-2 rounded-[4px] border border-vault-700 bg-vault-800 p-4 text-sm"
    >
      {model && (
        <div className="flex items-center gap-2.5">
          <span className="rounded-[3px] bg-holo-500 px-2 py-0.5 font-mono text-[13px] font-medium text-white">
            {model}
          </span>
          <span className="font-semibold text-chrome-200">
            Japanese version
          </span>
        </div>
      )}
      {series && <span>Series: {series}</span>}
    </section>
  );
}

function DetailsTable({product}: {product: BeyMetafields}) {
  const rows = getBeyDetailRows(product);
  if (rows.length === 0) return null;
  return (
    <section>
      <h2 className="mb-3 mt-0 text-xl font-bold text-chrome-200">Details</h2>
      <dl className="m-0 rounded-[4px] border border-vault-700 bg-white">
        {rows.map((r) => (
          <div
            key={r.label}
            className="grid grid-cols-3 border-b border-vault-700 px-4 py-[11px] text-sm last:border-b-0"
          >
            <dt className="text-chrome-400">{r.label}</dt>
            <dd
              className={
                r.mono
                  ? 'col-span-2 m-0 font-mono text-chrome-200'
                  : 'col-span-2 m-0 text-chrome-200'
              }
            >
              {r.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function isPreOrderProduct(
  product: {tags?: string[] | null} | undefined | null,
): boolean {
  return product?.tags?.some((t) => t.toLowerCase() === 'pre-order') ?? false;
}

/** Parts products: the builder that adds a Blade, Ratchet and Bit together. */
function BuilderLink() {
  return (
    <Link
      to={PARTS_BUILDER.path}
      prefetch="intent"
      data-builder-link
      className="flex items-center justify-between gap-3 rounded-[4px] border border-holo-500 bg-white px-4 py-3 text-sm text-chrome-200 hover:bg-vault-900"
    >
      <span>
        <b className="font-semibold">Build a full Beyblade:</b> pick a Blade,
        Ratchet and Bit together and add them as a set.
        {PARTS_DISCOUNT.live && (
          <span className="mt-1 block font-semibold text-holo-500">
            {PARTS_DISCOUNT_LINE}.
          </span>
        )}
      </span>
      <span className="shrink-0 font-semibold text-holo-500">Build →</span>
    </Link>
  );
}
