import "three";
declare module "three" {
  interface Object3D { isMesh?: boolean; isPoints?: boolean; isLight?: boolean; isLineSegments?: boolean; isInstancedMesh?: boolean; material?: any; geometry?: any }
}
declare global { interface Window { STIMWORLD?: any; claude?: any; holdFirstFrame?: boolean; valleyForTests?: unknown } }
