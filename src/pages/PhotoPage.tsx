import { content } from '../content';
import { PhotoSphere } from './photo/PhotoSphere';
import type { PageProps } from './types';
import { useInstantTransitions } from './useInstantTransitions';

/**
 * Photo: the Photo sphere fills the Page. Reached from the Instax stack on Work.
 * Exit and Enter are instant, as on the Legacy site.
 */
export default function PhotoPage(props: PageProps) {
  useInstantTransitions(props);
  return <PhotoSphere photos={content.photo.photos} />;
}
