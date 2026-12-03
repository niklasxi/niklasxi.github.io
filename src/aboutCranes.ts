import * as T from "three";
import { aboutCraneCount, getCranePanels, loadAboutCraneModel } from "./aboutCraneModel";

export async function createAboutCranes(dialog: HTMLDialogElement) {
  const canvas = dialog.querySelector("canvas")!;
  const model = (await loadAboutCraneModel()).clone();
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new T.Scene();
  const hanging = new T.Group();
  scene.add(hanging, new T.HemisphereLight(0xfff8ed, 0xa6b4c3, 1.6));
  const key = new T.DirectionalLight(0xfff1de, 2.1);
  key.position.set(-3, 5, 4);
  scene.add(key);
  model.updateMatrixWorld(true);
  const bounds = new T.Box3().setFromObject(model);
  const center = bounds.getCenter(new T.Vector3());
  const size = bounds.getSize(new T.Vector3());
  // Keep the imported crane-and-string GLB intact. Pivot the complete rig at
  // its top so the birds remain visibly attached as the string swings.
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const top = bounds.max.y;
  model.position.y = -top;
  hanging.add(model);
  model.updateMatrixWorld(true);
  const thread = model.getObjectByName("pCylinder1")!;
  const stringBounds = new T.Box3().setFromObject(thread);
  const string = stringBounds.getCenter(new T.Vector3());
  const cranes = Array.from({ length: aboutCraneCount }, (_, bird) => {
    const panels = getCranePanels(model, bird);
    const bounds = new T.Box3();
    panels.forEach(panel => bounds.expandByObject(panel));
    const center = bounds.getCenter(new T.Vector3());
    const pivot = new T.Group();
    pivot.position.set(string.x, center.y, string.z);
    hanging.add(pivot);
    panels.forEach(panel => pivot.attach(panel));
    return pivot;
  });
  // Sample the motion at a fixed rate. Each point on the thread receives the
  // same displacement a little later than the point above it.
  thread.visible = false;
  const segments = 48;
  const points = new T.Float32BufferAttribute(new Float32Array((segments + 1) * 3), 3);
  const cord = new T.Line(new T.BufferGeometry().setAttribute("position", points),
    new T.LineBasicMaterial({ color: 0x676056 }));
  cord.frustumCulled = false;
  hanging.add(cord);
  const history = new Float32Array(100);
  let head = 0, displacement = 0, velocity = 0, target = 0, clock = 0;
  let pointer: number | null = null, origin = 0, dragged = false;
  const grip = dialog.querySelector<HTMLButtonElement>("#pluck-string")!;
  function delayed(seconds: number) {
    const index = (head + history.length - seconds * 120) % history.length;
    return T.MathUtils.lerp(history[Math.floor(index)], history[(Math.floor(index) + 1) % history.length], index % 1);
  }
  function offsetAt(depth: number) {
    return size.y * .12 * Math.sin(depth * Math.PI * .72) * delayed(depth * .39);
  }
  grip.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0 || pointer !== null) return;
    pointer = event.pointerId;
    origin = event.clientX;
    dragged = false;
    grip.setPointerCapture(pointer);
  });
  grip.addEventListener("pointermove", event => {
    if (pointer !== event.pointerId) return;
    const dx = event.clientX - origin;
    if (Math.abs(dx) > 3) dragged = true;
    target = T.MathUtils.clamp(dx / Math.min(140, canvas.clientWidth * .32), -1, 1);
  });
  grip.addEventListener("pointerup", event => {
    if (pointer === event.pointerId && !dragged) velocity += 6;
  });
  grip.addEventListener("lostpointercapture", () => { pointer = null; target = 0; });
  grip.addEventListener("click", event => { if (!event.detail) velocity += 6; });
  dialog.addEventListener("close", () => {
    pointer = null;
    target = velocity = displacement = clock = 0;
    history.fill(0);
  });
  const hitPoint = new T.Vector3();
  const startY = Math.max(size.y * 1.3, 1.4);
  hanging.position.y = top + (reduced.matches ? 0 : startY);
  let dropStart: number | undefined;
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, .01, size.length() * 6);
  camera.position.copy(center);
  camera.position.z += size.length() * 2;
  camera.lookAt(center);
  let frame = 0, width = 0, height = 0;
  function draw(time: number) {
    cancelAnimationFrame(frame);
    if (!dialog.open) return;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    if (w !== width || h !== height) {
      renderer.setSize(w, h, false);
      width = w;
      height = h;
    }
    const half = Math.max(size.y * .5, Math.hypot(size.x,size.z) * .57 * h/w);
    camera.top = half;
    camera.bottom = -half;
    camera.right = half*w/h;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    if (dropStart === undefined) dropStart = time;
    const elapsed = (time - dropStart) * .001;
    if (reduced.matches) hanging.position.y = top;
    else {
      const fall = Math.max(0, elapsed - .08);
      const decay = Math.exp(-3.1 * fall);
      const drop = startY * Math.exp(-4.2 * fall) +
        startY * .045 * decay * Math.sin(7.2 * fall);
      hanging.position.y = top + drop;
      const settle = 1 - Math.exp(-2.4 * Math.max(0, elapsed - .3));
      hanging.rotation.z = .105 * settle * Math.sin(elapsed * 1.35) * Math.exp(-.12 * Math.max(0, elapsed - 1));
      hanging.rotation.x = .042 * settle * Math.sin(elapsed * .92 + .7);
    }

    if (!clock || time - clock > 100) clock = time - 8.34;
    while (clock + 1000 / 120 <= time) {
      const stiffness = pointer === null ? 68 : 190;
      const damping = pointer === null ? 3.9 : 18;
      velocity += ((target - displacement) * stiffness - damping * velocity) / 120;
      displacement += velocity / 120;
      head = (head + 1) % history.length;
      history[head] = displacement;
      clock += 1000 / 120;
    }
    const amplitude = reduced.matches ? .20 : 1;
    const length = stringBounds.max.y - stringBounds.min.y;
    for (let i = 0; i <= segments; i++) {
      const depth = i / segments;
      points.setXYZ(i, string.x + amplitude * offsetAt(depth), stringBounds.max.y - depth * length, string.z);
    }
    points.needsUpdate = true;
    hitPoint.set(string.x + amplitude * offsetAt(.5), string.y, string.z);
    hanging.localToWorld(hitPoint).project(camera);
    grip.style.setProperty("--thread-x", (50 + 50 * hitPoint.x).toFixed(2) + "%");
    const sway = reduced.matches ? 0 : elapsed;
    cranes.forEach((crane, i) => {
      const phase = sway * (.34 + i * .025) + i * 1.53;
      const depth = T.MathUtils.clamp((stringBounds.max.y - crane.position.y) / length, 0, 1);
      crane.position.x = string.x + amplitude * offsetAt(depth);
      crane.rotation.y = .38 * Math.sin(phase) + amplitude * delayed(depth * .39) * .85;
      crane.rotation.z = .055 * Math.sin(phase * .72 + .8);
    });
    renderer.render(scene, camera);
    frame = requestAnimationFrame(draw);
  }
  const refresh = () => draw(performance.now());
  new ResizeObserver(refresh).observe(canvas);
  reduced.addEventListener("change", refresh);
  return refresh;
}
