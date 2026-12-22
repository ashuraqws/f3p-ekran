// F3P salon akrobasi uçağı (Three.js). Bu dosya yalnız import() ile yüklenmeli: yüklenemezse sayfa çalışmaya devam eder.
import * as THREE from '../vendor/three.module.js';

const NAVY = '#0f2a5c', NAVY2 = '#1d3f7a', RED = '#d62828', WHITE = '#ffffff';
const TILT = 0.55, YAW = -0.36; // bakış: biraz üstten, burun hafifçe izleyiciye dönük
const LEVEL = Math.atan(Math.tan(-YAW) * Math.sin(TILT)); // bu bakışta burnun düşük görünmesini düzeltir
const LENGTH = 1.06 * Math.cos(YAW);

function buildModel() {
  const faces = {}, skin = color => faces[color] ||= new THREE.MeshLambertMaterial({ color });
  const model = new THREE.Group();

  // Köpük levha: yüzü renkli, kenarı lacivert (beyaz gövde açık zeminde böyle seçilir).
  function sheet(points, color, thickness, flat) {
    const shape = new THREE.Shape(points.map(([a, b]) => new THREE.Vector2(a, b)));
    const bevel = 0.005;
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: thickness, bevelEnabled: true, bevelThickness: 0.003, bevelSize: bevel, bevelOffset: -bevel * 0.4, bevelSegments: 1,
    });
    geometry.translate(0, 0, -thickness / 2);
    if (flat) geometry.rotateX(Math.PI / 2);
    model.add(new THREE.Mesh(geometry, [skin(color), skin(color === NAVY ? NAVY2 : NAVY)]));
  }
  // Yatay parçalar iki yanda aynıdır: [x, z] noktaları.
  function pair(points, color, thickness = 0.012) {
    sheet(points, color, thickness, true);
    sheet(points.map(([x, z]) => [x, -z]), color, thickness, true);
  }

  // Gövde yan profili, kabin, şerit ve büyük dümen
  sheet([[0.45, -0.032], [0.45, 0.032], [0.32, 0.058], [0.17, 0.112], [0.04, 0.112], [-0.12, 0.07], [-0.27, 0.06], [-0.35, 0.215], [-0.39, 0.225], [-0.39, -0.045], [-0.2, -0.075], [0.1, -0.09], [0.34, -0.066]], WHITE, 0.016);
  sheet([[0.3, 0.052], [0.17, 0.099], [0.045, 0.099], [-0.07, 0.07], [0.02, 0.045]], NAVY, 0.026);
  sheet([[0.44, -0.02], [0.44, 0.008], [0.1, 0.012], [-0.38, 0.03], [-0.38, -0.012], [0.1, -0.045]], RED, 0.024);
  sheet([[-0.405, -0.095], [-0.405, 0.235], [-0.46, 0.25], [-0.53, 0.235], [-0.56, 0.08], [-0.545, -0.06], [-0.48, -0.105]], RED, 0.014);
  // Yatay gövde levhası
  sheet([[0.44, -0.03], [0.44, 0.03], [0.25, 0.05], [-0.36, 0.034], [-0.36, -0.034], [0.25, -0.05]], WHITE, 0.012, true);

  // Kanat: beyaz iç, kırmızı çapraz panel, lacivert uç; arkada tam boy kanatçık
  pair([[0.17, 0.035], [0.155, 0.17], [-0.105, 0.23], [-0.115, 0.035]], WHITE);
  pair([[0.153, 0.18], [0.143, 0.28], [-0.098, 0.34], [-0.104, 0.24]], RED);
  pair([[0.142, 0.29], [0.125, 0.45], [0.1, 0.475], [-0.09, 0.475], [-0.097, 0.35]], NAVY);
  pair([[-0.13, 0.05], [-0.105, 0.475], [-0.2, 0.475], [-0.25, 0.4], [-0.255, 0.06]], WHITE);
  // Yatay kuyruk ve büyük irtifa dümeni
  pair([[-0.27, 0.03], [-0.33, 0.2], [-0.39, 0.2], [-0.39, 0.03]], WHITE);
  pair([[-0.405, 0.03], [-0.405, 0.235], [-0.5, 0.235], [-0.545, 0.17], [-0.53, 0.045]], NAVY);

  const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.026, 0.05, 20), skin(NAVY2));
  motor.rotation.z = -Math.PI / 2;
  motor.position.x = 0.475;
  model.add(motor);

  const prop = new THREE.Group();
  prop.position.x = 0.505;
  const blade = new THREE.BoxGeometry(0.008, 0.27, 0.024);
  prop.add(new THREE.Mesh(blade, skin(NAVY)));
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.138, 40), new THREE.MeshBasicMaterial({
    color: NAVY, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false, forceSinglePass: true,
  }));
  disc.rotation.y = Math.PI / 2;
  prop.add(disc);
  const cone = new THREE.Mesh(new THREE.SphereGeometry(0.019, 16, 12), skin(RED));
  cone.scale.x = 1.5;
  prop.add(cone);
  model.add(prop);
  return { model, prop };
}

/**
 * x, y: uçağın ortası (canvas'ın CSS pikseli, y aşağı). size: uçak boyu (px).
 * angle: ekrandaki yol eğimi, Math.atan2(dy, dx) (artı = burun aşağı). roll: gövde ekseninde yatış. Açılar radyan.
 * WebGL yoksa null döner.
 */
export function createPlane(canvas) {
  const attributes = { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' };
  let renderer;
  try {
    const context = canvas.getContext('webgl2', attributes);
    if (!context || context.isContextLost()) return null;
    renderer = new THREE.WebGLRenderer({ canvas, context, ...attributes });
  } catch {
    return null;
  }
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(0, 1, 0, -1, 0, 4000);
  camera.position.z = 2000;
  const key = new THREE.DirectionalLight(0xffffff, 0.75), front = new THREE.DirectionalLight(0xffffff, 0.85);
  key.position.set(0.35, 1, 0.5);
  front.position.set(0.1, 0, 1);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xdfe8f5, 2.1), key, front);

  const { model, prop } = buildModel();
  const heading = new THREE.Group(), view = new THREE.Group();
  view.rotation.set(TILT, YAW, 0);
  view.add(model);
  heading.add(view);
  scene.add(heading);

  let lost = false, disposed = false;
  const onLost = event => { event.preventDefault(); lost = true; };
  const onRestored = () => { lost = false; };
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);

  function resize(w, h) {
    if (disposed || !(w > 0 && h > 0)) return;
    renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.right = w;
    camera.bottom = -h;
    camera.updateProjectionMatrix();
  }
  resize(canvas.clientWidth || canvas.width, canvas.clientHeight || canvas.height);

  return {
    setPose({ x, y, angle = 0, roll = 0, size }) {
      heading.position.set(x, -y, 0);
      heading.rotation.z = LEVEL - angle;
      model.rotation.x = roll;
      heading.scale.setScalar(size / LENGTH);
    },
    render(timeMs) {
      if (lost || disposed) return;
      prop.rotation.x = (timeMs * 0.021) % (Math.PI * 2);
      renderer.render(scene, camera);
    },
    resize,
    dispose() {
      if (disposed) return;
      disposed = true;
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      scene.traverse(object => {
        object.geometry?.dispose();
        for (const material of [object.material ?? []].flat()) material.dispose();
      });
      renderer.dispose();
    },
  };
}
