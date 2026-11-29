import React, { useEffect, useMemo, useState } from 'react';
import { getFullImageUrl } from '../../services/api';
import DynamicIcon from '../icons/DynamicIcon';
import SparkleIcon from '../icons/SparkleIcon';

const DEFAULT_GALLERY_PHOTOS = [
  { src: '', caption: 'Our First Photo' },
  { src: '', caption: 'A Beautiful Memory' },
  { src: '', caption: 'Us, Always' },
  { src: '', caption: 'My Favourite Moment' },
  { src: '', caption: 'Adventure Together' },
  { src: '', caption: 'Pure Joy' },
  { src: '', caption: 'Love in Every Frame' },
  { src: '', caption: 'Unforgettable' },
  { src: '', caption: 'Forever & Always' },
];

const PLACEHOLDER_GRADIENTS = [
  'linear-gradient(135deg, #c41e5a, #6a0dad)',
  'linear-gradient(135deg, #6a0dad, #0a0a8a)',
  'linear-gradient(135deg, #c41e5a, #b8860b)',
  'linear-gradient(135deg, #b8860b, #c41e5a)',
  'linear-gradient(135deg, #dc143c, #9b59b6)',
  'linear-gradient(135deg, #4a0080, #c41e5a)',
  'linear-gradient(135deg, #9b59b6, #ffd700)',
  'linear-gradient(135deg, #c41e5a, #4a0080)',
  'linear-gradient(135deg, #ffd700, #dc143c)',
];

const PLACEHOLDER_ICONS = ['hearts', 'rose', 'heart', 'hearts', 'rose', 'sparkle', 'heart', 'sparkle', 'rose'];

export default function GallerySection({ photos = [], placeholderCount = 9, onSelectImage }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [portraitPhotoSrc, setPortraitPhotoSrc] = useState('');

  // Merge uploaded database photos with default placeholder slides
  const galleryItems = useMemo(() => {
    const totalCount = Math.max(1, placeholderCount, photos.length);
    return Array.from({ length: totalCount }, (_, i) => {
      if (photos[i]) {
        const rawSrc = photos[i].imageUrl || photos[i].url || photos[i].src || '';
        return {
          src: getFullImageUrl(rawSrc),
          caption: photos[i].caption || DEFAULT_GALLERY_PHOTOS[i]?.caption || `Memory #${i + 1}`,
        };
      }
      return DEFAULT_GALLERY_PHOTOS[i] || { src: '', caption: `Memory #${i + 1}` };
    });
  }, [photos, placeholderCount]);

  useEffect(() => {
    if (galleryItems.length < 2) return undefined;

    const timerId = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % galleryItems.length);
    }, 3000);

    return () => window.clearInterval(timerId);
  }, [galleryItems.length]);

  const currentIndex = activeIndex % galleryItems.length;
  const photo = galleryItems[currentIndex];
  const hasRealPhoto = photo.src.length > 0;
  const gradient = PLACEHOLDER_GRADIENTS[currentIndex % PLACEHOLDER_GRADIENTS.length];
  const icon = PLACEHOLDER_ICONS[currentIndex % PLACEHOLDER_ICONS.length];
  const isPortrait = portraitPhotoSrc === photo.src;

  return (
    <section id="photo-gallery" className="section" data-section="gallery" aria-label="Photo Gallery">
      <h2 className="section-title" data-aos="fade-up">Our Memories</h2>
      <div className="section-divider" data-aos="fade-up" data-aos-delay="100"></div>
      <p className="section-subtitle" data-aos="fade-up" data-aos-delay="150">Moments frozen in time, forever in my heart <SparkleIcon size="1em" /></p>

      <div className="gallery-slideshow" data-aos="fade-up" data-aos-delay="200">
        <button
          key={currentIndex}
          type="button"
          className="gallery-slide"
          style={{ background: hasRealPhoto ? 'rgba(255,255,255,0.05)' : gradient }}
          onClick={() => onSelectImage?.(photo.src || `/assets/images/gallery/photo${currentIndex + 1}.jpg`)}
          aria-label={`Open ${photo.caption}`}
        >
          {hasRealPhoto ? (
            <>
              {isPortrait && (
                <img
                  className="gallery-slide-backdrop"
                  src={photo.src}
                  alt=""
                  aria-hidden="true"
                  crossOrigin="anonymous"
                  decoding="async"
                />
              )}
              <img
                key={photo.src}
                className={`gallery-slide-image${isPortrait ? ' gallery-slide-image--portrait' : ''}`}
                src={photo.src}
                alt={photo.caption}
                crossOrigin="anonymous"
                decoding="async"
                onLoad={(event) => {
                  const { naturalWidth, naturalHeight } = event.currentTarget;
                  setPortraitPhotoSrc(naturalWidth < naturalHeight ? photo.src : '');
                }}
              />
            </>
          ) : (
            <div className="gallery-placeholder">
              <DynamicIcon name={icon} size="2.5rem" />
              <span>{photo.caption}</span>
              <span className="gallery-placeholder-hint">Add photo in Admin Dashboard</span>
            </div>
          )}
          {hasRealPhoto && (
            <span className="gallery-slide-expand" aria-hidden="true">
              <i className="fas fa-expand"></i>
            </span>
          )}
        </button>
        <div className="gallery-slide-caption" aria-live="off">
          <span>{photo.caption}</span>
          <span>{currentIndex + 1} / {galleryItems.length}</span>
        </div>
      </div>
    </section>
  );
}

