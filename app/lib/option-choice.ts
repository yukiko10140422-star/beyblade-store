import {useState} from 'react';
import {useLocation} from 'react-router';

/**
 * Which options (Color, Rank …) the shopper has chosen on a product page. The
 * page always shows one version as selected, and the address gets it too, so
 * "selected" does not mean "chosen": a tap on an option, or a link that already
 * names it, does (owner 2026-12-26). `missing` drives the bar at the bottom.
 */
export function useOptionChoice(
  productId: string,
  options: ReadonlyArray<{name: string; optionValues: readonly unknown[]}>,
) {
  const {search} = useLocation();
  const names = options
    .filter((o) => o.optionValues.length > 1)
    .map((o) => o.name);
  const fresh = () => ({
    productId,
    chosen: names.filter((n) => new URLSearchParams(search).has(n)),
  });
  const [state, setState] = useState(fresh);
  // Another product in the same tab starts again.
  const now = state.productId === productId ? state : fresh();
  if (now !== state) setState(now);
  return {
    chosen: now.chosen,
    missing: names.filter((n) => !now.chosen.includes(n)),
    choose: (name: string) =>
      setState((s) =>
        s.chosen.includes(name) ? s : {...s, chosen: [...s.chosen, name]},
      ),
  };
}
