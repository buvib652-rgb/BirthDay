import React, {
  useEffect,
  useRef,
  useState,
  useCallback,
  forwardRef,
  useImperativeHandle,
} from 'react';
import { fetchMusicTrack, fetchVoiceMessage, getFullImageUrl } from '../services/api';

/**
 * MusicPlayer
 *
 * Exposes imperative playback and scheduled voice-sequence methods via ref
 * so the parent (SurpriseHome) can initialize audio synchronously inside user-gesture
 * click handlers, satisfying browser autoplay policies, and execute the synchronized
 * midnight surprise sequence (BGM fade-out -> Voice playback -> BGM restore).
 *
 * Props:
 *   isVisible  — controls CSS visibility class (does NOT start/stop audio)
 *   musicUrl   — optional pre-fetched audio URL from parent
 *   musicTitle — optional pre-fetched title from parent
 *   voiceUrl   — optional pre-fetched voice recording URL from parent
 */
const MusicPlayer = forwardRef(function MusicPlayer(
  { isVisible = true, musicUrl = null, musicTitle = null, voiceUrl = null },
  ref
) {
  const audioRef = useRef(null);
  const voiceRef = useRef(null);
  const srcLoadedRef = useRef('');
  const voiceSrcLoadedRef = useRef('');

  // Refs for animation frame IDs and flags to avoid race conditions and StrictMode double-triggers
  const midnightSequenceStartedRef = useRef(false);
  const voicePlayedRef = useRef(false);
  const sequenceWasPlayingRef = useRef(false);
  const fadeAnimFrameRef = useRef(null);
  const restoreAnimFrameRef = useRef(null);
  const previousVolumeRef = useRef(0.6);

  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(0.6);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);

  const [musicData, setMusicData] = useState({
    title: musicTitle || 'Our Song',
    url: musicUrl || '/assets/music/birthday.mp3',
  });

  const [dynamicVoiceUrl, setDynamicVoiceUrl] = useState(
    voiceUrl || '/assets/voice/happybirthday.mp3'
  );

  // Sync ref with current user volume setting
  useEffect(() => {
    if (!midnightSequenceStartedRef.current) previousVolumeRef.current = volume;
  }, [volume]);

  // ── When parent passes a pre-fetched URL, apply it immediately ──
  useEffect(() => {
    if (musicUrl && musicUrl !== musicData.url) {
      setMusicData({
        title: musicTitle || 'Our Song',
        url: musicUrl,
      });
    }
  }, [musicUrl, musicTitle]);

  useEffect(() => {
    if (voiceUrl && voiceUrl !== dynamicVoiceUrl) {
      setDynamicVoiceUrl(voiceUrl);
    }
  }, [voiceUrl]);

  // ── Fetch music from backend only if parent did NOT supply a URL ──
  useEffect(() => {
    if (musicUrl) return;
    fetchMusicTrack()
      .then((data) => {
        if (data && data.success && data.music && data.music.musicUrl) {
          setMusicData({
            title: data.music.title || 'Our Song',
            url: getFullImageUrl(data.music.musicUrl),
          });
        }
      })
      .catch(() => {});
  }, [musicUrl]);

  // ── Fetch voice message from backend only if parent did NOT supply a URL ──
  useEffect(() => {
    if (voiceUrl) return;
    fetchVoiceMessage()
      .then((data) => {
        if (data && data.success && data.voice && data.voice.audioUrl) {
          setDynamicVoiceUrl(getFullImageUrl(data.voice.audioUrl));
        }
      })
      .catch(() => {});
  }, [voiceUrl]);

  // ── Sync background audio element src when musicData.url changes ──
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !musicData.url) return;
    if (srcLoadedRef.current === musicData.url) return;

    audio.src = musicData.url;
    audio.load();
    srcLoadedRef.current = musicData.url;
  }, [musicData.url]);

  // ── Sync voice audio element src when dynamicVoiceUrl changes ──
  useEffect(() => {
    const voice = voiceRef.current;
    if (!voice || !dynamicVoiceUrl) return;
    if (voiceSrcLoadedRef.current === dynamicVoiceUrl) return;

    voice.src = dynamicVoiceUrl;
    voice.load();
    voiceSrcLoadedRef.current = dynamicVoiceUrl;
  }, [dynamicVoiceUrl]);

  // ── Sync volume ──
  useEffect(() => {
    if (audioRef.current && !midnightSequenceStartedRef.current) {
      audioRef.current.volume = volume;
    }
  }, [volume]);

  // ── Cleanup on unmount ──
  useEffect(() => {
    return () => {
      if (fadeAnimFrameRef.current) cancelAnimationFrame(fadeAnimFrameRef.current);
      if (restoreAnimFrameRef.current) cancelAnimationFrame(restoreAnimFrameRef.current);
      if (voiceRef.current) {
        voiceRef.current.pause();
      }
    };
  }, []);

  const prepareMidnightAudioSequence = () => {
    if (midnightSequenceStartedRef.current) return;
    midnightSequenceStartedRef.current = true;

    const audio = audioRef.current;
    const currentVolume = audio ? audio.volume : volume;
    previousVolumeRef.current = currentVolume;
    sequenceWasPlayingRef.current = !!audio && !audio.paused;

    if (!audio || audio.paused || currentVolume <= 0.01) return;

    const startTime = performance.now();
    const fadeDuration = 1000;
    const fadeStep = (now) => {
      const progress = Math.min(1, (now - startTime) / fadeDuration);
      const eased = 1 - Math.pow(1 - progress, 3);
      audio.volume = Math.max(0, currentVolume * (1 - eased));
      if (progress < 1) {
        fadeAnimFrameRef.current = requestAnimationFrame(fadeStep);
      } else {
        audio.volume = 0;
      }
    };
    fadeAnimFrameRef.current = requestAnimationFrame(fadeStep);
  };

  const restoreBackgroundMusic = (onVoiceEnd) => {
    const audio = audioRef.current;
    const targetVolume = previousVolumeRef.current;
    if (onVoiceEnd) onVoiceEnd();
    if (!audio) {
      midnightSequenceStartedRef.current = false;
      voicePlayedRef.current = false;
      return;
    }

    if (!sequenceWasPlayingRef.current || audio.paused) {
      audio.volume = targetVolume;
      midnightSequenceStartedRef.current = false;
      voicePlayedRef.current = false;
      setPlaying(!audio.paused);
      return;
    }

    const startTime = performance.now();
    const restoreDuration = 1000;
    const fadeStep = (now) => {
      const progress = Math.min(1, (now - startTime) / restoreDuration);
      audio.volume = targetVolume * (progress * progress);
      if (progress < 1) {
        restoreAnimFrameRef.current = requestAnimationFrame(fadeStep);
      } else {
        audio.volume = targetVolume;
        midnightSequenceStartedRef.current = false;
        voicePlayedRef.current = false;
        setPlaying(!audio.paused);
      }
    };
    restoreAnimFrameRef.current = requestAnimationFrame(fadeStep);
  };

  const startMidnightAudioSequence = (callbacks = {}) => {
    if (voicePlayedRef.current) return;
    if (!midnightSequenceStartedRef.current) prepareMidnightAudioSequence();

    const { onVoiceStart, onVoiceEnd } = callbacks;
    const voice = voiceRef.current;
    voicePlayedRef.current = true;

    if (!voice) {
      restoreBackgroundMusic(onVoiceEnd);
      return;
    }

    const targetVoice = dynamicVoiceUrl || voiceUrl || '/assets/voice/happybirthday.mp3';
    if (voice.src !== targetVoice && !voice.src.includes(targetVoice)) {
      voice.src = targetVoice;
      voice.load();
      voiceSrcLoadedRef.current = targetVoice;
    }

    voice.volume = 1;
    voice.currentTime = 0;
    let finished = false;
    const finishVoice = () => {
      if (finished) return;
      finished = true;
      voice.removeEventListener('ended', finishVoice);
      voice.removeEventListener('error', finishVoice);
      restoreBackgroundMusic(onVoiceEnd);
    };

    voice.addEventListener('ended', finishVoice, { once: true });
    voice.addEventListener('error', finishVoice, { once: true });
    voice.play()
      .then(() => {
        if (onVoiceStart) onVoiceStart();
      })
      .catch((error) => {
        console.warn('Voice message playback failed:', error);
        finishVoice();
      });
  };

  // ── Expose imperative methods to parent ──
  useImperativeHandle(ref, () => ({
    // 1. Play background music (called during user interaction to unlock autoplay)
    play: () => {
      const audio = audioRef.current;
      if (audio) {
        const target = musicData.url || musicUrl || '/assets/music/birthday.mp3';
        if (audio.src !== target && target) {
          audio.src = target;
          audio.load();
          srcLoadedRef.current = target;
        }

        audio
          .play()
          .then(() => setPlaying(true))
          .catch((err) => {
            console.warn('MusicPlayer.play() failed:', err);
            setPlaying(false);
          });
      }

      // Unlock and prime voice audio element within user interaction context
      const voice = voiceRef.current;
      if (voice) {
        const targetVoice = dynamicVoiceUrl || voiceUrl || '/assets/voice/happybirthday.mp3';
        if (voice.src !== targetVoice) {
          voice.src = targetVoice;
          voiceSrcLoadedRef.current = targetVoice;
        }
        voice.load();
      }
    },

    prepareMidnightAudioSequence,
    startMidnightAudioSequence,

    // 3. Status getter
    isPlaying: () => playing,
  }));

  // ── Toggle Play / Pause ──
  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (playing) {
      audio.pause();
      setPlaying(false);
    } else {
      audio
        .play()
        .then(() => setPlaying(true))
        .catch(() => {});
    }
  }, [playing]);

  // ── Loaded Metadata ──
  const handleLoadedMetadata = useCallback(() => {
    const audio = audioRef.current;
    if (audio && !isNaN(audio.duration) && audio.duration > 0 && isFinite(audio.duration)) {
      setDuration(audio.duration);
    }
  }, []);

  // ── Time Update ──
  const handleTimeUpdate = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const dur = duration || audio.duration;
    const cur = audio.currentTime;

    if (dur && !isNaN(dur) && dur > 0 && isFinite(dur)) {
      const pct = Math.min(100, Math.max(0, (cur / dur) * 100));
      setProgress(pct);
    }
  }, [duration]);

  // ── Seek Bar ──
  const handleSeek = useCallback(
    (e) => {
      const audio = audioRef.current;
      const dur = duration || (audio ? audio.duration : 0);
      if (!audio || !dur || isNaN(dur) || dur <= 0) return;

      const rect = e.currentTarget.getBoundingClientRect();
      const pct = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      audio.currentTime = pct * dur;
      setProgress(pct * 100);
    },
    [duration]
  );

  // ── Volume Change ──
  const handleVolumeChange = useCallback((e) => {
    const val = parseFloat(e.target.value);
    setVolume(val);
    if (audioRef.current && !midnightSequenceStartedRef.current) {
      audioRef.current.volume = val;
    }
  }, []);

  // ── Track Ended ──
  const handleSongEnded = useCallback(() => {
    setPlaying(false);
    setProgress(100);
  }, []);

  return (
    <div
      id="music-player"
      role="complementary"
      aria-label="Music Player"
      className={isVisible ? 'visible' : ''}
    >
      <div className="music-icon"><i className="fas fa-music"></i></div>
      <div className="music-info">
        <div className="music-title" id="music-title">
          {musicData.title}
        </div>
        <div
          className="music-progress-container"
          id="music-progress-wrap"
          role="slider"
          aria-label="Song progress"
          onClick={handleSeek}
        >
          <div
            className="music-progress-bar"
            id="music-progress-bar"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
      <div className="music-controls">
        <button
          className="music-btn"
          id="music-toggle-btn"
          aria-label="Play/Pause music"
          onClick={togglePlay}
        >
          <i className={`fas ${playing ? 'fa-pause' : 'fa-play'}`} id="music-icon" />
        </button>
        <input
          type="range"
          className="music-volume-slider"
          id="music-volume"
          min="0"
          max="1"
          step="0.05"
          value={volume}
          onChange={handleVolumeChange}
          aria-label="Volume"
        />
      </div>

      {/* Persistent HTML5 Audio for BGM */}
      <audio
        ref={audioRef}
        id="bg-music"
        loop
        preload="auto"
        crossOrigin="anonymous"
        onLoadedMetadata={handleLoadedMetadata}
        onTimeUpdate={handleTimeUpdate}
        onEnded={handleSongEnded}
      />

      {/* Persistent HTML5 Audio for Midnight Birthday Voice Message */}
      <audio
        ref={voiceRef}
        id="voice-audio"
        preload="auto"
        crossOrigin="anonymous"
        src={dynamicVoiceUrl || voiceUrl || '/assets/voice/happybirthday.mp3'}
      />
    </div>
  );
});

export default MusicPlayer;