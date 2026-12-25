import type {CartLineInput} from '@shopify/hydrogen/storefront-api-types';
import type {HydrogenCart} from '@shopify/hydrogen';

/**
 * Add lines, starting a new cart when the one in the cookie is gone. The
 * cookie now lives for two weeks, and Shopify may have closed that cart in the
 * meantime (an order was placed, or it expired): the add then answers with no
 * cart at all.
 */
export async function addLinesOrNewCart(
  cart: HydrogenCart,
  lines: CartLineInput[],
) {
  const added = await cart.addLines(lines);
  return added.cart || !lines.length ? added : cart.create({lines});
}
