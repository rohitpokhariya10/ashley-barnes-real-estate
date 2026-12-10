/**
 * Provider-hosted property search — every setting lives in this file.
 *
 * The client-supplied SABOR search supplies its own filters and search behavior.
 * This site never fetches or stores listing data itself.
 *
 * Activation steps: "IDX property search" in the README.
 */

/**
 * - `auto`: checks `searchUrl` about every five minutes (see ./idx-availability.ts)
 *   and shows the `hosted` search once it is verifiably live; until then, `inactive`.
 *   It never switches on embedding.
 * - `inactive`: SABOR has not activated the search. The section shows a disabled
 *   preview of the filters and a link to check the official search.
 * - `hosted`: the search is live; a button opens it on the provider's site.
 * - `embed`: a provider-issued embed is configured; the search is
 *   framed in the page, with the hosted search kept as the fallback.
 */
export type IdxMode = "auto" | "inactive" | "hosted" | "embed";

const MODES: readonly IdxMode[] = ["auto", "inactive", "hosted", "embed"];

export type IdxConfig = {
  mode: IdxMode;
  /** Provider named in the section copy and the frame title. */
  provider: string;
  /** Official hosted search, also available beside the inactive preview. */
  searchUrl: string;
  /** Frame `src` taken from the provider's supplied embed code. */
  embedUrl: string | null;
  /** Attribution or disclaimer the provider requires beside the search, copied verbatim. */
  disclaimer: string | null;
};

export const idxConfig: IdxConfig = {
  /** Restore the full filter preview while SABOR activation is pending. */
  mode: "inactive",
  provider: "SABOR",
  searchUrl: "https://sabor-idx.connectmls.com/idx/spr/60F98AE5A0D0D516E063AA01110ABFC1/search",
  embedUrl: null,
  disclaimer: null,
};

/** What the section renders. Only valid, fully configured states reach the page. */
export type IdxSearch =
  | { mode: "auto"; provider: string; searchUrl: string; disclaimer: string | null }
  | { mode: "inactive"; provider: string; searchUrl: string | null }
  | { mode: "hosted"; provider: string; searchUrl: string; disclaimer: string | null }
  | { mode: "embed"; provider: string; searchUrl: string; embedUrl: string; disclaimer: string | null };

type Env = Record<string, string | undefined>;

/**
 * Optional per-deployment overrides, read by the build and the running server: `IDX_MODE`,
 * `IDX_SEARCH_URL` and `IDX_EMBED_URL`. Useful for trying `embed` on a preview
 * deployment before changing `idxConfig` for production.
 */
export function applyIdxEnv(config: IdxConfig, env: Env): IdxConfig {
  const mode = env.IDX_MODE?.trim();
  const known = MODES.find((m) => m === mode);
  if (mode && !known) console.warn(`[idx] Ignoring IDX_MODE="${mode}" (expected ${MODES.join(", ")}).`);
  return {
    ...config,
    mode: known ?? config.mode,
    searchUrl: env.IDX_SEARCH_URL?.trim() || config.searchUrl,
    embedUrl: env.IDX_EMBED_URL?.trim() || config.embedUrl,
  };
}

function isHttpsUrl(value: string | null): value is string {
  if (!value) return false;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

/** Never resolves to a broken state: an incomplete setup falls back to the next safest mode. */
export function resolveIdxSearch(config: IdxConfig): IdxSearch {
  const { mode, provider, searchUrl, embedUrl, disclaimer } = config;
  if (mode === "inactive") return { mode, provider, searchUrl: isHttpsUrl(searchUrl) ? searchUrl : null };
  if (!isHttpsUrl(searchUrl)) {
    console.warn("[idx] searchUrl must be an https URL; showing the inactive state.");
    return { mode: "inactive", provider, searchUrl: null };
  }
  if (mode === "auto") return { mode, provider, searchUrl, disclaimer };
  if (mode === "embed") {
    if (isHttpsUrl(embedUrl)) return { mode, provider, searchUrl, embedUrl, disclaimer };
    console.warn("[idx] embed mode needs an https embedUrl; showing the hosted search link instead.");
  }
  return { mode: "hosted", provider, searchUrl, disclaimer };
}

export const idxSearch = resolveIdxSearch(applyIdxEnv(idxConfig, process.env));
