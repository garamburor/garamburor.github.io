import type { Ref } from 'react';
import { content } from '../../content';
import styles from './About.module.css';
import { ScrambleText } from '../../components/scramble/ScrambleText';

/** Step 2: the experience table. Its rows' Reveal and Conceal follow the scroll (see AboutPage). */
export function ExperienceStep({ ref }: { ref: Ref<HTMLTableElement> }) {
  const { heading, jobs, resume, linkedin } = content.about.experience;

  const external = { target: '_blank', rel: 'noopener noreferrer' };

  return (
    <table ref={ref} className={styles.table}>
      <thead>
        <tr>
          <th>
            <ScrambleText text={heading} />
          </th>
          <th> </th>
        </tr>
      </thead>
      <tbody>
        {jobs.map((job) => [
          <Rule key={`${job.company}-rule`} />,
          <tr key={`${job.company}-main`} className={styles.jobMain}>
            <td className={styles.jobTitle}>
              <ScrambleText text={job.title} />
            </td>
            <td className={styles.jobDate}>
              <ScrambleText text={job.dates} />
            </td>
          </tr>,
          <tr key={`${job.company}-detail`} className={styles.jobDetail}>
            <td className={styles.jobTitle}>
              <a href={job.companyUrl} {...external}>
                <ScrambleText text={job.company} />
              </a>
            </td>
            <td className={styles.jobDate}>
              <ScrambleText text={job.location} />
            </td>
          </tr>,
        ])}
        <Rule />
        <tr className={styles.jobMain}>
          <td className={styles.jobTitle}>
            <a className={styles.jobRef} href={resume.url} {...external}>
              <ScrambleText text={resume.label} />
            </a>
          </td>
          <td className={styles.jobDate}>
            <a className={styles.jobRef} href={linkedin.url} {...external}>
              <ScrambleText text={linkedin.label} />
            </a>
          </td>
        </tr>
      </tbody>
    </table>
  );
}

/**
 * The line above a job: a slim row of its own holding a 0.5 px line, so it is
 * drawn by an element that every browser can animate (Safari doesn't draw a
 * row's border in a collapsed table while the row moves or fades).
 */
function Rule() {
  return (
    <tr className={styles.ruleRow} aria-hidden="true">
      <td colSpan={2}>
        <div className={styles.rule} />
      </td>
    </tr>
  );
}
