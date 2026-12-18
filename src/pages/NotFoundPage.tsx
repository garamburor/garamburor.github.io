import type { PageProps } from './types';
import { useInstantTransitions } from './useInstantTransitions';

/** Not Found: the Banner carries "4O4" and the Nav stays; the Page itself is empty. */
export default function NotFoundPage(props: PageProps) {
  useInstantTransitions(props);
  return <section aria-label="Page not found" />;
}
