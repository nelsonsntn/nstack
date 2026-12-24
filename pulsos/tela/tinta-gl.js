// CONTRATO DO MÓDULO: tinta-gl (pintor da lista de traços na placa de vídeo, WebGL2)
// - cria(tela) → { mostra(t) } ou null, se não houver WebGL2 (então vale o tinta-2d)
// Uma chamada de desenho por grupo (câmera ou recorte): a placa recebe os pontos numa textura e uma linha de números por pedaço, e faz a curva sozinha.
// Ordem do pintor: o mais novo fica mais perto. Um traço que se cruza não escurece em dobro, porque a profundidade dele só aceita a primeira tinta.
// Contexto perdido (troca de placa, aparelho que dorme): refaz-se tudo quando volta; enquanto isso, nada é desenhado.
(function (raiz) {
  'use strict';
  const { CAMPOS, MAXP } = raiz.Tinta;
  const COL = 1024, SUB = 2, PONTA = 5, VERTICES = 2 * ((MAXP - 1) * SUB + 2 * PONTA + 1);
  const VERTICE = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
layout(location=0) in vec4 A; layout(location=1) in vec4 B; layout(location=2) in vec4 C;
uniform sampler2D pontos; uniform vec4 M; uniform vec4 T; uniform float px;
out float grau; flat out vec4 cor;
vec2 P(int i) { i += int(A.x); return texelFetch(pontos, ivec2(i % ${COL}, i / ${COL}), 0).xy; }
void main() {
  int v = gl_VertexID >> 1, n = int(A.y), modo = int(B.w);
  float lado = (gl_VertexID & 1) == 0 ? -1.0 : 1.0;
  bool ini = (modo & 1) != 0, fim = (modo & 2) != 0, cheio = (modo & 4) != 0, reto = (modo & 8) != 0;
  int j0 = ini ? 1 : 0, total = (n - 1 - j0) * ${SUB}, k = clamp(v - ${PONTA}, 0, total), j = min(j0 + k / ${SUB}, n - 2);
  float t = float(k - (j - j0) * ${SUB}) / ${SUB}.0;
  vec2 c = P(j), d = P(j + 1), a = j == 0 ? c : 0.5 * (P(j - 1) + c), b = (j == n - 2 && !fim) ? d : 0.5 * (c + d);
  vec2 p = mix(mix(a, c, t), mix(c, b, t), t), g = mix(c - a, b - c, t);
  if (dot(g, g) < 1e-12) g = b - a;
  g = dot(g, g) < 1e-12 ? vec2(1.0, 0.0) : normalize(g);
  grau = B.x;
  if (B.x != B.y) { vec2 o = P(0), e = P(n - 1) - o; grau = mix(B.x, B.y, dot(p - o, e) / max(dot(e, e), 1e-9)); }
  float fina = 1.0;
  if (cheio) { if (lado < 0.0) { p = C.xy; grau = B.x; } else grau = B.y; }
  else {
    float r = 0.5 * A.z, meio = 1.0, vai = 0.0;
    if (r < 0.5 * px) { fina = r / (0.5 * px); r = 0.5 * px; } // mais fino que um pixel: um pixel, mais claro
    if (v < ${PONTA} && !ini && !reto) { float q = float(v) / ${PONTA}.0 * 1.5707963; vai = -cos(q); meio = sin(q); }
    int q = v - ${PONTA} - total;
    if (q > 0 && !fim && !reto) { float w = min(float(q) / ${PONTA}.0, 1.0) * 1.5707963; vai = sin(w); meio = cos(w); }
    p += (g * vai + vec2(-g.y, g.x) * lado * meio) * r;
  }
  int k3 = int(B.z);
  cor = vec4(float(k3 >> 16) / 255.0, float((k3 >> 8) & 255) / 255.0, float(k3 & 255) / 255.0, C.z * fina);
  vec2 tela = vec2(M.x * p.x + M.z * p.y + T.x, M.y * p.x + M.w * p.y + T.y);
  gl_Position = vec4(tela.x * T.z - 1.0, 1.0 - tela.y * T.w, 1.0 - 2.0 * (A.w + 1.0) / 65536.0, 1.0);
}`;
  const FRAGMENTO = `#version 300 es
precision highp float;
in float grau; flat in vec4 cor; uniform vec3 disco; out vec4 sai;
void main() {
  float a = clamp(grau, 0.0, 1.0) * cor.a;
  if (disco.z > 0.0) a *= clamp(disco.z - distance(gl_FragCoord.xy, disco.xy) + 0.5, 0.0, 1.0);
  sai = vec4(cor.rgb, a);
}`;

  function compila(gl) {
    const prog = gl.createProgram();
    [[gl.VERTEX_SHADER, VERTICE], [gl.FRAGMENT_SHADER, FRAGMENTO]].forEach(([tipo, texto]) => {
      const s = gl.createShader(tipo);
      gl.shaderSource(s, texto); gl.compileShader(s); gl.attachShader(prog, s);
    });
    gl.linkProgram(prog);
    if (gl.getProgramParameter(prog, gl.LINK_STATUS)) return prog;
    if (gl.isContextLost()) return null;
    throw new Error('A tinta não compilou: ' + gl.getProgramInfoLog(prog) + gl.getAttachedShaders(prog).map((s) => gl.getShaderInfoLog(s)).join(' '));
  }
  function monta(gl) {
    const prog = compila(gl);
    if (!prog) return null;
    const u = {}, buffer = gl.createBuffer(), textura = gl.createTexture();
    ['pontos', 'M', 'T', 'px', 'disco'].forEach((n) => { u[n] = gl.getUniformLocation(prog, n); });
    gl.useProgram(prog); gl.uniform1i(u.pontos, 0);
    gl.bindVertexArray(gl.createVertexArray()); gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    [0, 1, 2].forEach((i) => { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); });
    gl.bindTexture(gl.TEXTURE_2D, textura);
    [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach((f) => gl.texParameteri(gl.TEXTURE_2D, f, gl.NEAREST));
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS);
    return { u, linhas: 0, cabem: 0 };
  }

  function cria(tela) {
    const gl = tela.getContext('webgl2', { alpha: false, antialias: true, depth: true, stencil: false });
    if (!gl) return null;
    let e = monta(gl);
    tela.addEventListener('webglcontextlost', (ev) => { ev.preventDefault(); e = null; });
    tela.addEventListener('webglcontextrestored', () => { e = monta(gl); });

    function envia(t) {
      const linhas = Math.ceil(t.np / COL), usados = t.ni * CAMPOS;
      if (linhas > e.linhas) { e.linhas = Math.max(64, linhas * 2); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, COL, e.linhas, 0, gl.RG, gl.FLOAT, null); }
      if (linhas * COL * 2 > t.P.length) { const maior = new Float32Array(linhas * COL * 2); maior.set(t.P); t.P = maior; }
      if (linhas) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, COL, linhas, gl.RG, gl.FLOAT, t.P);
      if (usados > e.cabem) { e.cabem = t.I.length; gl.bufferData(gl.ARRAY_BUFFER, e.cabem * 4, gl.STREAM_DRAW); }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, t.I, 0, usados);
    }
    function grupo(t, g, n) {
      const [a, b, c, d, x, y] = g.M, u = e.u;
      gl.uniform4f(u.M, a, b, c, d); gl.uniform4f(u.T, x, y, 2 / t.w, 2 / t.h); gl.uniform1f(u.px, 1 / Math.hypot(a, b));
      if (g.dis) gl.uniform3f(u.disco, g.dis.x, t.h - g.dis.y, g.dis.r); else gl.uniform3f(u.disco, 0, 0, 0);
      if (g.rec) {
        const em = g.rec.map((q) => (a ? a * q + x : t.h - (b * q + y))), i = Math.max(0, Math.round(Math.min(...em))), f = Math.max(i, Math.round(Math.max(...em)));
        gl.enable(gl.SCISSOR_TEST);
        if (a) gl.scissor(i, 0, f - i, t.h); else gl.scissor(0, i, t.w, f - i); // com o aparelho em pé, o x do mundo desce a tela
      } else gl.disable(gl.SCISSOR_TEST);
      [0, 1, 2].forEach((q) => gl.vertexAttribPointer(q, 4, gl.FLOAT, false, CAMPOS * 4, (g.i0 * CAMPOS + q * 4) * 4));
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, VERTICES, n);
    }
    return {
      nome: 'gl',
      gl,
      mostra(t) {
        if (!e || gl.isContextLost()) return;
        if (tela.width !== t.w || tela.height !== t.h) { tela.width = t.w; tela.height = t.h; }
        gl.viewport(0, 0, t.w, t.h); gl.disable(gl.SCISSOR_TEST);
        gl.clearColor((t.fundo >> 16) / 255, ((t.fundo >> 8) & 255) / 255, (t.fundo & 255) / 255, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        if (!t.ni) return;
        envia(t);
        t.grupos.forEach((g, i) => { const n = (i + 1 < t.grupos.length ? t.grupos[i + 1].i0 : t.ni) - g.i0; if (n > 0) grupo(t, g, n); });
      },
    };
  }
  raiz.TintaGL = { cria };
})(this);
