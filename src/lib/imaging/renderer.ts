import type { Adjustments, CropState } from '../../types'
import { getCropGeometry } from './geometry'
import { FRAGMENT_SHADER, VERTEX_SHADER } from './shaders'

const UNIFORM_NAMES = [
  'uImage',
  'uCropOrigin',
  'uCropSize',
  'uRotation',
  'uFlip',
  'uSourceSize',
  'uSeed',
  'uExposure',
  'uContrast',
  'uHighlights',
  'uShadows',
  'uTemperature',
  'uTint',
  'uVibrance',
  'uSaturation',
  'uFade',
  'uGrain',
  'uVignette',
] as const

type UniformName = (typeof UNIFORM_NAMES)[number]

export interface RenderOptions {
  sourceWidth: number
  sourceHeight: number
  targetWidth: number
  targetHeight: number
  crop: CropState
  adjustments: Adjustments
  seed?: number
}

function compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type)
  if (!shader) throw new Error('Unable to create WebGL shader.')
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader) || 'Unknown shader error'
    gl.deleteShader(shader)
    throw new Error(`WebGL shader failed to compile: ${info}`)
  }
  return shader
}

function createProgram(gl: WebGL2RenderingContext): WebGLProgram {
  const vertex = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER)
  const fragment = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER)
  const program = gl.createProgram()
  if (!program) throw new Error('Unable to create WebGL program.')
  gl.attachShader(program, vertex)
  gl.attachShader(program, fragment)
  gl.linkProgram(program)
  gl.deleteShader(vertex)
  gl.deleteShader(fragment)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(program) || 'Unknown link error'
    gl.deleteProgram(program)
    throw new Error(`WebGL program failed to link: ${info}`)
  }
  return program
}

export class WebGLRenderer {
  private readonly gl: WebGL2RenderingContext
  private readonly program: WebGLProgram
  private readonly uniforms: Record<UniformName, WebGLUniformLocation | null>
  private readonly texture: WebGLTexture
  private readonly vao: WebGLVertexArrayObject
  private source: CanvasImageSource | null = null
  private sourceWidth = 1
  private sourceHeight = 1
  private readonly maxTextureSize: number

  constructor(canvas: HTMLCanvasElement, options: { preserveDrawingBuffer?: boolean } = {}) {
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: options.preserveDrawingBuffer ?? false,
      powerPreference: 'high-performance',
    })
    if (!gl) throw new Error('This browser does not support WebGL2, which Softlight needs to render photos.')
    this.gl = gl
    this.maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number
    this.program = createProgram(gl)

    const uniforms = {} as Record<UniformName, WebGLUniformLocation | null>
    for (const name of UNIFORM_NAMES) {
      uniforms[name] = gl.getUniformLocation(this.program, name)
    }
    this.uniforms = uniforms

    const texture = gl.createTexture()
    if (!texture) throw new Error('Unable to create WebGL texture.')
    this.texture = texture
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)

    // Full-screen quad as a TRIANGLE_STRIP. UV origin is top-left.
    const vertices = new Float32Array([
      -1, -1, 0, 1,
      1, -1, 1, 1,
      -1, 1, 0, 0,
      1, 1, 1, 0,
    ])
    const vao = gl.createVertexArray()
    if (!vao) throw new Error('Unable to create WebGL vertex array.')
    this.vao = vao
    gl.bindVertexArray(vao)
    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0)
    gl.enableVertexAttribArray(1)
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8)
    gl.bindVertexArray(null)
  }

  getMaxTextureSize(): number {
    return this.maxTextureSize
  }

  setSource(source: CanvasImageSource, width: number, height: number): void {
    if (this.source === source && this.sourceWidth === width && this.sourceHeight === height) return
    const gl = this.gl
    this.source = source
    this.sourceWidth = width
    this.sourceHeight = height
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.texture)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source as TexImageSource)
  }

  render({ sourceWidth, sourceHeight, targetWidth, targetHeight, crop, adjustments, seed = 0.42 }: RenderOptions): void {
    const gl = this.gl
    const canvas = gl.canvas as HTMLCanvasElement
    if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
      canvas.width = targetWidth
      canvas.height = targetHeight
    }

    const geometry = getCropGeometry(sourceWidth, sourceHeight, crop)
    const rotationIndex = crop.rotation / 90

    gl.viewport(0, 0, targetWidth, targetHeight)
    gl.useProgram(this.program)
    gl.bindVertexArray(this.vao)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.texture)
    gl.uniform1i(this.uniforms.uImage, 0)
    gl.uniform2f(this.uniforms.uCropOrigin, geometry.cropOrigin[0], geometry.cropOrigin[1])
    gl.uniform2f(this.uniforms.uCropSize, geometry.cropSize[0], geometry.cropSize[1])
    gl.uniform1i(this.uniforms.uRotation, rotationIndex)
    gl.uniform2f(this.uniforms.uFlip, crop.flipX ? 1 : 0, crop.flipY ? 1 : 0)
    gl.uniform2f(this.uniforms.uSourceSize, sourceWidth, sourceHeight)
    gl.uniform1f(this.uniforms.uSeed, seed)

    gl.uniform1f(this.uniforms.uExposure, adjustments.exposure)
    gl.uniform1f(this.uniforms.uContrast, adjustments.contrast)
    gl.uniform1f(this.uniforms.uHighlights, adjustments.highlights)
    gl.uniform1f(this.uniforms.uShadows, adjustments.shadows)
    gl.uniform1f(this.uniforms.uTemperature, adjustments.temperature)
    gl.uniform1f(this.uniforms.uTint, adjustments.tint)
    gl.uniform1f(this.uniforms.uVibrance, adjustments.vibrance)
    gl.uniform1f(this.uniforms.uSaturation, adjustments.saturation)
    gl.uniform1f(this.uniforms.uFade, adjustments.fade)
    gl.uniform1f(this.uniforms.uGrain, adjustments.grain)
    gl.uniform1f(this.uniforms.uVignette, adjustments.vignette)

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }

  dispose(releaseContext = false): void {
    const gl = this.gl
    try {
      gl.deleteTexture(this.texture)
      gl.deleteVertexArray(this.vao)
      gl.deleteProgram(this.program)
      if (releaseContext) {
        const lose = gl.getExtension('WEBGL_lose_context')
        lose?.loseContext()
      }
    } catch {
      // The context may already be lost; nothing left to release.
    }
  }
}
