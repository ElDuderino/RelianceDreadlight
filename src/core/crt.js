// WebGL presenter: scales the internal 768x432 frame to the window through a CRT shader.

const VS = `
attribute vec2 p;
varying vec2 uv;
void main(){ uv = vec2(p.x*0.5+0.5, 0.5-p.y*0.5); gl_Position = vec4(p,0.0,1.0); }`;

const FS = `
precision mediump float;
uniform sampler2D tex;
uniform vec2 texSize;
uniform float time;
uniform float crt;
uniform float power;
varying vec2 uv;

vec2 curve(vec2 u){
  u = u*2.0-1.0;
  vec2 o = abs(u.yx)/vec2(5.0,4.2);
  u = u + u*o*o;
  return u*0.5+0.5;
}

void main(){
  vec2 q = uv;
  float sx = clamp(power*3.0, 0.004, 1.0);
  float sy = clamp((power-0.25)*1.4, 0.003, 1.0);
  if(power < 1.0){ q = (q-0.5)/vec2(sx, sy) + 0.5; }
  vec2 c = crt > 0.5 ? curve(q) : q;
  if(c.x<0.0||c.x>1.0||c.y<0.0||c.y>1.0){ gl_FragColor = vec4(0.0,0.0,0.0,1.0); return; }
  vec2 px = 1.0/texSize;
  vec3 col;
  if(crt > 0.5){
    float off = px.x*0.7 + length(c-0.5)*0.0025;
    col.r = texture2D(tex, c+vec2(off,0.0)).r;
    col.g = texture2D(tex, c).g;
    col.b = texture2D(tex, c-vec2(off,0.0)).b;
    vec3 b = vec3(0.0);
    b += texture2D(tex, c+vec2( 2.0, 0.0)*px).rgb;
    b += texture2D(tex, c+vec2(-2.0, 0.0)*px).rgb;
    b += texture2D(tex, c+vec2( 0.0, 2.0)*px).rgb;
    b += texture2D(tex, c+vec2( 0.0,-2.0)*px).rgb;
    b += texture2D(tex, c+vec2( 3.0, 3.0)*px).rgb;
    b += texture2D(tex, c+vec2(-3.0, 3.0)*px).rgb;
    b += texture2D(tex, c+vec2( 3.0,-3.0)*px).rgb;
    b += texture2D(tex, c+vec2(-3.0,-3.0)*px).rgb;
    b += texture2D(tex, c+vec2( 5.0, 0.0)*px).rgb;
    b += texture2D(tex, c+vec2(-5.0, 0.0)*px).rgb;
    b += texture2D(tex, c+vec2( 0.0, 5.0)*px).rgb;
    b += texture2D(tex, c+vec2( 0.0,-5.0)*px).rgb;
    b /= 12.0;
    col += b*b*0.75 + b*0.08;
    float s = abs(sin(c.y*texSize.y*3.14159));
    col *= mix(0.68, 1.06, pow(s, 0.7));
    float m = mod(gl_FragCoord.x, 3.0);
    vec3 mask = m < 1.0 ? vec3(1.07,0.95,0.95) : (m < 2.0 ? vec3(0.95,1.07,0.95) : vec3(0.95,0.95,1.07));
    col *= mask;
    vec2 v = c*(1.0-c.yx);
    col *= pow(clamp(v.x*v.y*18.0,0.0,1.0), 0.22);
    col *= 1.1 + 0.012*sin(time*57.0);
  } else {
    col = texture2D(tex, c).rgb;
  }
  if(power < 1.0){ col = col*power + vec3(0.75,0.85,1.0)*(1.0-power)*(1.0-abs(q.y-0.5)*2.0); }
  gl_FragColor = vec4(col, 1.0);
}`;

export class Presenter {
  // highp: phone GPUs really do run mediump at 16 bits, too coarse for the scanline and mask maths
  constructor(canvas, highp = false) {
    this.canvas = canvas;
    this.crt = true;
    this.power = 1;
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false });
    this.gl = gl;
    if (!gl) { this.ctx2d = canvas.getContext('2d'); return; }
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, highp ? FS.replace('mediump', 'highp') : FS));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    this.prog = prog;
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    this.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.u = {};
    for (const n of ['tex', 'texSize', 'time', 'crt', 'power']) this.u[n] = gl.getUniformLocation(prog, n);
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(this.canvas.clientWidth * dpr);
    const h = Math.round(this.canvas.clientHeight * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w; this.canvas.height = h;
    }
  }

  present(src, time) {
    this.resize();
    const gl = this.gl;
    if (!gl) {
      const x = this.ctx2d;
      x.imageSmoothingEnabled = false;
      x.drawImage(src, 0, 0, this.canvas.width, this.canvas.height);
      return;
    }
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.uniform1i(this.u.tex, 0);
    gl.uniform2f(this.u.texSize, src.width, src.height);
    gl.uniform1f(this.u.time, time);
    gl.uniform1f(this.u.crt, this.crt ? 1 : 0);
    gl.uniform1f(this.u.power, this.power);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}
