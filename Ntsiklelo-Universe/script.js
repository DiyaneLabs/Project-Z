
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";

// 1. Create the scene
const container = document.getElementById("planet-scene");

const scene = new THREE.Scene();
scene.background = new THREE.Color("#030204");

// 2. Create the camera
const camera = new THREE.PerspectiveCamera(
    45,
    container.clientWidth / container.clientHeight,
    0.1,
    1000
);

camera.position.set(0, 0, 13);

// 3. Create the renderer
const renderer = new THREE.WebGLRenderer({
    antialias: true
});

renderer.setSize(
    container.clientWidth,
    container.clientHeight
);

renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;

container.appendChild(renderer.domElement);

// 4. Create the colossal planet

// =====================================
// THE COLOSSAL VOLCANIC PLANET
// REAL 3D TERRAIN + CRATERS
// =====================================

// Smooth interpolation
function smooth(a, b, t) {
    t = THREE.MathUtils.clamp((t - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
}

// Deterministic 3D noise
function hash3(x, y, z) {
    const value = Math.sin(
        x * 127.1 + y * 311.7 + z * 74.7
    ) * 43758.5453;

    return value - Math.floor(value);
}

function noise3(x, y, z) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);

    const fx = x - ix;
    const fy = y - iy;
    const fz = z - iz;

    const u = fx * fx * (3 - 2 * fx);
    const v = fy * fy * (3 - 2 * fy);
    const w = fz * fz * (3 - 2 * fz);

    const a = THREE.MathUtils.lerp(
        hash3(ix, iy, iz),
        hash3(ix + 1, iy, iz),
        u
    );

    const b = THREE.MathUtils.lerp(
        hash3(ix, iy + 1, iz),
        hash3(ix + 1, iy + 1, iz),
        u
    );

    const c = THREE.MathUtils.lerp(
        hash3(ix, iy, iz + 1),
        hash3(ix + 1, iy, iz + 1),
        u
    );

    const d = THREE.MathUtils.lerp(
        hash3(ix, iy + 1, iz + 1),
        hash3(ix + 1, iy + 1, iz + 1),
        u
    );

    return THREE.MathUtils.lerp(
        THREE.MathUtils.lerp(a, b, v),
        THREE.MathUtils.lerp(c, d, v),
        w
    );
}

// Layered terrain noise
function fbm(x, y, z) {
    let value = 0;
    let amplitude = 0.5;
    let frequency = 1;

    for (let i = 0; i < 5; i++) {
        value += noise3(
            x * frequency,
            y * frequency,
            z * frequency
        ) * amplitude;

        frequency *= 2;
        amplitude *= 0.5;
    }

    return value;
}

// Create crater positions across the sphere
const craters = [];

for (let i = 0; i < 110; i++) {
    const direction = new THREE.Vector3(
        Math.random() * 2 - 1,
        Math.random() * 2 - 1,
        Math.random() * 2 - 1
    ).normalize();

    craters.push({
        direction,
        radius: 0.025 + Math.random() * 0.075,
        depth: 0.035 + Math.random() * 0.09,
        rim: 0.015 + Math.random() * 0.035
    });
}

// High-resolution sphere
const planetGeometry = new THREE.SphereGeometry(
    4.5,
    256,
    192
);

const positions = planetGeometry.attributes.position;
const colors = [];

const vertex = new THREE.Vector3();
const baseColor = new THREE.Color();

for (let i = 0; i < positions.count; i++) {

    vertex.fromBufferAttribute(positions, i);

    const direction = vertex.clone().normalize();

    // Large-scale rocky terrain
    const broadNoise = fbm(
        direction.x * 5,
        direction.y * 5,
        direction.z * 5
    );

    // Smaller rocky details
    const fineNoise = fbm(
        direction.x * 24,
        direction.y * 24,
        direction.z * 24
    );

    let displacement =
        (broadNoise - 0.5) * 0.22 +
        (fineNoise - 0.5) * 0.10;

    // Sculpt crater bowls and raised rims
    let craterHighlight = 0;

    for (const crater of craters) {

        const dot = THREE.MathUtils.clamp(
            direction.dot(crater.direction),
            -1,
            1
        );

        const angle = Math.acos(dot);
        const t = angle / crater.radius;

        if (t < 1.2) {

            const bowl = 1 - smooth(0, 0.85, t);

            const rim = Math.exp(
                -Math.pow((t - 0.88) / 0.13, 2)
            );

            displacement +=
                -crater.depth * bowl +
                crater.rim * rim;

            craterHighlight = Math.max(
                craterHighlight,
                rim
            );
        }
    }

    // Apply real vertex displacement
    vertex.addScaledVector(direction, displacement);

    positions.setXYZ(i, vertex.x, vertex.y, vertex.z);

    // Dark volcanic colour variations
    const terrain = broadNoise * 0.65 + fineNoise * 0.35;

    const lightness = THREE.MathUtils.clamp(
        0.10 + terrain * 0.10 + craterHighlight * 0.07,
        0.08,
        0.28
    );

    baseColor.setHSL(
        0.99,
        0.58,
        lightness
    );

    colors.push(
        baseColor.r,
        baseColor.g,
        baseColor.b
    );
}

// Update geometry and surface normals
planetGeometry.attributes.position.needsUpdate = true;

planetGeometry.setAttribute(
    "color",
    new THREE.Float32BufferAttribute(colors, 3)
);

planetGeometry.computeVertexNormals();


// =====================================
// PROCEDURAL VOLCANIC TEXTURES
// =====================================

function createVolcanicTextures() {

    const width = 2048;
    const height = 1024;

    // -----------------------------
    // ROCK SURFACE TEXTURE
    // -----------------------------

    const rockCanvas = document.createElement("canvas");
    rockCanvas.width = width;
    rockCanvas.height = height;

    const rockCtx = rockCanvas.getContext("2d");

    rockCtx.fillStyle = "#241014";
    rockCtx.fillRect(0, 0, width, height);

    // Add natural rocky variations
    for (let i = 0; i < 30000; i++) {

        const x = Math.random() * width;
        const y = Math.random() * height;
        const radius = Math.random() * 5 + 0.5;

        const shade = Math.floor(Math.random() * 65);

        rockCtx.fillStyle = `rgba(
            ${55 + shade},
            ${12 + shade * 0.12},
            ${16 + shade * 0.1},
            0.55
        )`;

        rockCtx.beginPath();
        rockCtx.arc(x, y, radius, 0, Math.PI * 2);
        rockCtx.fill();
    }

    // -----------------------------
    // LAVA EMISSION TEXTURE
    // -----------------------------

    const lavaCanvas = document.createElement("canvas");
    lavaCanvas.width = width;
    lavaCanvas.height = height;

    const lavaCtx = lavaCanvas.getContext("2d");

    lavaCtx.fillStyle = "#000000";
    lavaCtx.fillRect(0, 0, width, height);

    // Draw branching lava fissures
    function drawFissure(x, y, length, angle, depth) {

        if (depth <= 0 || length < 5) return;

        const segments = 7;
        const points = [{ x, y }];

        for (let i = 0; i < segments; i++) {

            const previous = points[points.length - 1];

            points.push({
                x: previous.x +
                    Math.cos(angle + (Math.random() - 0.5) * 0.5) *
                    length / segments,

                y: previous.y +
                    Math.sin(angle + (Math.random() - 0.5) * 0.5) *
                    length / segments
            });
        }

        // Outer lava glow
        lavaCtx.beginPath();
        lavaCtx.moveTo(points[0].x, points[0].y);

        for (let i = 1; i < points.length; i++) {
            lavaCtx.lineTo(points[i].x, points[i].y);
        }

        lavaCtx.strokeStyle = "#ff2400";
        lavaCtx.lineWidth = depth === 1 ? 3 : 7;
        lavaCtx.shadowColor = "#ff1800";
        lavaCtx.shadowBlur = 18;
        lavaCtx.lineCap = "round";
        lavaCtx.stroke();

        // Bright molten centre
        lavaCtx.beginPath();
        lavaCtx.moveTo(points[0].x, points[0].y);

        for (let i = 1; i < points.length; i++) {
            lavaCtx.lineTo(points[i].x, points[i].y);
        }

        lavaCtx.strokeStyle = "#ff9b32";
        lavaCtx.lineWidth = 1.5;
        lavaCtx.shadowColor = "#ff5a00";
        lavaCtx.shadowBlur = 10;
        lavaCtx.stroke();

        lavaCtx.shadowBlur = 0;

        // Branching fissures
        if (depth > 1) {

            const branch = points[Math.floor(
                points.length * 0.5
            )];

            drawFissure(
                branch.x,
                branch.y,
                length * 0.55,
                angle + (Math.random() - 0.5) * 1.4,
                depth - 1
            );
        }
    }

    // Main fissure networks
    for (let i = 0; i < 55; i++) {

        drawFissure(
            Math.random() * width,
            Math.random() * height,
            100 + Math.random() * 240,
            Math.random() * Math.PI * 2,
            3
        );
    }

    // Convert canvases into Three.js textures
    const rockTexture = new THREE.CanvasTexture(rockCanvas);
    rockTexture.colorSpace = THREE.SRGBColorSpace;
    rockTexture.anisotropy =
        renderer.capabilities.getMaxAnisotropy();

    const lavaTexture = new THREE.CanvasTexture(lavaCanvas);
    lavaTexture.colorSpace = THREE.SRGBColorSpace;
    lavaTexture.anisotropy =
        renderer.capabilities.getMaxAnisotropy();

    return {
        rockTexture,
        lavaTexture
    };
}

const volcanicTextures = createVolcanicTextures();


// Create volcanic material

const planetMaterial = new THREE.MeshStandardMaterial({

    map: volcanicTextures.rockTexture,

    emissive: new THREE.Color(0xff3510),
    emissiveMap: volcanicTextures.lavaTexture,
    emissiveIntensity: 2.5,

    roughness: 0.95,
    metalness: 0.05
});

// Create the planet mesh
const planet = new THREE.Mesh(
    planetGeometry,
    planetMaterial
);

planet.position.set(0, -3, 0);
scene.add(planet);


// 5. Create the sun
const sunGeometry = new THREE.SphereGeometry(2, 64, 64);

const sunMaterial = new THREE.MeshBasicMaterial({
    color: 0xff641c
});

const sun = new THREE.Mesh(sunGeometry, sunMaterial);

sun.position.set(0, 2, -5);
scene.add(sun);

// SUN CORONA — glowing outer atmosphere
const corona = new THREE.Mesh(
    new THREE.SphereGeometry(2.4, 64, 64),
    new THREE.MeshBasicMaterial({
        color: 0xff3100,
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        side: THREE.BackSide,
        depthWrite: false
    })
);

corona.position.copy(sun.position);
scene.add(corona);

// 6. Add sunlight
const sunlight = new THREE.PointLight(0xff481c, 180, 40);

sunlight.position.copy(sun.position);
scene.add(sunlight);

// Ambient lighting
// =====================================
// CINEMATIC PLANET LIGHTING
// =====================================

// Soft red ambient illumination
const ambientLight = new THREE.AmbientLight(
    0x8c2635,
    1.8
);
scene.add(ambientLight);

// Main light illuminating the front of the planet
const frontLight = new THREE.DirectionalLight(
    0xff5b45,
    3.5
);

frontLight.position.set(-5, 6, 10);
scene.add(frontLight);

// Secondary crimson side lighting
const sideLight = new THREE.PointLight(
    0xff160d,
    35,
    25
);

sideLight.position.set(6, 1, 4);
scene.add(sideLight);

// Keep the dramatic sunlight behind the planet
sunlight.intensity = 180;

// 7. Add the red atmosphere
const atmosphere = new THREE.Mesh(
    new THREE.SphereGeometry(4.65, 96, 96),
    new THREE.MeshBasicMaterial({
        color: 0xff2418,
        transparent: true,
        opacity: 0.16,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending
    })
);

atmosphere.position.copy(planet.position);
scene.add(atmosphere);

// =====================================
// CINEMATIC ANIMATION
// =====================================

const clock = new THREE.Clock();

// Remember where the sunrise begins
const sunriseStart = -0.5;
const sunriseEnd = 2;

sun.position.y = sunriseStart;
corona.position.copy(sun.position);
sunlight.position.copy(sun.position);

function animate() {
    requestAnimationFrame(animate);

    // Time elapsed since animation started
    const elapsed = clock.getElapsedTime();

    // 1. Rotate the planet
    planet.rotation.y = elapsed * 0.035;

    // 2. Slowly raise the sun
    const progress = Math.min(elapsed / 5, 1);

    // Smooth easing
    const eased = progress * progress *
        (3 - 2 * progress);

    sun.position.y = THREE.MathUtils.lerp(
        sunriseStart,
        sunriseEnd,
        eased
    );

    // Keep the corona and sunlight attached to the sun
    corona.position.copy(sun.position);
    sunlight.position.copy(sun.position);

    // 3. Make the sun glow pulse gently
    const glow = 1 + Math.sin(elapsed * 1.5) * 0.04;

    corona.scale.setScalar(glow);

    // 4. Slowly rotate the atmosphere
    atmosphere.rotation.y = planet.rotation.y;

    // 5. Render the 3D world
    renderer.render(scene, camera);
}

animate();

// 9. Resize the scene
window.addEventListener("resize", () => {
    const width = container.clientWidth;
    const height = container.clientHeight;

    camera.aspect = width / height;
    camera.updateProjectionMatrix();

    renderer.setSize(width, height);
});
