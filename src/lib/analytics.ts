/**
 * For Vercel Web Analytics and Speed Insights (their `beforeSend`): the event without the URL's
 * fragment. Right after a Google sign-in the fragment holds a one-time sign-in code
 * (`#oauth_code=…&state=…`), and the analytics scripts can report the URL before the app clears it.
 */
export const withoutFragment = <T extends { url: string }>(event: T): T => {
  const hash = event.url.indexOf('#');
  return hash < 0 ? event : { ...event, url: event.url.slice(0, hash) };
};
