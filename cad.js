// Reuse a single WebGL context for all the models, including the small parts.
// Each visible canvas keeps its last frame. Nothing runs between interactions.
(() => {
  'use strict';
  if (!window.WebGL2RenderingContext || !window.DecompressionStream ||
      !window.IntersectionObserver || !window.ResizeObserver) return;

  const cache = new Map();
  async function load(name) {
    // Classic scripts also work when the portfolio is opened locally via file://.
    const source = document.createElement('script');
    const version = name.startsWith('mocap-') ? 3 : 2;
    source.src = 'assets/cad/' + name + '.js?v=' + version;
    try {
      await new Promise((resolve, reject) => {
        source.onload = resolve;
        source.onerror = reject;
        document.head.append(source);
      });
      const {count, groups, view, keel, data, hulls, decal} = source.model;
      const raw = atob(data);
      const compressed = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) compressed[i] = raw.charCodeAt(i);
      const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'));
      const bytes = await new Response(stream).arrayBuffer();
      // xyz (3 signed shorts), normal (3 signed bytes), ambient occlusion (1 byte).
      // The triangle indices start on a 4-byte boundary after the vertex data.
      const vertices = new Int16Array(bytes, 0, count * 5);
      const indices = new (count < 65536 ? Uint16Array : Uint32Array)(bytes, (count * 10 + 3) & ~3);
      const mesh = {vertices, indices, groups, view, keel, hulls};
      if (decal) {
        const image = new Image();
        image.src = 'data:image/png;base64,' + decal.png;
        try {
          await image.decode();
          mesh.decal = {image, frame: decal.frame};
        } catch { /* Keep the CAD visible if the decal cannot be decoded. */ }
      }
      return mesh;
    } finally {
      source.remove();
    }
  }

  function model(name) {
    const key = name === 'kevin-keel' ? 'kevin-bow' : name;
    if (!cache.has(key)) cache.set(key, load(key).catch(error => {
      cache.delete(key);
      throw error;
    }));
    return cache.get(key);
  }

  function createRenderer() {
    const stage = document.createElement('canvas');
    const gl = stage.getContext('webgl2', {alpha: true, antialias: true, powerPreference: 'low-power'});
    if (!gl) throw Error('3D unavailable');
    const program = gl.createProgram();
    function shader(type, source) {
      const unit = gl.createShader(type);
      gl.shaderSource(unit, source);
      gl.compileShader(unit);
      if (!gl.getShaderParameter(unit, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(unit));
      gl.attachShader(program, unit);
      gl.deleteShader(unit);
    }
    shader(gl.VERTEX_SHADER, `#version 300 es
      layout(location=0) in vec3 position;
      layout(location=1) in vec3 normal;
      layout(location=2) in float occlusion;
      uniform mat3 view;
      uniform vec4 frame;
      uniform vec3 translation;
      out vec3 local;
      out vec3 N;
      out float ao;
      void main() {
        vec3 p = view * (position + translation);
        local = position;
        gl_Position = vec4(p.xy * frame.xy + frame.zw, -p.z, 1.);
        N = view * normal;
        ao = occlusion;
      }`);
    shader(gl.FRAGMENT_SHADER, `#version 300 es
      precision highp float;
      in vec3 N;
      in float ao;
      in vec3 local;
      uniform sampler2D decal;
      uniform vec4 placement;
      uniform vec4 tint;
      uniform vec2 finish;
      out vec4 colour;
      void main() {
        vec3 n = normalize(N);
        if (n.z < 0.) n = -n;
        vec3 key = normalize(vec3(-.55, .78, .6));
        vec3 fill = normalize(vec3(.9, .25, .4));
        float diffuse = .36 + .13 * n.y + .74 * max(0., dot(n,key)) + .31 * max(0., dot(n,fill));
        float edge = pow(1. - clamp(n.z, 0., 1.), 3.);
        float metal = finish.x;
        float rough = max(.15, finish.y);
        vec3 r = reflect(vec3(0., 0., -1.), n);
        float strip = smoothstep(.74 - rough * .5, .82, dot(r, key));
        float highlight = pow(max(0.,dot(r,fill)), 5. / rough);
        float studio = .4 + .34 * abs(r.y) + .83 * strip + .53 * highlight;
        vec3 paint = tint.rgb;
        // Project the original Fusion tail marking onto both sides of the fin.
        if (placement.z != 0.) {
          vec2 delta = local.yz - placement.xy;
          vec2 uv = vec2(dot(delta, placement.zw) * sign(local.x),
                         dot(delta, vec2(placement.w, -placement.z)) *
                         float(textureSize(decal, 0).x) / float(textureSize(decal, 0).y)) + .5;
          if (all(greaterThanEqual(uv, vec2(0))) && all(lessThanEqual(uv, vec2(1)))) {
            vec4 label = texture(decal,uv);
            paint = mix(paint,label.rgb,label.a);
          }
        }
        vec3 base = paint * mix(diffuse, studio, metal);
        base += (.035 + .05 * metal) * (strip + highlight) + .085 * edge;
        base *= mix(.32, 1., ao);
        float alpha = tint.a + (1. - tint.a) * edge * .55;
        colour = vec4(pow(max(base,vec3(0.)),vec3(.45455)), alpha);
      }`);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const uniform = key => gl.getUniformLocation(program, key);
    const view = uniform('view'), frame = uniform('frame'), tint = uniform('tint'), finish = uniform('finish');
    const translation = uniform('translation');
    const placement = uniform('placement');
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.vertexAttribPointer(0, 3, gl.SHORT, true, 10, 0);
    gl.vertexAttribPointer(1, 3, gl.BYTE, true, 10, 6);
    gl.vertexAttribPointer(2, 1, gl.UNSIGNED_BYTE, true, 10, 9);
    for (const i of [0, 1, 2]) gl.enableVertexAttribArray(i);
    gl.enable(gl.DEPTH_TEST);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    let current;
    return (mesh, context, matrix, framing, progress) => {
      if (gl.isContextLost()) throw Error('3D context lost');
      const {width, height} = context.canvas;
      if (stage.width !== width) stage.width = width;
      if (stage.height !== height) stage.height = height;
      gl.viewport(0, 0, width, height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (mesh !== current) {
        if (mesh.decal) {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, mesh.decal.image);
          gl.uniform4fv(placement, mesh.decal.frame);
        } else {
          gl.uniform4f(placement, 0, 0, 0, 0);
        }
        gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
        current = mesh;
      }
      gl.uniformMatrix3fv(view, false, matrix);
      gl.uniform4fv(frame, framing);
      const size = mesh.indices.BYTES_PER_ELEMENT;
      let offset = 0;
      gl.uniform3f(translation, 0, 0, 0);
      for (const [count, r, g, b, a, metal, rough, part] of mesh.groups) {
        if (part !== undefined) {
          const [dx, dy, dz] = mesh.hulls[part];
          gl.uniform3f(translation, dx * progress, dy * progress, dz * progress);
        }
        if (a < 1) {
          gl.enable(gl.BLEND);
          gl.depthMask(false);
        }
        // As the clear case closes more panels overlap in front of the board.
        gl.uniform4f(tint, r, g, b, a < 1 ? a * (1 - .5 * progress) : a);
        gl.uniform2f(finish, metal, rough);
        gl.drawElements(gl.TRIANGLES, count, size === 2 ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT, offset);
        offset += size * count;
      }
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      context.globalCompositeOperation = 'copy';
      context.drawImage(stage, 0, 0);
    };
  }

  // A new projection is fitted on resize. Rotating a long part can reduce the
  // scale to keep its tips in view, but never cancels the visitor's own zoom.
  function bounds(mesh, m, progress) {
    let left = Infinity, bottom = Infinity, right = -Infinity, top = -Infinity;
    // Assembly hulls use the same translation as the display geometry, so
    // fitting during assembly needs only the outermost points of each part.
    const stride = mesh.hulls ? 3 : 5;
    for (const [dx, dy, dz, vertices] of mesh.hulls || [[0, 0, 0, mesh.vertices]]) {
      const shift = 32767 * progress;
      const tx = dx * shift, ty = dy * shift, tz = dz * shift;
      for (let i = 0; i < vertices.length; i += stride) {
        const x = vertices[i]+tx, y = vertices[i+1]+ty, z = vertices[i+2]+tz;
        const a = x*m[0] + y*m[3] + z*m[6], b = x*m[1] + y*m[4] + z*m[7];
        left = Math.min(left, a);
        right = Math.max(right, a);
        bottom = Math.min(bottom, b);
        top = Math.max(top, b);
      }
    }
    return [(right + left)/65534, (top + bottom)/65534, (right - left)/32767, (top - bottom)/32767];
  }

  function rotate(matrix, axis, angle) {
    const c = Math.cos(angle), s = Math.sin(angle);
    for (let i = 0; i < 9; i += 3) {
      const a = matrix[i + axis], b = matrix[i + 2];
      matrix[i + axis] = a*c + b*s;
      matrix[i + 2] = b*c - a*s;
    }
  }

  let draw;
  const icon = id => '<svg class="icon" aria-hidden="true"><use href="#i-' + id + '"/></svg>';
  const tool = (id, label) => '<button type="button" data-action="' + id + '" aria-label="' + label + '" title="' + label + '">' + icon(id) + '</button>';
  function viewer(host) {
    const small = host.matches('.parts figure');
    const original = host.querySelector('.full,.part-link');
    let slot = host;
    if (small) {
      slot = document.createElement('div');
      slot.className = 'cad-part';
      original.before(slot);
      slot.append(original);
    }
    const surface = document.createElement('div');
    surface.className = 'cad-view';
    surface.hidden = true;
    surface.innerHTML = `
      <canvas tabindex="0" role="img"></canvas>
      <span class="cad-hint">${icon('orbit')}<span>Drag to rotate</span></span>
      <a class="cad-render" target="_blank" rel="noopener">Render
        <svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M5 19 19 5M5 5h14v14"/></svg>
      </a>
      <div class="cad-tools">
        ${tool('minus','Zoom out')}${tool('plus','Zoom in')}${tool('reset','Reset view')}${tool('zoom','Expand model')}
      </div>`;
    slot.append(surface);
    const canvas = surface.querySelector('canvas');
    const context = canvas.getContext('2d');
    const link = surface.querySelector('.cad-render');
    const expand = surface.querySelector('[data-action="zoom"]');
    const pointers = new Map();
    let mesh, matrix, home, loaded, modal, pending, fit, portrait;
    const configuration = host.parentElement.querySelector('.switch');
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    let position = 0, target = 0, previousTime = 0;
    let zoom = 1, x = 0, y = 0, moved = false;
    const limit = value => Math.max(.45, Math.min(6, value));
    const reset = () => {
      matrix = home.slice();
      zoom = 1;
      x = y = 0;
      fit = null;
    };

    function fallback() {
      surface.hidden = true;
      slot.classList.remove('cad-ready');
      if (configuration) host.parentElement.querySelector('figcaption').append(configuration);
      modal?.close();
      mesh = null;
    }

    function paint(time) {
      pending = null;
      if (!mesh || !canvas.clientWidth || !canvas.clientHeight) return;
      if (position !== target) {
        const step = reducedMotion.matches ? 1 : Math.max(0, time - previousTime) / 880;
        previousTime = time;
        position = target ? Math.min(1, position+step) : Math.max(0, position-step);
        fit = null;
        if (position !== target) schedule();
      }
      const progress = position * position * (3 - 2 * position);
      const w = canvas.clientWidth, h = canvas.clientHeight;
      const scale = Math.min(2, Math.max(1.25, devicePixelRatio), 2400/Math.max(w,h));
      const width = Math.round(w*scale), height = Math.round(h*scale);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        fit = null;
      }
      const upright = loaded === 'kevin-case-exploded' && w < h;
      if (upright !== portrait) {
        const sign = upright ? 1 : -1;
        for (const m of [matrix, home]) {
          for (let i = 0; i < 9; i += 3) {
            [m[i], m[i + 1]] = [-sign*m[i + 1], sign*m[i]];
          }
        }
        portrait = upright;
      }
      const compact = small && !modal;
      const availableW = w*(compact ? .90 : .92);
      const padding = w < 690 ? 88 : 70;
      const stacked = configuration && w < 490;
      const availableH = compact ? h*.85 : Math.min(h*.90, Math.max(h*.45, h-padding-(stacked ? 41 : 0)));
      function scaleFor(box) {
        return Math.min(availableW / box[2], availableH / box[3]);
      }
      if (!fit) fit = scaleFor(bounds(mesh, home, progress));
      const box = bounds(mesh, matrix, progress);
      const size = Math.min(fit, scaleFor(box))*zoom;
      try {
        const lift = compact ? 0 : stacked ? 26 : configuration ? 12 : 6;
        draw(mesh, context, matrix, [2*size/w, 2*size/h, 2*(x-box[0]*size)/w, 2*(y+lift-box[1]*size)/h], progress);
      } catch {
        fallback();
        draw = null;
      }
    }

    function schedule() {
      if (!pending) pending = requestAnimationFrame(paint);
    }

    async function show() {
      const name = host.dataset.cad;
      try {
        draw ||= createRenderer();
        slot.classList.add('cad-loading');
        const next = await model(name);
        if (host.dataset.cad !== name) return;
        mesh = next;
        loaded = name;
        home = (name === 'kevin-keel' ? mesh.keel : mesh.view).slice();
        reset();
        portrait = false;
        const title = small ? host.querySelector('figcaption').textContent :
          configuration?.getAttribute('aria-label') || (host.querySelector('.render') || host.querySelector('img')).alt;
        canvas.setAttribute('aria-label', title + '. Drag or use arrow keys to rotate. Plus and minus zoom. Home resets.');
        link.href = original.href;
        link.setAttribute('aria-label', 'Open original render in a new tab');
        if (configuration) {
          position = target = Number(configuration.querySelector('[data-state=assembled]').getAttribute('aria-pressed') === 'true');
          if (name === 'kevin-case-exploded') {
            link.firstChild.textContent = 'Labelled view ';
            link.setAttribute('aria-label','Open the labelled exploded view in a new tab');
          }
          surface.append(configuration);
        }
        slot.classList.add('cad-ready');
        surface.hidden = false;
        schedule();
      } catch {
        if (host.dataset.cad === name) fallback();
      } finally {
        if (host.dataset.cad === name) slot.classList.remove('cad-loading');
      }
    }
    new ResizeObserver(schedule).observe(canvas);
    new MutationObserver(() => { link.href = original.href; }).observe(original, {attributes:true, attributeFilter:['href']});
    // Reverse at the current position, even when dragging or expanded. The
    // same canvas, camera and geometry stay in use throughout the transition.
    configuration?.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button || !mesh) return;
      const next = Number(button.dataset.state === 'assembled');
      if (target === next) return;
      for (const peer of configuration.querySelectorAll('button')) {
        peer.setAttribute('aria-pressed', String(peer === button));
      }
      target = next;
      previousTime = performance.now();
      if (button.dataset.render) link.href = button.dataset.render;
      if (loaded === 'frame-exploded') link.href = 'assets/frame-' + button.dataset.state + '.webp';
      schedule();
    });

    function toggleSize() {
      if (modal) return modal.close();
      modal = document.createElement('dialog');
      modal.className = 'cad-pop';
      modal.setAttribute('aria-label', 'Expanded model');
      document.body.append(modal);
      modal.append(surface);
      expand.innerHTML = icon('close');
      expand.setAttribute('aria-label', expand.title = 'Close expanded model');
      const dismiss = () => modal.close();
      window.addEventListener('hashchange', dismiss);
      modal.onclose = () => {
        window.removeEventListener('hashchange', dismiss);
        slot.append(surface);
        modal.remove();
        modal = null;
        expand.innerHTML = icon('zoom');
        expand.setAttribute('aria-label', expand.title = 'Expand model');
        expand.focus({preventScroll:true});
        schedule();
      };
      modal.showModal();
      canvas.focus({preventScroll:true});
      schedule();
    }

    surface.querySelector('.cad-tools').addEventListener('click', event => {
      switch (event.target.closest('button')?.dataset.action) {
        case 'zoom': return toggleSize();
        case 'reset': reset(); break;
        case 'plus': zoom = limit(zoom*1.25); break;
        case 'minus': zoom = limit(zoom/1.25); break;
      }
      schedule();
    });
    canvas.addEventListener('keydown', event => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      switch (event.key) {
        case 'ArrowLeft': rotate(matrix, 0, -.16); break;
        case 'ArrowRight': rotate(matrix, 0, .16); break;
        case 'ArrowUp': rotate(matrix, 1, .16); break;
        case 'ArrowDown': rotate(matrix, 1, -.16); break;
        case '+': case '=': zoom = limit(zoom*1.2); break;
        case '-': zoom = limit(zoom/1.2); break;
        case 'Home': reset(); break;
        case 'Enter': return toggleSize();
        default: return;
      }
      event.preventDefault();
      schedule();
    });
    canvas.addEventListener('wheel', event => {
      if (!modal && !event.ctrlKey && document.activeElement !== canvas) return;
      const next = limit(zoom*Math.exp(-event.deltaY*(event.deltaMode ? .045 : .0016)));
      if (!modal && !event.ctrlKey && next === zoom) return;
      event.preventDefault();
      zoom = next;
      schedule();
    }, {passive:false});
    canvas.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      if (!pointers.size) moved = false;
      else moved = true;
      canvas.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, event);
    });
    canvas.addEventListener('pointermove', event => {
      const last = pointers.get(event.pointerId);
      if (!last) return;
      const dx = event.clientX - last.clientX, dy = event.clientY - last.clientY;
      if (!moved && Math.hypot(dx,dy) < 3) return;
      moved = true;
      pointers.set(event.pointerId, event);
      if (pointers.size > 1 || event.shiftKey) {
        const other = [...pointers.values()].find(p => p.pointerId !== event.pointerId);
        if (other) {
          const distance = p => Math.hypot(other.clientX-p.clientX, other.clientY-p.clientY);
          zoom = limit(zoom * distance(event) / Math.max(1,distance(last)));
        }
        x += dx / pointers.size;
        y -= dy / pointers.size;
      } else {
        const gain = Math.PI / Math.max(170, Math.min(canvas.clientWidth, canvas.clientHeight));
        rotate(matrix, 0, dx * gain);
        rotate(matrix, 1, -dy * gain);
      }
      schedule();
    });
    canvas.addEventListener('lostpointercapture', event => pointers.delete(event.pointerId));
    canvas.addEventListener('dblclick', () => { reset(); schedule(); });
    canvas.addEventListener('click', () => { if (small && !moved && !modal) toggleSize(); });
    return show;
  }

  const waiting = new WeakMap();
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      waiting.get(entry.target)();
    }
  });
  for (const host of document.querySelectorAll('[data-cad]')) {
    waiting.set(host, viewer(host));
    observer.observe(host);
  }
})();
