import * as THREE from './vendor/xr/three.module.js';

// Sample by world-space distance, so uneven sketch points do not change speed.
export function samplePath(path, seconds, duration = 5) {
    const matrix = new THREE.Matrix4().compose(
        new THREE.Vector3(...path.position),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(...path.rotation.map(THREE.MathUtils.degToRad))),
        new THREE.Vector3(...path.scale)
    );
    const points = path.points.map(([x, z]) => new THREE.Vector3(x, 0, z).applyMatrix4(matrix));
    if (path.closed && points.length > 2) points.push(points[0]);
    const lengths = points.slice(1).map((p, i) => p.distanceTo(points[i]));
    const total = lengths.reduce((a, b) => a + b, 0);
    let distance = ((Math.max(0, seconds) % duration) / duration) * total;
    for (let i = 0; i < lengths.length; i++) {
        if (distance <= lengths[i] && lengths[i] > 0) return points[i].clone().lerp(points[i + 1], distance / lengths[i]);
        distance -= lengths[i];
    }
    return points[0]?.clone() || new THREE.Vector3();
}

export function captureState(object, name, duration = 1, easing = 'linear') {
    return {name, duration, easing, position: [...object.position], rotation: [...object.rotation],
        scale: [...object.scale], color: object.color, visible: object.visible};
}

// State 1 is the starting pose. Each later state's duration describes its incoming transition.
export function sampleStates(states, seconds, loop = false) {
    if (!states?.length) return null;
    if (states.length === 1) return structuredClone(states[0]);
    const duration = states.slice(1).reduce((sum, s) => sum + s.duration, 0);
    let time = Math.max(0, seconds);
    if (loop) time %= duration;
    if (time >= duration) return structuredClone(states.at(-1));
    for (let i = 1; i < states.length; i++) {
        const a = states[i - 1], b = states[i];
        if (time > b.duration) { time -= b.duration; continue; }
        let t = time / b.duration;
        if (b.easing === 'ease-in-out') t = t * t * (3 - 2 * t);
        if (b.easing === 'step') t = t === 1 ? 1 : 0;
        const rotation = new THREE.Euler().setFromQuaternion(
            new THREE.Quaternion().setFromEuler(new THREE.Euler(...a.rotation.map(THREE.MathUtils.degToRad)))
                .slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(...b.rotation.map(THREE.MathUtils.degToRad))), t)
        );
        return {position: a.position.map((v, j) => THREE.MathUtils.lerp(v, b.position[j], t)),
            scale: a.scale.map((v, j) => THREE.MathUtils.lerp(v, b.scale[j], t)),
            rotation: [rotation.x, rotation.y, rotation.z].map(THREE.MathUtils.radToDeg),
            color: '#' + new THREE.Color(a.color).lerp(new THREE.Color(b.color), t).getHexString(),
            visible: t < 1 ? a.visible : b.visible};
    }
}

export function isVisibleInHierarchy(node) {
    for (let item = node; item; item = item.parent) if (!item.visible) return false;
    return true;
}

const materialColors = new WeakMap();
export function applyStateToMesh(mesh, state, type, baseColor) {
    mesh.position.fromArray(state.position);
    mesh.rotation.set(...state.rotation.map(THREE.MathUtils.degToRad));
    mesh.scale.fromArray(state.scale);
    if (type === 'text') mesh.scale.x *= 4;
    mesh.visible = state.visible;
    mesh.traverse(node => {
        const materials = Array.isArray(node.material) ? node.material : [node.material];
        for (const material of materials) if (material?.color) {
            if (!materialColors.has(material)) materialColors.set(material, material.color.clone());
            if (state.color === baseColor) material.color.copy(materialColors.get(material));
            else material.color.set(state.color);
        }
        if (node.isLight) node.color.set(state.color);
    });
}
