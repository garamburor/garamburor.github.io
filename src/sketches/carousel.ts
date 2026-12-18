/**
 * The Carousel: the photos floating in 3D, always facing the camera. The camera
 * turns on its own until you drag (or scroll) to look around yourself, and
 * picks up again after 2 s without input.
 *
 * Ported from Legacy js/carousel.js, unchanged in behaviour.
 */
import type p5 from 'p5';

const PICS = [
  'DSCF1714',
  'DSCF1874',
  'DSCF1881',
  'DSCF2415',
  'DSCF2489',
  'DSCF2494',
  'DSCF2534',
  'DSCF2577',
  'DSCF2769',
  'DSCF2785',
  'DSCF2872',
  'DSCF2884',
  'DSCF3007',
  'DSCF3114',
  'DSCF3127',
];
const IDLE_THRESHOLD = 2000; // ms without input before the camera turns again

export function carousel(p: p5) {
  // Random position of each photo, from 0 to 1 on each axis
  const positions: { x: number; y: number; z: number }[] = [];
  const images: p5.Image[] = [];
  let cam: p5.Camera;
  let norm = 0; // the shorter side of the window
  let scale = 0; // photo pixels to world units
  let lastInputTime = -2000;

  p.preload = () => {
    for (const pic of PICS) images.push(p.loadImage(`/media/photos/${pic}.avif`));
  };

  p.setup = () => {
    p.createCanvas(window.innerWidth, window.innerHeight, p.WEBGL);
    cam = p.createCamera();
    for (let i = 0; i < PICS.length; i++) {
      positions.push({ x: p.random(0.1, 0.9), y: p.random(0.1, 0.9), z: p.random(0.1, 0.9) });
    }
    resize();
    cam.move(norm * 0.3, norm * 0.3, norm * 0.3);
  };

  p.draw = () => {
    p.background(254, 250, 235);
    // Turn on its own when idle
    if (p.millis() - lastInputTime > IDLE_THRESHOLD) cam.move(5, 0, 0);
    // Drag to look around
    p.orbitControl(0.5, 0.5, 0.5);
    cam.lookAt(0, 0, 0);

    // Angles that turn each photo to face the camera
    const angleY = Math.atan2(cam.eyeX, cam.eyeZ);
    const distance2D = Math.sqrt(cam.eyeX * cam.eyeX + cam.eyeZ * cam.eyeZ);
    const angleX = Math.atan2(cam.eyeY, distance2D);
    p.noStroke();

    images.forEach((image, i) => {
      const at = positions[i]!;
      p.push();
      p.translate(at.x * norm - norm * 0.5, at.y * norm - norm * 0.5, at.z * norm - norm * 0.5);
      p.rotateY(angleY);
      p.rotateX(-angleX);
      p.scale(cam.upY, cam.upY); // keep the photo upright whichever way the camera is
      p.texture(image);
      p.plane(image.width * scale, image.height * scale);
      p.pop();
    });
  };

  function resize() {
    p.resizeCanvas(window.innerWidth, window.innerHeight);
    norm = Math.min(window.innerWidth, window.innerHeight);
    scale = norm * 1e-4;
  }

  p.windowResized = resize;

  // Any press or scroll pauses the automatic turning
  p.mousePressed = () => {
    lastInputTime = p.millis();
  };
  p.mouseWheel = () => {
    lastInputTime = p.millis();
  };
}
