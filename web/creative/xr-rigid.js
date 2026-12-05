import * as THREE from './vendor/xr/three.module.js';
import * as C from './vendor/xr/cannon-es.js';

export function createFloor(world) {
    const floor = new C.Body({mass: 0, shape: new C.Plane(), material: new C.Material({friction: 1, restitution: 1})});
    floor.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    world.addBody(floor);
    return floor;
}

export function createRigidBody(mesh, object) {
    // Measure the shape without its rotation; rotating a world AABB again enlarges collisions.
    const rotation = mesh.quaternion.clone();
    mesh.quaternion.identity();
    mesh.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(mesh), size = box.getSize(new THREE.Vector3());
    const offset = box.getCenter(new THREE.Vector3()).sub(mesh.position);
    mesh.quaternion.copy(rotation);
    mesh.updateMatrixWorld(true);
    const shape = object.type === 'sphere' ? new C.Sphere(Math.max(size.x, size.y, size.z) / 2)
        : new C.Box(new C.Vec3(Math.max(.02, size.x / 2), Math.max(.02, size.y / 2), Math.max(.02, size.z / 2)));
    const body = new C.Body({mass: object.mass, shape, material: new C.Material({friction: .4, restitution: object.bounce})});
    body.position.copy(mesh.position.clone().add(offset.clone().applyQuaternion(rotation)));
    body.quaternion.copy(rotation);
    return {body, offset};
}

export function syncRigidMesh(mesh, {body, offset}) {
    mesh.quaternion.copy(body.quaternion);
    mesh.position.copy(body.position).sub(offset.clone().applyQuaternion(mesh.quaternion));
}

export function hingeBetween(a, b) {
    const center = a.position.vadd(b.position).scale(.5), axis = new C.Vec3(0, 1, 0);
    return new C.HingeConstraint(a, b, {pivotA: a.pointToLocalFrame(center), pivotB: b.pointToLocalFrame(center),
        axisA: a.vectorToLocalFrame(axis), axisB: b.vectorToLocalFrame(axis)});
}
