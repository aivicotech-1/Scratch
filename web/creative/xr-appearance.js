import * as THREE from './vendor/xr/three.module.js';

export function applyAppearance(root, settings) {
    root.traverse(node => {
        if (node.isMesh) {
            node.castShadow = settings.castShadow;
            node.receiveShadow = settings.receiveShadow;
        }
        const materials = Array.isArray(node.material) ? node.material : [node.material];
        for (const material of materials) {
            if (!material) continue;
            material.opacity = settings.opacity;
            // Sprite textures need their transparent pixels even at full opacity.
            material.transparent = settings.opacity < 1 || material.isSpriteMaterial === true;
            material.depthWrite = settings.opacity === 1;
            if ('roughness' in material) material.roughness = settings.roughness;
            if ('metalness' in material) material.metalness = settings.metalness;
            if ('wireframe' in material) material.wireframe = settings.wireframe;
            material.needsUpdate = true;
        }
    });
}

export function configureCamera(camera, settings, aspect) {
    camera.near = settings.near;
    camera.far = settings.far;
    camera.zoom = settings.zoom;
    if (camera.isOrthographicCamera) {
        const halfHeight = settings.orthoSize / 2;
        camera.left = -halfHeight * aspect;
        camera.right = halfHeight * aspect;
        camera.top = halfHeight;
        camera.bottom = -halfHeight;
    } else {
        camera.aspect = aspect;
        camera.fov = settings.fov;
    }
    camera.updateProjectionMatrix();
    return camera;
}

export function createObjectCamera(settings, aspect = 1) {
    const camera = settings.cameraType === 'orthographic' ? new THREE.OrthographicCamera()
        : new THREE.PerspectiveCamera();
    camera.name = settings.cameraType === 'orthographic' ? 'Orthographic view' : 'Perspective view';
    return configureCamera(camera, settings, aspect);
}
