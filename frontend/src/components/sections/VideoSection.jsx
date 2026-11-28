import React, { useEffect, useState } from 'react';
import SparkleIcon from '../icons/SparkleIcon';
import { fetchVideos } from '../../services/api';

export default function VideoSection() {
  const [videos, setVideos] = useState([]);

  useEffect(() => {
    let isMounted = true;

    fetchVideos().then((data) => {
      if (isMounted && data?.success && Array.isArray(data.videos)) {
        setVideos(data.videos);
      }
    });

    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <section id="video-memory" className="section" data-section="video" aria-label="Video Memory">
      <h2 className="section-title" data-aos="fade-up">Our Video Memory</h2>
      <div className="section-divider" data-aos="fade-up" data-aos-delay="100"></div>
      <p className="section-subtitle" data-aos="fade-up" data-aos-delay="150">A moment captured just for us <SparkleIcon size="1em" /></p>

      <div className="video-wrapper" data-aos="zoom-in" data-aos-delay="200">
        {videos.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 p-4">
            {videos.map((video) => (
              <article key={video._id || video.videoUrl}>
                {video.title && (
                  <h3 className="text-center text-lg text-pink-300 mb-3">{video.title}</h3>
                )}
                <video
                  controls
                  playsInline
                  preload="metadata"
                  poster={video.thumbnail || undefined}
                  src={video.videoUrl}
                  aria-label={video.title || 'Video memory'}
                >
                  Your browser does not support video playback.
                </video>
              </article>
            ))}
          </div>
        ) : (
          <div className="video-placeholder" id="video-placeholder" aria-label="No video memories uploaded">
            <div className="video-play-icon">
              <i className="fas fa-play"></i>
            </div>
            <p style={{ fontFamily: 'var(--font-elegant)', fontStyle: 'italic', color: 'rgba(255,255,255,0.5)', fontSize: '0.9rem', textAlign: 'center', padding: '0 20px' }}>
              Your video memories will appear here
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
