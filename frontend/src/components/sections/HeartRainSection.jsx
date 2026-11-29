import React, { useEffect, useRef } from 'react';
import LoveHeartsIcon from '../icons/LoveHeartsIcon';

export default function HeartRainSection() {
  const sectionRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const section = sectionRef.current;
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!section || !canvas || !context) return undefined;

    const hearts = [];
    const pointer = { x: 0, y: 0 };
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    let active = false;
    let spawnInterval = null;
    let animationFrame = null;

    const resizeCanvas = () => {
      const { width, height } = section.getBoundingClientRect();
      canvas.width = width * pixelRatio;
      canvas.height = height * pixelRatio;
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    };

    const animate = () => {
      const { width, height } = section.getBoundingClientRect();
      context.clearRect(0, 0, width, height);

      for (let i = hearts.length - 1; i >= 0; i -= 1) {
        const heart = hearts[i];
        heart.x += heart.vx;
        heart.y += heart.vy;
        heart.life -= 0.018;

        if (heart.life <= 0) {
          hearts.splice(i, 1);
          continue;
        }

        context.globalAlpha = heart.life;
        context.fillStyle = heart.color;
        context.font = `${heart.size}px serif`;
        context.fillText('♥', heart.x, heart.y);
      }

      context.globalAlpha = 1;
      if (hearts.length) {
        animationFrame = window.requestAnimationFrame(animate);
      } else {
        animationFrame = null;
      }
    };

    const spawnHeart = () => {
      if (hearts.length >= 36) hearts.shift();
      hearts.push({
        x: pointer.x + (Math.random() - 0.5) * 34,
        y: pointer.y,
        size: 15 + Math.random() * 14,
        vx: (Math.random() - 0.5) * 1.4,
        vy: -0.7 - Math.random() * 1.1,
        life: 1,
        color: Math.random() > 0.5 ? '#ff6b9d' : '#ffd1dc',
      });

      if (animationFrame === null) {
        animationFrame = window.requestAnimationFrame(animate);
      }
    };

    const updatePointer = (event) => {
      const bounds = section.getBoundingClientRect();
      pointer.x = event.clientX - bounds.left;
      pointer.y = event.clientY - bounds.top;
    };

    const onPointerEnter = (event) => {
      updatePointer(event);
      active = true;
      spawnHeart();
      spawnInterval = window.setInterval(spawnHeart, 180);
    };

    const onPointerLeave = () => {
      active = false;
      window.clearInterval(spawnInterval);
      spawnInterval = null;
    };

    const onPointerMove = (event) => {
      updatePointer(event);
      if (active) spawnHeart();
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    section.addEventListener('pointerenter', onPointerEnter);
    section.addEventListener('pointermove', onPointerMove);
    section.addEventListener('pointerleave', onPointerLeave);

    return () => {
      window.removeEventListener('resize', resizeCanvas);
      section.removeEventListener('pointerenter', onPointerEnter);
      section.removeEventListener('pointermove', onPointerMove);
      section.removeEventListener('pointerleave', onPointerLeave);
      window.clearInterval(spawnInterval);
      if (animationFrame !== null) window.cancelAnimationFrame(animationFrame);
    };
  }, []);

  return (
    <section id="heart-rain-section" className="section" data-section="hearts" aria-label="Heart Rain" ref={sectionRef}>
      <canvas className="heart-rain-interaction-canvas" ref={canvasRef} aria-hidden="true" />
      <h2 className="section-title" data-aos="fade-up">Heart Rain</h2>
      <div className="section-divider" data-aos="fade-up" data-aos-delay="50"></div>
      <p className="heart-rain-instruction" data-aos="fade-up" data-aos-delay="50">Move your mouse or touch the screen <LoveHeartsIcon size="1.1em" /></p>
    </section>
  );
}

