/**
 * Runs BEFORE the router (imported first in main.tsx): a link from a Supabase e-mail lands on
 * "/#access_token=…&type=…". The hash router would read that as a route ("page doesn't exist"), so the
 * tokens are taken out here and the address becomes "#/account" before the router is created.
 */
import { sessionFromHash } from "./supabase";

export const capturedLink = typeof location !== "undefined" ? sessionFromHash(location.hash) : null;
if (capturedLink) history.replaceState(null, "", location.pathname + location.search + "#/account");
