import * as T from "three";
import { createBlackHoleSky } from "./blackHoleSky";
import type { loadTelevision } from "./television";
import { ease } from "./waves";

// Move from the tracking shot to a wider composition. The plane keeps flying
// on its existing trajectory as the camera lets it drift across the frame.
const viewDirection = new T.Vector3(), viewRight = new T.Vector3();
const widePosition = new T.Vector3(), wideLook = new T.Vector3();
function glideDistance(aspect: number, tan: number) {
  return Math.max(24, 14.2 / (2 * tan * aspect));
}

export function frameLastLight(position: T.Vector3, sun: T.Vector3, aspect: number, tan: number,
  blend: number, eye: T.Vector3, look: T.Vector3) {
  const sunOffset = T.MathUtils.lerp(0.13, 0.25, ease(0.6, 1.25, aspect));
  const yaw = Math.atan2(-sun.x, -sun.z) + Math.atan(sunOffset * tan * aspect);
  viewDirection.set(-Math.sin(yaw), -0.012, -Math.cos(yaw)).normalize();
  viewRight.set(Math.cos(yaw), 0, -Math.sin(yaw));
  const back = glideDistance(aspect, tan);
  widePosition.copy(position).addScaledVector(viewDirection, -back)
    .addScaledVector(viewRight, 0.28 * back * tan * aspect);
  widePosition.y += 0.36 * back * tan;
  wideLook.copy(widePosition).addScaledVector(viewDirection, back);
  eye.lerp(widePosition, blend);
  look.lerp(wideLook, blend);
}

type Television = Awaited<ReturnType<typeof loadTelevision>>;
export const televisionFallStart = 10.3;
export const televisionGone = 15.4;
// Begin pursuing the cabinet while its silhouette still spans the screen.
const pursuitStart = televisionFallStart + 1.8;
const sweepStart = 0;
const diveStart = 4.95;
const diveEnd = 9.15;
const reducedCoverShot = 1.45;
const reducedDiveEnd = 2.35;

export function cameraDiveSwells(t: number, reduced: boolean) {
  if (reduced) return 0;
  const shot = t - pursuitStart;
  return ease(sweepStart, diveStart + 1.25, shot) * (1 - ease(diveEnd - 1.0, diveEnd, shot));
}

export function createCosmicEnding(tv: Television) {
  const scene = new T.Scene();
  const sky = createBlackHoleSky();
  const camera = new T.PerspectiveCamera(36, 1, 0.012, 180);
  const tan = Math.tan(T.MathUtils.degToRad(camera.fov / 2));
  const feedAspect = tv.screenWidth / tv.screenHeight;
  const feed = new T.WebGLRenderTarget(768, Math.round(768 / feedAspect), {
    minFilter: T.LinearFilter, magFilter: T.LinearFilter, samples: 2,
  });
  const archiveBase = import.meta.env.BASE_URL + "journey/";
  const projectStill = new T.TextureLoader().load(archiveBase + "packet-flow.webp");
  const demo = document.createElement("video");
  demo.src = archiveBase + "packet-flow.mp4";
  demo.muted = demo.loop = demo.playsInline = true;
  demo.preload = "auto";
  const projectFilm = new T.VideoTexture(demo);
  let playingDemo = false;
  const cabinet = tv.object;
  cabinet.visible = true;
  cabinet.scale.setScalar(1);
  const fill = new T.HemisphereLight(0xa6b9d2, 0x273344, 0.50);
  const key = new T.DirectionalLight(0xffce9e, 2.85);
  key.position.set(5, 4, -1);
  const bounce = new T.DirectionalLight(0xd4e1f0, 0.65);
  bounce.position.set(-3, 2, 4);
  scene.add(sky.mesh, cabinet, fill, key, bounce);

  // At the far end of the fall the cabinet crosses behind the shadow.
  // A depth-only sphere masks it while leaving the ray-traced light intact.
  const occultation = new T.Mesh(new T.SphereGeometry(1, 48, 32),
    new T.MeshBasicMaterial({ colorWrite: false }));
  occultation.renderOrder = -10;
  scene.add(occultation);
  const center = new T.Vector2();
  const view = new T.Vector4();
  const offset = new T.Vector3();
  let lastFeed = -Infinity;

  return {
    feedAspect,
    capture(renderer: T.WebGLRenderer, ocean: T.Scene, oceanCamera: T.Camera, elapsed: number) {
      if (elapsed - lastFeed < 1 / 24) return;
      lastFeed = elapsed;
      renderer.setRenderTarget(feed);
      renderer.render(ocean, oceanCamera);
      renderer.setRenderTarget(null);
    },
    render(renderer: T.WebGLRenderer, elapsed: number, t: number, reduced: boolean, aspect: number) {
      if (camera.aspect !== aspect) {
        camera.aspect = aspect;
        camera.updateProjectionMatrix();
      }
      const reveal = ease(1.06, 6.8, t);
      const drift = ease(5.4, televisionFallStart, t);
      const fall = ease(televisionFallStart, televisionGone, t);
      const motion = reduced ? 0.42 : 1;
      // Frame the curved glass edge-to-edge at the cut. Dolly back on an
      // exponential distance curve so the close and wide shots both linger.
      const near = 0.76 * Math.min(tv.screenWidth / aspect, tv.screenHeight) / (2 * tan);
      const wide = Math.max(9.6, 8.3 / (2 * tan * aspect));
      const distance = near * Math.pow(wide / near, reveal) + 1.2 * drift;
      const depth = distance + tv.screenCenter.z + 97 * fall ** 3;
      center.set(0.5 + 0.16 * Math.min(1, aspect), 0.54);
      const ox = (2 * center.x - 1) * tan * aspect;
      const oy = (2 * center.y - 1) * tan;
      const shortSide = Math.min(1, aspect);
      // Keep the bob and roll running while the story clock waits for End it.
      const bob = motion * drift * (1 - fall);
      const hangX = (-0.42 + 0.08 * drift + bob * 0.065 * Math.sin(elapsed * 0.52)) * tan * aspect;
      const hangY = (0.04 + 0.18 * drift + bob * 0.081 * Math.sin(elapsed * 0.73)) * tan;
      const arc = Math.sin(Math.PI * fall);
      // Drift broadside, then take a curved slingshot across the near face of the disk.
      const whip = motion * arc;
      cabinet.rotation.set(
        reveal * (0.12 + 0.07 * drift) + bob * 0.048 * Math.sin(elapsed * 0.78) + motion * 0.58 * fall + .33 * whip,
        reveal * (0.48 + motion * 0.20 * drift) + bob * 0.1 * Math.sin(elapsed * 0.65) + motion * 2.75 * fall,
        reveal * (0.065 + motion * 0.08 * drift) + bob * 0.068 * Math.sin(elapsed * 0.49) - motion * 0.97 * fall,
      );
      offset.copy(tv.screenCenter).applyQuaternion(cabinet.quaternion);
      cabinet.position.set(
        depth * (reveal * T.MathUtils.lerp(hangX, ox, fall) - (.045 * arc + .18 * whip * Math.cos(fall * 4.4)) * shortSide) - offset.x * (1 - reveal),
        depth * (reveal * T.MathUtils.lerp(hangY, oy, fall) + (.105 * arc + .12 * whip * Math.sin(fall * 5.2)) * shortSide) - offset.y * (1 - reveal),
        -depth,
      );
      cabinet.visible = occultation.visible = t < televisionGone;
      cabinet.scale.setScalar(Math.exp(-(reduced ? 1.7 : 2.2) * fall));
      key.intensity = 2.85 + 3.8 * arc;
      key.color.setRGB(1., .80 - .34 * arc, .60 - .37 * arc);
      bounce.intensity = .65 + .85 * reveal * (1 - fall);
      bounce.position.x = -3 + 6 * fall;
      const shadowDepth = 77;
      occultation.position.set(ox * shadowDepth, oy * shadowDepth, -shadowDepth);
      occultation.scale.setScalar(shadowDepth * tan * shortSide * 0.068);
      const showProject = t >= 8.6 && projectStill.image;
      const shouldPlayDemo = cabinet.visible && !!showProject && !reduced;
      if (shouldPlayDemo !== playingDemo) {
        playingDemo = shouldPlayDemo;
        if (playingDemo) void demo.play().catch(() => {});
        else demo.pause();
      }
      if (cabinet.visible) {
        const signal = showProject
          ? playingDemo && demo.readyState >= 2 ? projectFilm : projectStill
          : feed.texture;
        const signalAspect = signal === projectFilm ? demo.videoWidth / demo.videoHeight
          : signal === projectStill ? projectStill.image.width / projectStill.image.height : feedAspect;
        const tuning = (reduced ? .24 : .93) * ease(8.15, 8.6, t) * (1 - ease(8.6, 9.2, t));
        tv.setSignal(signal, elapsed, Math.max(1 - ease(.85, 1.85, t), tuning), reduced, ease(.015,.66,fall), signalAspect);
      }
      const shot = t - (reduced ? televisionGone - .7 : pursuitStart);
      const sweep = ease(sweepStart, reduced ? reducedCoverShot : diveStart + 0.9, shot);
      let visibility = 1;
      let shutter = 0;
      if (reduced) {
        center.x = T.MathUtils.lerp(center.x, 0.54, sweep);
        center.y = T.MathUtils.lerp(center.y, 0.52, sweep);
        view.set(0.10 * sweep, 0.067 + 0.05 * sweep, 0.148, 1 + 0.24 * sweep);
        visibility -= ease(reducedCoverShot + 0.1, reducedDiveEnd, shot);
      } else {
        const dive = ease(diveStart - 0.45, diveEnd, shot);
        const skim = Math.sin(Math.PI * dive);
        const rise = Math.sin(sweep * Math.PI * 0.86);
        const portrait = 1 - ease(0.62, 1.2, aspect);
        const orbitZoom = 1 + 2.45 * sweep;
        // Two separate loads: a glancing pass along the disk, then the pull inward.
        const pass = Math.exp(-((shot - 4.65) ** 2) / .64) * sweep;
        const load = .52 * pass + skim;
        const vibration = shot * (13 + .65 * Math.max(0, shot));
        shutter = load;
        // Keep the rim in view for the close pass, then aim inside the shadow
        // and enlarge it past every edge of the frame, even on a tall phone.
        const horizonZoom = 25 * Math.max(aspect, 1 / aspect);
        const approach = ease(diveStart - .30, diveEnd, shot);
        const inward = approach * approach;
        center.x = T.MathUtils.lerp(center.x, 0.5, sweep) - T.MathUtils.lerp(0.075, 0.032, portrait) * skim;
        center.y = T.MathUtils.lerp(center.y, 0.5, sweep) - T.MathUtils.lerp(0.17, 0.22, portrait) * skim;
        center.x += shortSide / aspect * load * (.012 * Math.sin(vibration) + .005 * Math.sin(vibration * 2.37));
        center.y += shortSide * load * (.016 * Math.sin(vibration * .83) + .006 * Math.sin(vibration * 1.93));
        view.set(
          3.65 * sweep + 1.45 * dive,
          T.MathUtils.lerp(0.067 + 0.32 * rise - .19 * pass, 0.12, dive) - .22 * skim,
          0.148 + 0.85 * Math.sin(Math.PI * sweep) - 2.38 * dive + .023 * load * Math.sin(vibration * .58),
          orbitZoom * Math.pow(horizonZoom / orbitZoom, inward),
        );
        visibility -= ease(diveEnd - 0.48, diveEnd, shot);
      }
      // Carry the orbital reveal through the handoff from the cabinet to the lens.
      if (!reduced) {
        view.x += .38 * reveal + .31 * fall + .04 * bob * Math.sin(elapsed * .34);
        view.y += .055 * arc;
        view.z += .11 * arc;
      }
      if (cabinet.visible) {
        // Follow along the same sightline as the growing shadow. Bring the TV
        // closer in camera space while letting it continue to recede from us.
        const chase = shadowDepth * (1 - 1 / view.w);
        const trackedDepth = depth - chase;
        const aimX = (2 * center.x - 1) * tan * aspect;
        const aimY = (2 * center.y - 1) * tan;
        cabinet.position.x += aimX * trackedDepth - ox * depth;
        cabinet.position.y += aimY * trackedDepth - oy * depth;
        cabinet.position.z += chase;
        const shadowDistance = shadowDepth - chase;
        occultation.position.set(aimX * shadowDistance, aimY * shadowDistance, -shadowDistance);
      }
      const complete = shot >= (reduced ? reducedDiveEnd : diveEnd);
      sky.update(renderer, elapsed * (reduced ? 0.2 : 1), center, view, visibility, shutter);
      renderer.render(scene, camera);
      return complete;
    },
    dispose() {
      scene.remove(cabinet);
      occultation.geometry.dispose();
      occultation.material.dispose();
      feed.dispose();
      demo.pause();
      demo.removeAttribute("src");
      demo.load();
      projectFilm.dispose();
      projectStill.dispose();
      sky.dispose();
    },
  };
}
