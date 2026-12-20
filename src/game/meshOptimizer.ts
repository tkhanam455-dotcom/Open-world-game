import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Scales PlaneGeometry / flat BufferGeometry UVs in-place without mutating shared Texture.repeat.
 */
export function scaleGeometryUVs(
  geo: THREE.BufferGeometry,
  repeatX: number,
  repeatY: number,
): THREE.BufferGeometry {
  const uv = geo.getAttribute('uv');
  if (!uv) return geo;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * repeatX, uv.getY(i) * repeatY);
  }
  uv.needsUpdate = true;
  return geo;
}

/**
 * Computes world-space planar/box UVs on a BoxGeometry so textures repeat crisply by meter.
 */
export function applyBoxWorldUVs(
  geo: THREE.BufferGeometry,
  width: number,
  height: number,
  depth: number,
  tileMeters = 4.5,
): THREE.BufferGeometry {
  const pos = geo.getAttribute('position');
  const norm = geo.getAttribute('normal');
  const uv = geo.getAttribute('uv');
  if (!pos || !norm || !uv) return geo;

  const invTile = 1 / Math.max(0.25, tileMeters);
  const hw = width * 0.5;
  const hh = height * 0.5;
  const hd = depth * 0.5;

  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const x = pos.getX(i) + hw;
    const y = pos.getY(i) + hh;
    const z = pos.getZ(i) + hd;

    if (ny >= nx && ny >= Math.abs(norm.getZ(i))) {
      // Top / Bottom face -> X, Z world meters
      uv.setXY(i, x * invTile, z * invTile);
    } else if (nx >= ny && nx >= Math.abs(norm.getZ(i))) {
      // Left / Right face -> Z, Y world meters
      uv.setXY(i, z * invTile, y * invTile);
    } else {
      // Front / Back face -> X, Y world meters
      uv.setXY(i, x * invTile, y * invTile);
    }
  }
  uv.needsUpdate = true;
  return geo;
}

export interface MergeStaticOptions {
  /** Subtrees (e.g. doorPivot, driverGroup, flags, animated parts) to exclude from merging. */
  exclude?: ReadonlySet<THREE.Object3D> | THREE.Object3D[];
  /** Exclude any mesh whose material matches (e.g. animated shader mats or point lights). */
  excludeMaterials?: ReadonlySet<THREE.Material>;
  /** Dispose source geometries after merging (ONLY enable when source geometries are not cached/shared!). */
  disposeSourceGeometries?: boolean;
  /** Optional predicate; returning false skips merging that mesh. */
  shouldMerge?: (mesh: THREE.Mesh) => boolean;
}

/**
 * Merges static child Meshes under `root` grouped by `(material, castShadow, receiveShadow, renderOrder)`
 * while preserving animated/excluded subtrees intact and maintaining identical visual output.
 */
export function mergeStaticGroupMeshes(
  root: THREE.Object3D,
  options: MergeStaticOptions = {},
): THREE.Mesh[] {
  const excludeSet = options.exclude
    ? options.exclude instanceof Set
      ? options.exclude
      : new Set(options.exclude)
    : new Set<THREE.Object3D>();
  const excludeMats = options.excludeMaterials;

  const isExcludedBranch = (obj: THREE.Object3D): boolean => {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (excludeSet.has(cur)) return true;
      if (cur === root) break;
      cur = cur.parent;
    }
    return false;
  };

  root.updateMatrixWorld(true);
  const rootInvWorld = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const relMatrix = new THREE.Matrix4();

  const matIds = new Map<THREE.Material, number>();
  let nextMatId = 1;
  const getMatId = (m: THREE.Material): number => {
    let id = matIds.get(m);
    if (!id) {
      id = nextMatId++;
      matIds.set(m, id);
    }
    return id;
  };

  const removedSet = new Set<THREE.Mesh>();
  const createdMeshes: THREE.Mesh[] = [];
  const bucketSources = new Map<string, THREE.Mesh[]>();

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (!obj.visible) return;
    if (isExcludedBranch(obj)) return;
    if (Array.isArray(obj.material)) return;
    const mat = obj.material;
    if (!mat) return;
    if (excludeMats && excludeMats.has(mat)) return;
    if (options.shouldMerge && !options.shouldMerge(obj)) return;
    const geo = obj.geometry as THREE.BufferGeometry | undefined;
    if (!geo || !geo.getAttribute('position')) return;

    const key = `${getMatId(mat)}_${obj.castShadow ? 1 : 0}_${obj.receiveShadow ? 1 : 0}_${obj.renderOrder}`;
    let srcList = bucketSources.get(key);
    if (!srcList) {
      srcList = [];
      bucketSources.set(key, srcList);
    }
    srcList.push(obj);
  });

  for (const [, srcList] of bucketSources) {
    if (srcList.length < 2) continue;
    const first = srcList[0];
    const mat = first.material as THREE.Material;

    const prepared: THREE.BufferGeometry[] = [];
    let withUv = 0;
    for (const m of srcList) {
      const g = m.geometry as THREE.BufferGeometry;
      const cloned = g.index ? g.toNonIndexed() : g.clone();
      if (!cloned.getAttribute('normal')) {
        cloned.computeVertexNormals();
      }
      relMatrix.multiplyMatrices(rootInvWorld, m.matrixWorld);
      cloned.applyMatrix4(relMatrix);
      if (cloned.getAttribute('uv')) withUv++;
      prepared.push(cloned);
    }

    const keepUv = withUv === prepared.length;
    const stripAttrs = ['tangent', 'color', 'uv1', 'uv2'];
    for (const pg of prepared) {
      for (const attr of stripAttrs) {
        if (pg.getAttribute(attr)) pg.deleteAttribute(attr);
      }
      if (!keepUv && pg.getAttribute('uv')) {
        pg.deleteAttribute('uv');
      }
      // Remove any unexpected custom attributes so mergeGeometries never rejects
      for (const attrName of Object.keys(pg.attributes)) {
        if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
          pg.deleteAttribute(attrName);
        }
      }
    }

    const mergedGeo = mergeGeometries(prepared, false);
    for (const pg of prepared) pg.dispose();

    if (!mergedGeo) continue;
    mergedGeo.computeBoundingBox();
    mergedGeo.computeBoundingSphere();

    const mergedMesh = new THREE.Mesh(mergedGeo, mat);
    mergedMesh.castShadow = first.castShadow;
    mergedMesh.receiveShadow = first.receiveShadow;
    mergedMesh.renderOrder = first.renderOrder;
    root.add(mergedMesh);
    createdMeshes.push(mergedMesh);

    for (const m of srcList) {
      removedSet.add(m);
    }
  }

  for (const m of removedSet) {
    m.parent?.remove(m);
    if (options.disposeSourceGeometries && !m.geometry.userData?.sharedAsset) {
      m.geometry.dispose();
    }
  }

  // Prune empty intermediate Group wrappers whose children were all merged
  const pruneEmpty = (node: THREE.Object3D) => {
    for (let i = node.children.length - 1; i >= 0; i--) {
      const child = node.children[i];
      if (excludeSet.has(child)) continue;
      if (child instanceof THREE.Group) {
        pruneEmpty(child);
        if (child.children.length === 0) {
          node.remove(child);
        }
      }
    }
  };
  pruneEmpty(root);

  return createdMeshes;
}
