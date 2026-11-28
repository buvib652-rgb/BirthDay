import React, { useState } from 'react';
import SparkleIcon from './icons/SparkleIcon';

export default function FullscreenPrompt({ onDismiss }) {
  const [error, setError] = useState('');

  const handleEnterFullscreen = async () => {
    setError('');

    if (!document.fullscreenEnabled || !document.documentElement.requestFullscreen) {
      setError('Full screen is not available in this browser.');
      return;
    }

    try {
      await document.documentElement.requestFullscreen();
      onDismiss();
    } catch {
      setError('Could not enter full screen. Please check your browser settings and try again.');
    }
  };

  return (
    <div className="fullscreen-prompt-backdrop" role="dialog" aria-modal="true" aria-labelledby="fullscreen-prompt-title">
      <div className="fullscreen-prompt glass-dark">
        <div className="fullscreen-prompt-icon" aria-hidden="true">
          <i className="fas fa-expand"></i>
        </div>
        <h2 className="fullscreen-prompt-title" id="fullscreen-prompt-title">
          A Little More Magic
        </h2>
        <p className="fullscreen-prompt-text">
          Would you like to experience this in full screen? <SparkleIcon size="1em" />
        </p>
        {error && <p className="fullscreen-prompt-error" role="alert">{error}</p>}
        <div className="fullscreen-prompt-actions">
          <button className="fullscreen-prompt-enter" onClick={handleEnterFullscreen}>
            Enter Full Screen
          </button>
          <button className="fullscreen-prompt-later" onClick={onDismiss}>
            Maybe Later
          </button>
        </div>
      </div>
    </div>
  );
}
