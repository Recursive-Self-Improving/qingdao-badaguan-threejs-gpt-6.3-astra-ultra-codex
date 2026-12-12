import * as T from 'three'

// Keep the land's depth as well as its colour. Waves, birds and leaves can then
// move both in front of and behind the cached scenery on slower devices.
function landBuffer(renderer) {
  const size = new T.Vector2()
  const target = new T.WebGLRenderTarget(1, 1, {
    samples: Math.min(4, renderer.capabilities.maxSamples),
    depthTexture: new T.DepthTexture(1, 1),
    colorSpace: T.SRGBColorSpace,
  })
  const copy = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: { image: { value: target.texture }, depth: { value: target.depthTexture } },
      vertexShader: `
      varying vec2 coord;
      void main(){
        coord=uv;
        gl_Position=vec4(position.xy,0.,1.);
      }
    `,
      fragmentShader: `
      varying vec2 coord;
      uniform sampler2D image;
      uniform sampler2D depth;
      void main(){
        gl_FragDepth=texture2D(depth,coord).x;
        gl_FragColor=texture2D(image,coord);
        #include <colorspace_fragment>
      }
    `,
    }),
  )
  const screen = new T.Camera()
  copy.frustumCulled = false
  return (scene, camera, dirty) => {
    renderer.getDrawingBufferSize(size)
    if (dirty || target.width !== size.x || target.height !== size.y) {
      target.setSize(size.x, size.y)
      camera.layers.set(0)
      renderer.setRenderTarget(target)
      renderer.render(scene, camera)
      renderer.setRenderTarget(null)
    }
    renderer.render(copy, screen)
    renderer.autoClear = false
    camera.layers.set(1)
    renderer.render(scene, camera)
    renderer.autoClear = true
    camera.layers.enable(0)
  }
}

export function display(renderer, scene, camera) {
  const copy = landBuffer(renderer)
  const p = new T.Vector3(),
    q = new T.Quaternion()
  let previousZoom = 0,
    previousLight = -1,
    previousAspect = 0
  let misses = 0,
    cached = false,
    dirty = true,
    scale = 0
  function resize(moving) {
    const limit = moving ? 490000 : 2950000
    const ratio = Math.min(devicePixelRatio, 1.6, Math.sqrt(limit / (innerWidth * innerHeight)))
    if (
      scale !== ratio ||
      renderer.domElement.width !== Math.floor(innerWidth * ratio) ||
      renderer.domElement.height !== Math.floor(innerHeight * ratio)
    ) {
      scale = ratio
      renderer.setDrawingBufferSize(innerWidth, innerHeight, ratio)
      dirty = true
    }
  }
  return (delta, dusk) => {
    // Use real frame intervals so hardware accelerated browsers keep full
    // resolution and continuous canopy animation.
    if (!cached) {
      misses = delta > 0.068 ? misses + 1 : 0
      cached = misses >= 3 || (misses >= 2 && delta > 0.25)
    }
    const moving = !p.equals(camera.position) || !q.equals(camera.quaternion) || previousZoom !== camera.fov
    const changed = moving || previousAspect !== camera.aspect || previousLight !== dusk
    p.copy(camera.position)
    q.copy(camera.quaternion)
    previousZoom = camera.fov
    previousAspect = camera.aspect
    previousLight = dusk
    resize(cached && moving)
    if (cached && !moving) {
      dirty ||= changed
      copy(scene, camera, dirty)
      dirty = false
    } else {
      renderer.render(scene, camera)
      dirty = true
    }
    return cached
  }
}
