import {useLoaderData, data, type HeadersFunction} from 'react-router';
import type {Route} from './+types/cart';
import type {CartQueryDataReturn} from '@shopify/hydrogen';
import {CartForm} from '@shopify/hydrogen';
import {CartMain} from '~/components/CartMain';
import {addLinesOrNewCart} from '~/lib/cart-add';
import {keepOwnLines} from '~/lib/own-lines';

export const meta: Route.MetaFunction = () => {
  return [{title: 'Your cart | Tokyo Spin Vault'}];
};

export const headers: HeadersFunction = ({actionHeaders}) => actionHeaders;

export async function action({request, context}: Route.ActionArgs) {
  const {cart} = context;

  const formData = await request.formData();

  const {action, inputs} = CartForm.getFormInput(formData);

  if (!action) {
    throw new Error('No action provided');
  }

  let status = 200;
  let result: CartQueryDataReturn;

  switch (action) {
    case CartForm.ACTIONS.LinesAdd:
      // Only this site's products (shared storefront).
      result = await addLinesOrNewCart(
        cart,
        await keepOwnLines(context.storefront, inputs.lines),
      );
      break;
    case CartForm.ACTIONS.LinesUpdate:
      result = await cart.updateLines(inputs.lines);
      break;
    case CartForm.ACTIONS.LinesRemove:
      result = await cart.removeLines(inputs.lineIds);
      break;
    case CartForm.ACTIONS.DiscountCodesUpdate: {
      const formDiscountCode = inputs.discountCode;

      // User inputted discount code
      const discountCodes = (
        formDiscountCode ? [formDiscountCode] : []
      ) as string[];

      // Combine discount codes already applied on cart
      discountCodes.push(...inputs.discountCodes);

      result = await cart.updateDiscountCodes(discountCodes);
      // A code Shopify does not know is not kept on the cart; the answer
      // (its warnings) still goes back to the form.
      if (
        formDiscountCode &&
        result.warnings?.some((w) => w.code === 'DISCOUNT_NOT_FOUND')
      ) {
        const kept = await cart.updateDiscountCodes(
          inputs.discountCodes as string[],
        );
        result = {...kept, warnings: result.warnings};
      }
      break;
    }
    case CartForm.ACTIONS.GiftCardCodesAdd: {
      const formGiftCardCode = inputs.giftCardCode;

      const giftCardCodes = (
        formGiftCardCode ? [formGiftCardCode] : []
      ) as string[];

      result = await cart.addGiftCardCodes(giftCardCodes);
      break;
    }
    case CartForm.ACTIONS.GiftCardCodesRemove: {
      const appliedGiftCardIds = inputs.giftCardCodes as string[];
      result = await cart.removeGiftCardCodes(appliedGiftCardIds);
      break;
    }
    case CartForm.ACTIONS.BuyerIdentityUpdate: {
      result = await cart.updateBuyerIdentity({
        ...inputs.buyerIdentity,
      });
      break;
    }
    default:
      throw new Error(`${action} cart action is not defined`);
  }

  // A visitor can change country with an existing cart. Never replace cart lines.
  const countryCode = context.storefront.i18n.country;
  const current = result?.cart?.buyerIdentity?.countryCode;
  if (action === CartForm.ACTIONS.LinesAdd && result?.cart && !result.errors?.length &&
      current !== countryCode && (current === 'SG' || countryCode === 'SG')) {
    const localized = await cart.updateBuyerIdentity({countryCode}, {cartId: result.cart.id});
    if (localized.cart && !localized.errors?.length) {
      result = {...result, cart: localized.cart};
    }
  }

  const cartId = result?.cart?.id;
  const headers = cartId ? cart.setCartId(result.cart.id) : new Headers();
  const {cart: cartResult, errors, warnings} = result;

  const redirectTo = formData.get('redirectTo') ?? null;
  if (typeof redirectTo === 'string') {
    status = 303;
    headers.set('Location', redirectTo);
  }

  return data(
    {
      cart: cartResult,
      errors,
      warnings,
      analytics: {
        cartId,
      },
    },
    {status, headers},
  );
}

export async function loader({context}: Route.LoaderArgs) {
  const {cart} = context;
  return await cart.get();
}

export default function Cart() {
  const cart = useLoaderData<typeof loader>();

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 md:py-16">
      <h1 className="font-heading text-2xl md:text-3xl text-silver-metallic mb-8">
        Your cart
      </h1>
      <CartMain layout="page" cart={cart} />
    </div>
  );
}
