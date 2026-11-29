import * as T from "three";
import { aboutCraneCount, getCranePanels, loadAboutCraneModel } from "./aboutCraneModel";
import { ease } from "./waves";

const paths = [
  { x: -.42, y: .34, depth: 1.10, width: 1.72, drift: .54, climb: .76, surge: .87, stroke: .86, beats: 3, glide: 1.1 },
  { x: .36, y: -.31, depth: 1.18, width: 1.61, drift: .77, climb: .52, surge: .63, stroke: 1.06, beats: 2, glide: 1.7 },
  { x: .59, y: .30, depth: 1.31, width: 1.57, drift: .43, climb: 1.02, surge: .52, stroke: .72, beats: 4, glide: .92 },
  { x: -.56, y: -.33, depth: 1.43, width: 1.66, drift: .63, climb: .66, surge: .94, stroke: .93, beats: 2, glide: 2.2 },
];

// The folded beak points toward -X in the asset. The two wide wing sheets
// extend toward +Z and -Z, with their roots along the sides of the body.
const center = new T.Vector3(0, 4.3, -1.18);
const wingspan = 18.55;
const arrivalTimes = [.8, 2.05, 3.45, 4.95];

function prepareWing(geometry: T.BufferGeometry, side: number) {
  const positions = geometry.getAttribute("position");
  const rest = positions.clone();
  const hinge = center.z + side * 1.46;
  const weights = Array.from({ length: rest.count }, (_, i) => ease(0, 2.7, (rest.getZ(i) - hinge) * side));

  return (flap: number) => {
    for (let i = 0; i < rest.count; i++) {
      if (!weights[i]) continue;
      const angle = -side * flap * weights[i];
      const y = rest.getY(i) - center.y;
      const z = rest.getZ(i) - hinge;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      positions.setY(i, center.y + y * cos - z * sin);
      positions.setZ(i, hinge + y * sin + z * cos);
    }
    positions.needsUpdate = true;
    geometry.computeVertexNormals();
  };
}

export async function loadCraneFlock() {
  const model = await loadAboutCraneModel();
  const group = new T.Group();
  group.name = "About crane flock";
  const cranes = Array.from({ length: aboutCraneCount }, (_, index) => {
    const crane = new T.Group();
    crane.name = `Companion crane ${index + 1}`;
    crane.rotation.order = "YXZ";
    const body = new T.Group();
    body.rotation.y = Math.PI / 2;
    crane.add(body);
    const wings: ReturnType<typeof prepareWing>[] = [];
    for (const panel of getCranePanels(model, index)) {
      panel.traverse(object => {
        if (!(object instanceof T.Mesh)) return;
        const mesh = object.clone(false);
        mesh.position.sub(center);
        mesh.geometry.computeBoundingBox();
        const bounds = mesh.geometry.boundingBox!;
        const side = bounds.max.z > 6 ? 1 : bounds.min.z < -6 ? -1 : 0;
        if (side) {
          mesh.geometry = mesh.geometry.clone();
          mesh.frustumCulled = false;
          wings.push(prepareWing(mesh.geometry, side));
        }
        body.add(mesh);
      });
    }
    const path = paths[index];
    crane.scale.setScalar(path.width / wingspan);
    group.add(crane);
    return { crane, wings, path };
  });

  const here = new T.Vector3(), ahead = new T.Vector3();
  let previousAge = Infinity;
  return {
    group,
    update(camera: T.PerspectiveCamera, leadInView: T.Vector3, age: number, shot: number,
      entrySide: number, reduced: boolean) {
      group.visible = shot < 1.45;
      group.position.set(0, 0, 0);
      const reset = age < previousAge;
      const dt = T.MathUtils.clamp(age - previousAge, 0, .12);
      previousAge = age;
      if (!group.visible) return;
      const slope = Math.tan(T.MathUtils.degToRad(camera.fov / 2));
      const leadDepth = -leadInView.z;
      const leadX = T.MathUtils.clamp(leadInView.x / (leadDepth * slope * camera.aspect), -1, 1);
      const leadY = leadInView.y / (leadDepth * slope);
      const depthBase = T.MathUtils.lerp(camera.position.z, leadDepth, .36);
      const motion = reduced ? .42 : 1;

      for (const [i, { crane, wings, path }] of cranes.entries()) {
        const side = Math.sign(path.x);
        const entryStart = arrivalTimes[i] * (reduced ? .72 : 1);
        const entryEnd = entryStart + (reduced ? 1.5 : 4.2);
        const entranceSide = i % 2 === 0 ? entrySide : -entrySide;
        crane.visible = age >= entryStart && age - shot >= entryStart;
        const pace = reduced ? .72 : 1;
        const place = (time: number, target: T.Vector3) => {
          const t = time * pace;
          const arrival = ease(entryStart, entryEnd, time);
          const exit = ease(.07 * i, 1.33 + .04 * i, shot > 0 ? shot + time - age : 0);
          const depth = depthBase * path.depth + motion * .95 * Math.sin(t * path.surge + i * 2)
            + exit * (2.6 - .28 * i);
          const formationX = path.x + .16 * leadX + .19 * motion * Math.sin(t * path.drift + i * 1.72);
          const x = T.MathUtils.lerp(entranceSide * 1.5, formationX, arrival) + side * 1.52 * exit;
          const y = path.y + .26 * leadY + .14 * motion * Math.cos(t * path.climb + i * 1.29)
            + exit * (.26 + .09 * i);
          target.set(x * depth * slope * camera.aspect, y * depth * slope, -depth);
        };

        place(age, here);
        place(age + .16, ahead);
        crane.position.copy(here).applyMatrix4(camera.matrixWorld);
        ahead.sub(here).transformDirection(camera.matrixWorld);
        const targetYaw = Math.atan2(ahead.x, ahead.z);
        const turn = T.MathUtils.euclideanModulo(targetYaw - crane.rotation.y + Math.PI, 2 * Math.PI) - Math.PI;
        const blend = 1 - Math.exp(-dt * 4);
        const yawStep = T.MathUtils.clamp(turn * blend, -2.3 * dt, 2.3 * dt);
        crane.rotation.y = reset ? targetYaw : crane.rotation.y + yawStep;
        const pitch = -Math.asin(T.MathUtils.clamp(ahead.y, -.34, .34));
        crane.rotation.x = reset ? pitch : T.MathUtils.lerp(crane.rotation.x, pitch, blend);
        const bank = dt > 0 ? -.2 * yawStep / dt : 0;
        crane.rotation.z = reset ? 0 : T.MathUtils.lerp(crane.rotation.z, bank, blend);

        // Each bird has its own stroke rate, number of strokes and glide.
        const burst = path.stroke * path.beats;
        const phase = (age * pace + i * .53) % (burst + path.glide);
        const cycle = (phase / path.stroke) % 1;
        const stroke = phase < burst ? Math.sin(cycle * 2 * Math.PI) * Math.sin(cycle * Math.PI) : 0;
        const flap = -.28 + (.48 + .04 * i) * motion * stroke;
        crane.position.y += .043 * motion * stroke;
        for (const wing of wings) wing(flap);
      }
    },
  };
}
