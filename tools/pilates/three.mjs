// Só as peças do three.js (licença MIT) que o treinador de Pilates usa.
// Para refazer: npm i three@0.188.0 esbuild  e  npx esbuild tools/pilates/three.mjs --bundle --minify --format=esm --legal-comments=eof --outfile=lib/pilates/three.js
export {
  ACESFilmicToneMapping, AdditiveBlending, AmbientLight, Bone, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CapsuleGeometry, CatmullRomCurve3,
  Color, CylinderGeometry, DirectionalLight, DoubleSide, ExtrudeGeometry, Group, HemisphereLight, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, MeshBasicMaterial,
  Matrix4, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Quaternion, RepeatWrapping, Scene, ShadowMaterial, Shape, Skeleton, SkinnedMesh,
  SphereGeometry, SRGBColorSpace, TextureLoader, TubeGeometry, Vector3, WebGLRenderer, CircleGeometry, NeutralToneMapping, LinearFilter,
} from 'three';
export { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
