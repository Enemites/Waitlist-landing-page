import { ATLAS, type Company } from "./battle";

const { sin, cos, atan2, exp, hypot } = Math;
export const COLUMNS = 28;
export const ROWS = 8;
const LENGTH = 3.8;
const HEIGHT = 2.26;

export function standardPose(company: Company) {
  return {
    x: company.cx - cos(company.heading),
    z: company.cy - sin(company.heading),
    heading: company.heading,
    tension: 0,
    phase: company.index * 1.97 + company.side * 0.83,
    lean: 0,
  };
}

type Pose = ReturnType<typeof standardPose>;

// A slow current trails each line. As the carrier accelerates its velocity
// takes over, and the cloth swings through the shorter arc on a turn.
export function follow(pose: Pose, company: Company, vx: number, vz: number, dt: number) {
  const dx = cos(company.heading);
  const dz = sin(company.heading);
  // At contact the rear ranks still stream forward, even if the front
  // pivots or recoils. Keep the banners clear of the opposing line.
  const pressure = Math.min(1, company.engaged * 2) * (company.side === ATLAS ? 1 : -1);
  const heading = atan2(vz + dz * 1.3 + pressure * 0.85, vx + dx * 1.3 + pressure * 2);
  const delta = heading - pose.heading;
  const speed = Math.min(1, hypot(vx, vz) / 4.5);
  pose.heading += atan2(sin(delta), cos(delta)) * (1 - exp(-dt * 4.2));
  pose.tension += (speed - pose.tension) * (1 - exp(-dt * 5));
  pose.lean += (speed * 0.072 - pose.lean) * (1 - exp(-dt * 3));
  pose.phase += dt * (3.3 + 3.1 * pose.tension);
  const weight = 1 - exp(-dt * 13);
  pose.x += (company.cx - dx - pose.x) * weight;
  pose.z += (company.cy - dz - pose.z) * weight;
}

// Integrate a travelling bend along strips of fixed length. The last column
// of the plane is sewn to the pole, including while the fork flutters.
export function drape(points: Float32Array, pose: Pose) {
  const { phase, tension } = pose;
  const span = LENGTH / COLUMNS;
  for (let row = 0; row <= ROWS; row++) {
    const v = row / ROWS;
    let x = 0,
      z = 0,
      y = 3.14 + HEIGHT * (0.5 - v);
    for (let col = 0; col <= COLUMNS; col++) {
      const index = 3 * (row * (COLUMNS + 1) + COLUMNS - col);
      points[index] = x;
      points[index + 1] = y;
      points[index + 2] = z;
      if (col === COLUMNS) break;
      const s = (col + 0.5) / COLUMNS;
      const wave = phase - 8.4 * s + 0.85 * v + 0.36 * sin(phase * 0.47 - 3 * s);
      const bend = (0.39 + 0.32 * s - 0.14 * tension) * sin(wave) + 0.21 * s * sin(2.17 * wave + v);
      const pitch = (0.15 - 0.12 * tension) * s + 0.14 * sin(wave + 0.7) + 0.08 * s * sin(2 * wave - v);
      x -= span * cos(bend) * cos(pitch);
      y -= span * sin(pitch);
      z += span * sin(bend) * cos(pitch);
    }
  }
}
