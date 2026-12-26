import { useNavigate } from 'react-router';
import { content } from '../../content';
import { usePreloader } from '../../navigation/PreloaderContext';
import { pulse } from './pulse';
import styles from './Work.module.css';

const FRAMES = [styles.frame3, styles.frame2, styles.frame1];

/**
 * The Instax stack: three photos and a tooltip. Clicking a photo or the tooltip
 * opens the Photo Page; hovering starts loading it.
 */
export function InstaxStack() {
  const navigate = useNavigate();
  const preloader = usePreloader();
  const { instax, photoTooltip } = content.work;
  const open = () => navigate('/photo');

  return (
    <div className={styles.photos}>
      <div
        className={styles.stack}
        onPointerEnter={(event) => {
          preloader.request('photo');
          pulse(event);
        }}
      >
        {instax.map((src, i) => (
          <div key={src} className={`${styles.instax} ${FRAMES[i]}`} onClick={open}>
            <img className={styles.photo} src={src} alt="" />
          </div>
        ))}
        <div className={styles.tooltip} onClick={open}>
          {photoTooltip}
        </div>
      </div>
    </div>
  );
}
