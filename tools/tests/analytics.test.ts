import { describe, expect, it } from 'vitest';
import { withoutFragment } from '@lib/analytics';

describe('withoutFragment (what Vercel Analytics and Speed Insights record)', () => {
  it("drops a URL's fragment and keeps the rest of the event", () => {
    expect(withoutFragment({ type: 'pageview', url: 'https://neolevelup.vercel.app/#oauth_code=abc&state=xyz' })).toEqual({
      type: 'pageview',
      url: 'https://neolevelup.vercel.app/',
    });
    expect(withoutFragment({ type: 'vital', url: 'https://neolevelup.vercel.app/java/generics?tab=1#bounds' }).url).toBe(
      'https://neolevelup.vercel.app/java/generics?tab=1',
    );
  });

  it('leaves an event without a fragment as it is', () => {
    const event = { type: 'pageview', url: 'https://neolevelup.vercel.app/learn' };
    expect(withoutFragment(event)).toBe(event);
  });
});
