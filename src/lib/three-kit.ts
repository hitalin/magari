// 間取りの立体（FloorModel.svelte）とロゴの立体（HeroLogo.svelte）が使う three.js の部品だけを出す。
// まるごと読むと gzip 185KB になるので、使う名前だけを並べて、束ねるときに残りを落とさせる

export {
	BufferGeometry,
	CylinderGeometry,
	DirectionalLight,
	DoubleSide,
	EdgesGeometry,
	ExtrudeGeometry,
	Float32BufferAttribute,
	HemisphereLight,
	LineBasicMaterial,
	LineSegments,
	Mesh,
	MeshLambertMaterial,
	OrthographicCamera,
	Path,
	PerspectiveCamera,
	Scene,
	Shape,
	Vector2,
	Vector3,
	WebGLRenderer,
} from "three";
export { OrbitControls } from "three/addons/controls/OrbitControls.js";
