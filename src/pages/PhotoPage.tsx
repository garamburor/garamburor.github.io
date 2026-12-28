import { content } from '../content';
import { PhotoSphere } from './photo/PhotoSphere';
import type { PageProps } from './types';

/**
 * Photo: the Photo sphere fills the Page. Reached from the Instax stack on Work,
 * whose last squares fly to the photos' places on it, and back. By URL the
 * squares fade in first; to the other Pages, more squares cover the window.
 */
export default function PhotoPage(props: PageProps) {
  return <PhotoSphere photos={content.photo.photos} {...props} />;
}
