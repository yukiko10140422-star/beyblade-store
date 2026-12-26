import {getItemCondition, type BeyMetafields} from './bey-attributes';

/**
 * Is this cart item sold in a condition other than New? Same test as the
 * product page and its structured data (getItemCondition), so the cart's
 * Returns row agrees with the refund policy. false while the fields are not
 * loaded yet (a line that is still being added) or not stated.
 */
export function isUsedLine(product: object): boolean {
  return getItemCondition(product as BeyMetafields)?.og === 'used';
}
