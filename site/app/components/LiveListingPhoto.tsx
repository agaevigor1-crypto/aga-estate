"use client";

import { useEffect, useRef, type PointerEvent } from "react";
import { nextPhotoVisibility, photoMotionFromPoint } from "../lib/live-photo-motion.mjs";
import "./live-listing-photo.css";

const frames = new Set<HTMLElement>();
let observer: IntersectionObserver | undefined;
let touchMedia: MediaQueryList | undefined;
let motionMedia: MediaQueryList | undefined;

function syncObservation() {
  const enabled = touchMedia?.matches && !motionMedia?.matches && typeof IntersectionObserver !== "undefined";
  if (!enabled) {
    if (observer) {
      observer.disconnect();
      observer = undefined;
      frames.forEach((frame) => { delete frame.dataset.liveVisible; });
    }
    return;
  }
  if (!observer) {
    observer = new IntersectionObserver((entries) => {
      if (!touchMedia?.matches || motionMedia?.matches) return;
      entries.forEach(({ target, intersectionRatio, isIntersecting }) => {
        const frame = target as HTMLElement;
        if (!frames.has(frame)) return;
        const visible = nextPhotoVisibility(frame.dataset.liveVisible === "true", intersectionRatio, isIntersecting);
        if (visible) frame.dataset.liveVisible = "true";
        else delete frame.dataset.liveVisible;
      });
    }, { threshold: [0, 0.1, 0.55] });
    frames.forEach((frame) => observer?.observe(frame));
  }
}

function registerFrame(frame: HTMLElement) {
  frames.add(frame);
  if (!touchMedia) {
    touchMedia = window.matchMedia("(hover: none) and (pointer: coarse)");
    motionMedia = window.matchMedia("(prefers-reduced-motion: reduce)");
    touchMedia.addEventListener("change", syncObservation);
    motionMedia.addEventListener("change", syncObservation);
  }
  const previousObserver = observer;
  syncObservation();
  if (observer && observer === previousObserver) observer.observe(frame);
  return () => {
    observer?.unobserve(frame);
    frames.delete(frame);
    delete frame.dataset.liveVisible;
    if (!frames.size) {
      observer?.disconnect();
      observer = undefined;
      touchMedia?.removeEventListener("change", syncObservation);
      motionMedia?.removeEventListener("change", syncObservation);
      touchMedia = undefined;
      motionMedia = undefined;
    }
  };
}

export default function LiveListingPhoto({ src, alt, fit = "contain", className = "", enabled = true, preview = false }: {
  src: string;
  alt: string;
  fit?: "contain" | "cover";
  className?: string;
  enabled?: boolean;
  preview?: boolean;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const animationFrame = useRef<number | null>(null);
  const point = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const element = frame.current;
    if (!element || !enabled) return;
    const unregister = registerFrame(element);
    return () => {
      unregister();
      if (animationFrame.current !== null) cancelAnimationFrame(animationFrame.current);
      animationFrame.current = null;
    };
  }, [enabled]);

  function move(event: PointerEvent<HTMLDivElement>) {
    if (!enabled || event.pointerType !== "mouse" || motionMedia?.matches) return;
    point.current = { x: event.clientX, y: event.clientY };
    if (animationFrame.current !== null) return;
    animationFrame.current = requestAnimationFrame(() => {
      animationFrame.current = null;
      const element = frame.current;
      if (!element) return;
      const motion = photoMotionFromPoint(point.current.x, point.current.y, element.getBoundingClientRect());
      element.style.setProperty("--photo-x", `${motion.x}px`);
      element.style.setProperty("--photo-y", `${motion.y}px`);
      element.style.setProperty("--photo-rx", `${motion.rotateX}deg`);
      element.style.setProperty("--photo-ry", `${motion.rotateY}deg`);
    });
  }

  function leave() {
    if (animationFrame.current !== null) cancelAnimationFrame(animationFrame.current);
    animationFrame.current = null;
    const element = frame.current;
    ["--photo-x", "--photo-y", "--photo-rx", "--photo-ry"].forEach((key) => element?.style.removeProperty(key));
  }

  return <div ref={frame} className={`aga-live-photo ${enabled ? "aga-live-photo-enabled" : ""} ${preview ? "aga-live-photo-preview" : ""} ${className}`} data-live-photo={enabled ? "true" : undefined} onPointerMove={move} onPointerLeave={leave} onPointerCancel={leave}>
    <div className="aga-live-photo-motion">
      {/* Keep the original storage image and its existing sizing and lazy loading. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} loading="lazy" decoding="async" className={`aga-live-photo-image aga-live-photo-${fit}`} />
    </div>
  </div>;
}
