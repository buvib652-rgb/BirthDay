import React, { useEffect, useRef, useState } from 'react';
import SparkleIcon from '../icons/SparkleIcon';

const PREPARATION_MS = 1000;
const MISSED_TRIGGER_TOLERANCE_MS = 5000;
const PLAYED_DATE_KEY = 'birthday-voice-played-date';

const getParts = (timestamp, formatter) => {
  const values = {};
  formatter.formatToParts(new Date(timestamp)).forEach(({ type, value }) => {
    if (type !== 'literal') values[type] = value;
  });
  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
    hour: Number(values.hour),
    minute: Number(values.minute),
    second: Number(values.second),
  };
};

const dateKey = ({ year, month, day }) =>
  `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

const getTimeZoneDate = (year, month, day, hour, minute, formatter) => {
  const desired = Date.UTC(year, month - 1, day, hour, minute);
  let candidate = desired;

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const parts = getParts(candidate, formatter);
    const represented = Date.UTC(
      parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second
    );
    const adjustment = desired - represented;
    if (adjustment === 0) return candidate;
    candidate += adjustment;
  }

  const requestedDate = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  let firstValidAfterGap = null;
  for (let timestamp = candidate - 3 * 60 * 60 * 1000;
    timestamp <= candidate + 3 * 60 * 60 * 1000;
    timestamp += 60 * 1000) {
    const parts = getParts(timestamp, formatter);
    if (dateKey(parts) !== requestedDate) continue;
    const minuteOfDay = parts.hour * 60 + parts.minute;
    if (minuteOfDay === hour * 60 + minute && parts.second === 0) return timestamp;
    if (minuteOfDay > hour * 60 + minute && firstValidAfterGap === null) {
      firstValidAfterGap = timestamp - (parts.second * 1000);
    }
  }
  return firstValidAfterGap ?? candidate;
};

const getNextOccurrence = (now, time, formatter, lastPlayedDate) => {
  const [hour, minute] = time.split(':').map(Number);
  const today = getParts(now, formatter);
  let target = getTimeZoneDate(today.year, today.month, today.day, hour, minute, formatter);
  let targetDate = { ...today };

  if (target <= now || dateKey(today) === lastPlayedDate) {
    const nextDay = new Date(Date.UTC(today.year, today.month - 1, today.day + 1));
    targetDate = {
      year: nextDay.getUTCFullYear(),
      month: nextDay.getUTCMonth() + 1,
      day: nextDay.getUTCDate(),
    };
    target = getTimeZoneDate(
      targetDate.year, targetDate.month, targetDate.day, hour, minute, formatter
    );
  }

  return { timestamp: target, date: dateKey(targetDate) };
};

export default function CountdownSection({
  onMidnight,
  onPrepare,
  triggerTime = '00:00',
  timeZone = '',
}) {
  const [timeLeft, setTimeLeft] = useState({ hours: '00', minutes: '00', seconds: '00' });
  const [isDone, setIsDone] = useState(false);
  const [showRomanticCue, setShowRomanticCue] = useState(false);
  const onMidnightRef = useRef(onMidnight);
  const onPrepareRef = useRef(onPrepare);
  useEffect(() => { onMidnightRef.current = onMidnight; }, [onMidnight]);
  useEffect(() => { onPrepareRef.current = onPrepare; }, [onPrepare]);

  useEffect(() => {
    const validTime = /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(triggerTime) ? triggerTime : '00:00';
    let formatter;
    try {
      formatter = new Intl.DateTimeFormat('en-CA', {
        timeZone: timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
      });
    } catch (error) {
      console.warn('Invalid birthday timezone; using the browser timezone:', error);
      formatter = new Intl.DateTimeFormat('en-CA', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
      });
    }

    const storageKey = `${PLAYED_DATE_KEY}:${timeZone || 'local'}`;
    let lastPlayedDate = '';
    try {
      lastPlayedDate = localStorage.getItem(storageKey) || '';
    } catch (error) {
      console.warn('Could not read the birthday playback schedule:', error);
    }

    let next = getNextOccurrence(Date.now(), validTime, formatter, lastPlayedDate);
    let prepared = false;
    let completed = false;
    let lastDisplaySecond = -1;
    setIsDone(false);

    const fireTrigger = () => {
      if (completed) return;
      completed = true;
      setShowRomanticCue(false);
      setTimeLeft({ hours: '00', minutes: '00', seconds: '00' });
      setIsDone(true);
      try {
        localStorage.setItem(storageKey, next.date);
      } catch (error) {
        console.warn('Could not persist the birthday playback schedule:', error);
      }
      if (onMidnightRef.current) onMidnightRef.current();
    };

    const updateCountdown = () => {
      const now = Date.now();
      const remaining = next.timestamp - now;

      if (remaining <= 0) {
        if (remaining >= -MISSED_TRIGGER_TOLERANCE_MS && !completed) {
          fireTrigger();
          clearInterval(timer);
          return;
        }

        next = getNextOccurrence(now, validTime, formatter, lastPlayedDate);
        prepared = false;
        setShowRomanticCue(false);
      }

      const untilTrigger = next.timestamp - now;
      if (untilTrigger <= PREPARATION_MS && untilTrigger > 0 && !prepared) {
        prepared = true;
        setShowRomanticCue(true);
        if (onPrepareRef.current) onPrepareRef.current();
      }

      const secondsRemaining = Math.max(0, Math.floor(untilTrigger / 1000));
      if (secondsRemaining !== lastDisplaySecond) {
        lastDisplaySecond = secondsRemaining;
        const hours = Math.floor(secondsRemaining / 3600);
        const minutes = Math.floor((secondsRemaining % 3600) / 60);
        const seconds = secondsRemaining % 60;
        setTimeLeft({
          hours: String(hours).padStart(2, '0'),
          minutes: String(minutes).padStart(2, '0'),
          seconds: String(seconds).padStart(2, '0'),
        });
      }
    };

    updateCountdown();
    const timer = setInterval(updateCountdown, 200);

    window.__simulateCountdownMidnight = () => {
      setShowRomanticCue(true);
      if (onPrepareRef.current) onPrepareRef.current();
      fireTrigger();
      clearInterval(timer);
    };

    return () => {
      clearInterval(timer);
      delete window.__simulateCountdownMidnight;
    };
  }, [triggerTime, timeZone]);

  return (
    <section id="countdown-section" className="section" data-section="countdown" aria-label="Birthday Countdown">
      {showRomanticCue && (
        <div className="voice-romance-cue" aria-hidden="true">
          <span className="voice-romance-heart">♥</span>
          <span className="voice-romance-particle voice-romance-particle-one">♥</span>
          <span className="voice-romance-particle voice-romance-particle-two">♥</span>
          <span className="voice-romance-particle voice-romance-particle-three">♥</span>
        </div>
      )}
      <div className="countdown-wrapper fade-in-section visible" data-aos="fade-up">
        <h2 className="section-title">The Midnight Magic</h2>
        <div className="section-divider"></div>
        <p className="countdown-label">Until Your Special Moment Arrives...</p>

        <div id="countdown-display">
          <div className="countdown-grid">
            <div className="countdown-item">
              <div className="countdown-box">
                <span className="countdown-number" id="cd-hours">{timeLeft.hours}</span>
              </div>
              <span className="countdown-label-small">Hours</span>
            </div>

            <div className="countdown-colon">:</div>

            <div className="countdown-item">
              <div className="countdown-box">
                <span className="countdown-number" id="cd-minutes">{timeLeft.minutes}</span>
              </div>
              <span className="countdown-label-small">Minutes</span>
            </div>

            <div className="countdown-colon">:</div>

            <div className="countdown-item">
              <div className="countdown-box">
                <span className="countdown-number" id="cd-seconds">{timeLeft.seconds}</span>
              </div>
              <span className="countdown-label-small">Seconds</span>
            </div>
          </div>
        </div>

        {isDone && (
          <div id="countdown-done" style={{ marginTop: '30px' }}>
            <p className="section-subtitle"><SparkleIcon size="1.2em" style={{ marginRight: '6px' }} /> The magical moment has arrived!</p>
          </div>
        )}
      </div>
    </section>
  );
}
