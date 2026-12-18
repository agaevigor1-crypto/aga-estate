const clamp = (value) => Math.max(-1, Math.min(1, value));

// Keep the movement small enough that the original composition remains recognizable.
export function photoMotionFromPoint(x, y, rect) {
  if (!rect || ![x, y, rect.left, rect.top, rect.width, rect.height].every(Number.isFinite) || !(rect.width > 0) || !(rect.height > 0)) {
    return { x: 0, y: 0, rotateX: 0, rotateY: 0 };
  }
  const horizontal = clamp(((x - rect.left) / rect.width) * 2 - 1);
  const vertical = clamp(((y - rect.top) / rect.height) * 2 - 1);
  return { x: -horizontal * 3, y: -vertical * 3, rotateX: vertical * 0.8, rotateY: -horizontal * 0.8 };
}

// Separate enter and exit thresholds prevent repeated starts while scrolling near an edge.
export function nextPhotoVisibility(wasVisible, ratio, isIntersecting) {
  return Boolean(isIntersecting && ratio >= (wasVisible ? 0.1 : 0.55));
}
