/**
 * cursor.js — Glowing Hand Cursor Overlay
 * Draws a glowing beacon on the 2D canvas overlay following
 * the index fingertip. Also draws hand skeleton if landmarks present.
 */

const CONNECTIONS = [
  // Thumb
  [0,1],[1,2],[2,3],[3,4],
  // Index
  [0,5],[5,6],[6,7],[7,8],
  // Middle
  [0,9],[9,10],[10,11],[11,12],
  // Ring
  [0,13],[13,14],[14,15],[15,16],
  // Pinky
  [0,17],[17,18],[18,19],[19,20],
  // Palm
  [5,9],[9,13],[13,17],
];

export function createCursorRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  let _w = window.innerWidth;
  let _h = window.innerHeight;

  function resize() {
    _w = window.innerWidth;
    _h = window.innerHeight;
    canvas.width  = _w;
    canvas.height = _h;
  }
  resize();
  window.addEventListener('resize', resize);

  /**
   * Draw glowing cursor & skeleton.
   * @param {Array|null} landmarks  - normalised MediaPipe landmarks
   * @param {boolean}    isPinching - whether pinch is active
   * @param {number}     pinchDist  - raw pinch distance for scale feedback
   */
  function draw(landmarks, isPinching, pinchDist) {
    ctx.clearRect(0, 0, _w, _h);
    if (!landmarks) return;

    const toX = (nx) => (1 - nx) * _w; // mirror horizontally
    const toY = (ny) =>  ny       * _h;

    // ── Skeleton ─────────────────────────────────────────
    CONNECTIONS.forEach(([a, b]) => {
      const la = landmarks[a];
      const lb = landmarks[b];
      ctx.beginPath();
      ctx.moveTo(toX(la.x), toY(la.y));
      ctx.lineTo(toX(lb.x), toY(lb.y));
      ctx.strokeStyle = isPinching
        ? 'rgba(255, 69, 0, 0.45)'
        : 'rgba(0, 229, 255, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });

    // ── Joint dots ────────────────────────────────────────
    landmarks.forEach((lm, i) => {
      const x = toX(lm.x);
      const y = toY(lm.y);
      const isTip = [4, 8, 12, 16, 20].includes(i);
      const r = isTip ? 5 : 3;

      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = isPinching
        ? 'rgba(255, 107, 53, 0.9)'
        : 'rgba(0, 229, 255, 0.85)';
      ctx.fill();
    });

    // ── Index fingertip beacon ────────────────────────────
    const tip = landmarks[8];
    const tx  = toX(tip.x);
    const ty  = toY(tip.y);

    const glowColor = isPinching ? '255, 69, 0' : '0, 229, 255';
    const radius    = isPinching ? 18 + (0.065 - pinchDist) * 100 : 14;

    // Outer glow
    const grad = ctx.createRadialGradient(tx, ty, 0, tx, ty, radius * 2.5);
    grad.addColorStop(0,   `rgba(${glowColor}, 0.55)`);
    grad.addColorStop(0.4, `rgba(${glowColor}, 0.20)`);
    grad.addColorStop(1,   `rgba(${glowColor}, 0)`);

    ctx.beginPath();
    ctx.arc(tx, ty, radius * 2.5, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    // Inner core dot
    ctx.beginPath();
    ctx.arc(tx, ty, radius * 0.45, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${glowColor}, 1)`;
    ctx.fill();

    // Crosshair lines
    ctx.save();
    ctx.strokeStyle = `rgba(${glowColor}, 0.5)`;
    ctx.lineWidth   = 1;
    ctx.setLineDash([3, 5]);
    // Horizontal
    ctx.beginPath();
    ctx.moveTo(tx - 22, ty);
    ctx.lineTo(tx + 22, ty);
    ctx.stroke();
    // Vertical
    ctx.beginPath();
    ctx.moveTo(tx, ty - 22);
    ctx.lineTo(tx, ty + 22);
    ctx.stroke();
    ctx.restore();

    // ── Pinch bridge (thumb–index) ─────────────────────────
    if (isPinching) {
      const thumb = landmarks[4];
      const thx = toX(thumb.x);
      const thy = toY(thumb.y);

      ctx.beginPath();
      ctx.moveTo(thx, thy);
      ctx.lineTo(tx, ty);
      ctx.strokeStyle = 'rgba(255, 107, 53, 0.7)';
      ctx.lineWidth   = 2;
      ctx.setLineDash([]);
      ctx.stroke();
    }
  }

  return { draw };
}
