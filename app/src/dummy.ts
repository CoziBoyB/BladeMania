// Ballistic-gel test dummy: a translucent gel head and torso on a stand, with a synthetic skull
// (CC0 "Scattering Skull" by Vladimir Petkovic, from the Khronos glTF sample assets), ribs, a spine
// and red blood pockets where the vessels and organs sit. Scene units: 1 = 100 mm.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type * as E from "../../src/engine/index.js";
import skullUrl from "../assets/models/skull.glb";

export type Zone = "head" | "neck" | "chest" | "belly";

export interface Pocket { id: string; mesh: THREE.Mesh; mat: THREE.MeshPhysicalMaterial; base: THREE.Vector3 }

/** Where a zone is struck from the front when the player uses the buttons rather than a gesture. */
export const ZONE_AIM: Record<Zone, THREE.Vector3> = {
  head: new THREE.Vector3(0.25, 3.35, 0),
  neck: new THREE.Vector3(0.15, 2.0, 0),
  chest: new THREE.Vector3(0.35, 0.35, 0),
  belly: new THREE.Vector3(0.2, -1.6, 0),
};

export class Dummy {
  group = new THREE.Group();
  /** Meshes the player can hit, each tagged with userData.zone (torso: by height). */
  hitMeshes: THREE.Mesh[] = [];
  pockets = new Map<string, Pocket>();
  wounds = new THREE.Group();
  private gel: THREE.MeshPhysicalMaterial;
  private bone: THREE.MeshPhysicalMaterial;

  constructor() {
    this.gel = new THREE.MeshPhysicalMaterial({
      color: 0xf2d9a6, roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08,
      transparent: true, opacity: 0.36, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.1,
    });
    this.bone = new THREE.MeshPhysicalMaterial({ color: 0xeee6d4, roughness: 0.55, metalness: 0, sheen: 0.3 });
    const g = this.group;
    // Stand: a steel post on a round base.
    const steel = new THREE.MeshPhysicalMaterial({ color: 0x5a6068, metalness: 1, roughness: 0.4 });
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 3.2, 20), steel);
    post.position.y = -4.4;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.8, 0.25, 40), steel);
    base.position.y = -6.0;
    g.add(post, base);

    // Torso: a lathe from the hips up to the shoulders, flattened front to back.
    const prof: [number, number][] = [[0, -2.9], [1.25, -2.85], [1.38, -2.4], [1.3, -1.4], [1.42, -0.6], [1.6, 0.2], [1.72, 0.9], [1.6, 1.35], [1.0, 1.62], [0.55, 1.7], [0, 1.72]];
    const torso = new THREE.Mesh(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 48), this.gel);
    torso.scale.z = 0.62;
    torso.renderOrder = 3;
    torso.userData.zone = "torso";
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.6, 0.95, 32), this.gel);
    neck.position.y = 2.1;
    neck.scale.z = 0.9;
    neck.renderOrder = 3;
    neck.userData.zone = "neck";
    const head = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), this.gel);
    head.scale.set(0.8, 1.02, 0.96);
    head.position.y = 3.25;
    head.renderOrder = 3;
    head.userData.zone = "head";
    g.add(torso, neck, head);
    this.hitMeshes = [head, neck, torso];

    // Skeleton: spine, ribs, collarbones.
    const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 5.2, 16), this.bone);
    spine.position.set(0, -0.3, -0.55);
    g.add(spine);
    for (let i = 0; i < 7; i++) {
      const y = 0.95 - i * 0.28, r = 1.32 - Math.abs(i - 2.5) * 0.06;
      const rib = new THREE.Mesh(new THREE.TorusGeometry(r, 0.05, 6, 40, Math.PI * 1.6), this.bone);
      rib.rotation.x = Math.PI / 2;
      rib.rotation.z = Math.PI * 0.7;
      rib.scale.set(1, 0.62, 1);
      rib.position.set(0, y, -0.05);
      g.add(rib);
    }
    const sternum = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.5, 0.06), this.bone);
    sternum.position.set(0, 0.35, 0.82);
    g.add(sternum);

    // Blood pockets and organs (red gel balloons). Their ids match the engine's DUMMY_ZONES.
    const organ = (id: string, color: number, r: number, at: [number, number, number], scale: [number, number, number] = [1, 1, 1], opacity = 0.92) => {
      const mat = new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, clearcoat: 0.6, transparent: opacity < 1, opacity, emissive: color, emissiveIntensity: 0.08 });
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), mat);
      m.scale.set(...scale);
      m.position.set(...at);
      m.renderOrder = 1;
      g.add(m);
      this.pockets.set(id, { id, mesh: m, mat, base: m.scale.clone() });
    };
    const tube = (id: string, color: number, r: number, from: THREE.Vector3, to: THREE.Vector3) => {
      const mat = new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, clearcoat: 0.6, emissive: color, emissiveIntensity: 0.08 });
      const len = from.distanceTo(to);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 12), mat);
      m.position.copy(from).add(to).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
      g.add(m);
      this.pockets.set(id, { id, mesh: m, mat, base: m.scale.clone() });
    };
    // Head
    organ("brain", 0xc97a86, 0.62, [0, 3.45, -0.05], [0.95, 0.8, 1.15], 0.8);
    tube("temple", 0x9a0b14, 0.05, new THREE.Vector3(0.66, 3.0, 0.25), new THREE.Vector3(0.6, 3.7, 0.1));
    // Neck
    tube("jugular", 0x5a0a2a, 0.09, new THREE.Vector3(0.32, 1.65, 0.28), new THREE.Vector3(0.36, 2.55, 0.25));
    tube("carotid", 0xb3121b, 0.07, new THREE.Vector3(0.18, 1.65, 0.22), new THREE.Vector3(0.22, 2.55, 0.2));
    tube("windpipe", 0xd9a3a3, 0.14, new THREE.Vector3(0, 1.6, 0.3), new THREE.Vector3(0, 2.55, 0.3));
    // Chest & belly
    organ("lung", 0xd98c95, 0.62, [-0.72, 0.45, 0.0], [0.9, 1.45, 0.75], 0.7);
    organ("heart", 0xa3101c, 0.4, [-0.25, 0.15, 0.25], [1, 1.15, 0.9]);
    tube("aorta", 0x8c0a14, 0.11, new THREE.Vector3(-0.12, 0.6, -0.3), new THREE.Vector3(-0.05, -2.6, -0.3));
    organ("liver", 0x6e1218, 0.55, [0.5, -0.95, 0.1], [1.25, 0.7, 0.8]);
    organ("gut", 0xd2a08a, 0.75, [0, -2.0, 0.15], [1.2, 0.8, 0.75], 0.8);
    g.add(this.wounds);
    this.loadSkull();
  }

  private loadSkull() {
    new GLTFLoader().load(skullUrl, (gltf) => {
      const sk = gltf.scene;
      sk.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.material = this.bone; m.renderOrder = 2; } });
      // The model is ~340 mm front-to-back with its face toward +z; a real skull is ~190 mm long.
      const box = new THREE.Box3().setFromObject(sk);
      const size = box.getSize(new THREE.Vector3());
      const s = 1.85 / size.z;
      sk.scale.setScalar(s);
      const c = box.getCenter(new THREE.Vector3()).multiplyScalar(s);
      sk.position.set(-c.x, 3.2 - c.y, -c.z + 0.05);
      this.group.add(sk);
    });
  }

  /** Which zone a hit on a dummy mesh is in. */
  zoneAt(mesh: THREE.Object3D, local: THREE.Vector3): Zone {
    const z = mesh.userData.zone as string;
    if (z === "head" || z === "neck") return z;
    return local.y > -0.7 ? "chest" : "belly";
  }

  /** Front surface point for a zone at a given height and x (ray from the camera side). */
  frontAt(x: number, y: number): THREE.Vector3 {
    const ray = new THREE.Raycaster(new THREE.Vector3(x, y, 10), new THREE.Vector3(0, 0, -1));
    const hit = ray.intersectObjects(this.hitMeshes, false)[0];
    return hit ? this.group.worldToLocal(hit.point.clone()) : new THREE.Vector3(x, y, 0.9);
  }

  reset() {
    for (const c of this.wounds.children) { (c as THREE.Mesh).geometry?.dispose(); }
    this.wounds.clear();
    for (const p of this.pockets.values()) { p.mesh.scale.copy(p.base); p.mat.emissiveIntensity = 0.08; p.mat.opacity = p.mat.transparent ? p.mat.opacity : 1; }
  }

  /** A wound channel: a red slit at the surface running `depth` units into the gel along `dir`. */
  addWound(at: THREE.Vector3, dir: THREE.Vector3, along: THREE.Vector3, len: number, depth: number, blood: boolean) {
    const mat = new THREE.MeshBasicMaterial({ color: blood ? 0x8a0a12 : 0x6b3a2a, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
    // A thin blade-shaped wedge: `len` along the cut, `depth` into the dummy.
    const geo = new THREE.PlaneGeometry(Math.max(0.06, len), Math.max(0.04, depth));
    const m = new THREE.Mesh(geo, mat);
    const xAxis = along.clone().normalize();
    const yAxis = dir.clone().normalize().negate();
    const zAxis = new THREE.Vector3().crossVectors(xAxis, yAxis).normalize();
    m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis));
    m.position.copy(at).addScaledVector(dir.clone().normalize(), Math.max(0.02, depth) / 2);
    m.renderOrder = 4;
    this.wounds.add(m);
    // The lips of the cut on the surface.
    const lip = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, Math.max(0.02, len), 4, 8), new THREE.MeshBasicMaterial({ color: 0x3a0306 }));
    lip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), xAxis);
    lip.position.copy(at);
    lip.renderOrder = 5;
    this.wounds.add(lip);
    return m;
  }

  /** A run of blood down the front from a wound. */
  addBleed(at: THREE.Vector3, amount: number) {
    const mat = new THREE.MeshBasicMaterial({ color: 0x9a0b14, transparent: true, opacity: 0.8, depthWrite: false });
    const h = 0.4 + amount * 1.6;
    const geo = new THREE.PlaneGeometry(0.07 + amount * 0.08, h);
    geo.translate(0, -h / 2, 0);
    const m = new THREE.Mesh(geo, mat);
    m.position.copy(at).add(new THREE.Vector3(0, 0, 0.03));
    m.scale.y = 0.01;
    m.renderOrder = 5;
    this.wounds.add(m);
    return m;
  }
}
