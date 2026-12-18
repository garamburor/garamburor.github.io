import { useEffect, useRef } from 'react';
import { content } from '../../content';
import styles from './About.module.css';
import type { StepProps } from './types';

// Row animations, unchanged from the Legacy site: each row rises, fades in and
// draws its top line, 100 ms after the previous one.
const ROW_IN: Keyframe[] = [
  {
    transform: 'translateY(10dvh)',
    opacity: '0',
    width: '0%',
    borderTopColor: 'rgba(255,255,255,0)',
  },
  { transform: 'translateY(0%)', opacity: '0.5', width: '0%' },
  { opacity: '0.6', width: '1%', borderTopColor: 'rgba(255,255,255,0)' },
  { opacity: '1', width: '100%', borderTopColor: 'var(--about-tx-color)' },
];
const ROW_OUT: Keyframe[] = [
  {
    transform: 'translateY(0%)',
    opacity: '1',
    width: '100%',
    borderTopColor: 'var(--about-tx-color)',
  },
  {
    transform: 'translateY(0%)',
    opacity: '0.6',
    width: '50%',
    borderTopColor: 'rgba(255,255,255,0)',
  },
  { transform: 'translateY(-5dvh)', opacity: '0.5', width: '1%' },
  {
    transform: 'translateY(-10dvh)',
    opacity: '0',
    width: '0%',
    borderTopColor: 'rgba(255,255,255,0)',
  },
];

/** Step 2: the experience table. */
export function ExperienceStep({ shown, step, onSettled }: StepProps) {
  const table = useRef<HTMLTableElement>(null);
  const { heading, jobs, resume, linkedin } = content.about.experience;

  useEffect(() => {
    const el = table.current;
    // Already where it should be (e.g. starts hidden).
    const lastRow = el?.rows[el.rows.length - 1];
    if (!el || !lastRow) return;
    if (Number(getComputedStyle(lastRow).opacity) === (shown ? 1 : 0)) {
      onSettled(step, shown); // nothing to animate, but still report it
      return;
    }

    const animations = Array.from(el.rows).map((row, i) =>
      row.animate(shown ? ROW_IN : ROW_OUT, {
        duration: 300,
        delay: i * 100,
        easing: 'ease-in',
        fill: 'both',
      }),
    );
    // Settled when the last row has finished.
    animations
      .at(-1)
      ?.finished.then(() => onSettled(step, shown))
      .catch(() => undefined);
    return () => animations.forEach((animation) => animation.cancel());
  }, [shown, step, onSettled]);

  const external = { target: '_blank', rel: 'noopener noreferrer' };

  return (
    <table ref={table} className={styles.table}>
      <thead>
        <tr>
          <th>{heading}</th>
          <th> </th>
        </tr>
      </thead>
      <tbody>
        {jobs.map((job) => [
          <tr key={`${job.company}-main`} className={styles.jobMain}>
            <td className={styles.jobTitle}>{job.title}</td>
            <td className={styles.jobDate}>{job.dates}</td>
          </tr>,
          <tr key={`${job.company}-detail`} className={styles.jobDetail}>
            <td className={styles.jobTitle}>
              <a href={job.companyUrl} {...external}>
                {job.company}
              </a>
            </td>
            <td className={styles.jobDate}>{job.location}</td>
          </tr>,
        ])}
        <tr className={styles.jobMain}>
          <td className={styles.jobTitle}>
            <a className={styles.jobRef} href={resume.url} {...external}>
              {resume.label}
            </a>
          </td>
          <td className={styles.jobDate}>
            <a className={styles.jobRef} href={linkedin.url} {...external}>
              {linkedin.label}
            </a>
          </td>
        </tr>
      </tbody>
    </table>
  );
}
