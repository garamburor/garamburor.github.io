import { useEffect, useRef, useState } from 'react';
import { openAudio } from '../../../audio/siteAudio';
import { content } from '../../../content';
import { formatTime } from '../tp7Transport';
import styles from './Finder.module.css';

/**
 * The TP-7's songs as a list. They play into the site's shared audio, like the
 * Sequencer and APC synth, and stop when the project is left.
 */
export function SongPlayer() {
  const { songs } = content.work.tp7;
  const audio = useRef<HTMLAudioElement>(null);
  const connected = useRef<AudioContext>(null);
  const [current, setCurrent] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);

  // Stop loading and playing when it disappears
  useEffect(() => {
    const element = audio.current!;
    return () => element.pause();
  }, []);

  const start = (index: number) => {
    const element = audio.current!;
    const { ctx, bus } = openAudio();
    // An element can be connected only once
    if (!connected.current) {
      ctx.createMediaElementSource(element).connect(bus);
      connected.current = ctx;
    }
    if (index !== current) {
      element.src = songs[index]!.url;
      setCurrent(index);
      setTime(0);
      setDuration(0);
    }
    element.play().catch(() => setPlaying(false));
  };

  const toggle = (index: number) => {
    if (index === current && playing) audio.current!.pause();
    else start(index);
  };

  return (
    <div className={styles.songs}>
      <audio
        ref={audio}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => current + 1 < songs.length && start(current + 1)}
        onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
        onDurationChange={(event) => setDuration(event.currentTarget.duration || 0)}
      />
      <ol>
        {songs.map(({ title }, i) => (
          <li key={title} data-current={i === current}>
            <button
              type="button"
              aria-label={`${i === current && playing ? 'Pause' : 'Play'} ${title}`}
              onClick={() => toggle(i)}
            >
              <svg viewBox="0 0 12 12" aria-hidden="true">
                <path
                  d={i === current && playing ? 'M2 1H5V11H2ZM7 1H10V11H7Z' : 'M2 1L11 6L2 11Z'}
                />
              </svg>
              <span>{title}</span>
              {i === current && (
                <span className={styles.songTime}>
                  {formatTime(time)} / {formatTime(duration)}
                </span>
              )}
            </button>
            {i === current && (
              <input
                type="range"
                aria-label={`Position in ${title}`}
                min={0}
                max={duration || 1}
                step={0.1}
                value={time}
                onChange={(event) => {
                  audio.current!.currentTime = Number(event.target.value);
                  setTime(Number(event.target.value));
                }}
              />
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
