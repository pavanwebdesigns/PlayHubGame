import { GAMES_HOME } from '@/config/site';
import { pageMetadata } from '@/lib/seo';

/**
 * The home page of the free games. app/(site)/page.tsx still builds the same page at "/",
 * and publishing replaces that one file with the home page of PlayHub Brain.
 */
export { default } from '../page';

export const metadata = pageMetadata({
  title: 'Free Games to Play in Your Browser | PlayHubPlace',
  description:
    'Puzzles, racing, sports and more from PlayHubPlace. Pick a game and play it in your browser, with nothing to install.',
  path: GAMES_HOME,
  index: true,
  absoluteTitle: true,
});
