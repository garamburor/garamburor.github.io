import type { Ref } from 'react';
import { content } from '../../content';
import styles from './About.module.css';

/** Step 2: the experience table. Its rows' Reveal and Conceal follow the scroll (see AboutPage). */
export function ExperienceStep({ ref }: { ref: Ref<HTMLTableElement> }) {
  const { heading, jobs, resume, linkedin } = content.about.experience;

  const external = { target: '_blank', rel: 'noopener noreferrer' };

  return (
    <table ref={ref} className={styles.table}>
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
