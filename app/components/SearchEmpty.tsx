import {Link} from 'react-router';

const CHIP =
  'inline-flex h-11 items-center rounded-[4px] border border-vault-700 bg-white px-3 text-sm font-medium text-chrome-200 hover:border-holo-500';

/** A search with no result is never a dead end: words to try and shelves. */
export function SearchEmpty({
  term,
  examples,
  links,
}: {
  term: string;
  examples: readonly string[];
  links: ReadonlyArray<{to: string; label: string}>;
}) {
  return (
    <div className="max-w-xl" data-search-empty>
      <p className="mb-4 mt-0 text-base text-chrome-200">
        No results for &ldquo;{term}&rdquo;.
      </p>
      <p className="mb-2 mt-0 text-chrome-300">Try one of these searches:</p>
      <ul className="m-0 mb-6 flex list-none flex-wrap gap-2 p-0">
        {examples.map((q) => (
          <li key={q}>
            <Link to={`/search?q=${encodeURIComponent(q)}`} className={CHIP}>
              {q}
            </Link>
          </li>
        ))}
      </ul>
      <p className="mb-2 mt-0 text-chrome-300">Or browse:</p>
      <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
        {links.map((l) => (
          <li key={l.to}>
            <Link to={l.to} prefetch="intent" className={CHIP}>
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
