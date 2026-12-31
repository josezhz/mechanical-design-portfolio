// Render only the X-525 display skin and the two sets of sampled Fluent pathlines.
(() => {
  'use strict';
  const root = document.querySelector('.flow-viewer');
  const find = selector => root.querySelector(selector);
  const canvas = find('canvas');
  const slot = root.parentElement;
  const reader = document.querySelector('dialog');
  const caption = document.querySelector('.flow-caption span');
  const play = find('[data-flow-play]');
  const expand = find('[data-flow-expand]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const period = 0.34; // seconds between markers, in the simulated flow
  const initial = { yaw: -39, pitch: -28, zoom: 1 };
  const camera = { ...initial };
  let renderer, payload, loading = false, visible = false, paused = reduced.matches;
  let power = 'on', animation = 0, previous = 0, time = 0;

  // Coordinates are relative to station X = 27 m. The archive contains the
  // positive-Y surface only. Each draw reflects a second instance about Y = 0.
  function unpack(encoded) {
    const bytes = Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
    const view = new DataView(bytes.buffer);
    let offset = 0;
    const u16 = () => view.getUint16((offset += 2) - 2, true);
    const coord = () => view.getInt16((offset += 2) - 2, true) / 900;
    const count = view.getUint32(0, true);
    const triangles = view.getUint32(4, true);
    offset = 8;
    const vertices = new Float32Array(count * 6);
    for (let i = 0; i < count; i++) {
      vertices.set([coord(), coord(), coord()], i * 6);
    }
    for (let i = 0; i < count; i++) {
      for (let d = 0; d < 3; d++) vertices[i * 6 + d + 3] = view.getInt8(offset + d) / 127;
      offset += 4;
    }
    const indices = new Uint16Array(triangles * 3);
    for (let i = 0; i < indices.length; i++) indices[i] = u16();
    function paths() {
      const samples = [], strip = [];
      const n = u16();
      for (let k = 0; k < n; k++) {
        const points = Array.from({length:u16()}, () => [coord(),coord(),coord(),u16()/100,u16()/40000]);
        const last = points.length - 1;
        // The two vertices at each point form a screen-space ribbon. Travel
        // time comes from Fluent. Phase offsets only space out the markers.
        for (let i = 0; i <= last; i++) {
          const a = points[Math.max(0, i-1)], b = points[Math.min(last, i+1)];
          const [x,y,z,speed,t] = points[i];
          const fade = Math.min(1, t / .04, (points[last][4] - t) / .055);
          for (const side of [-1,1]) {
            strip.push(samples.length / 10);
            samples.push(x,y,z,b[0]-a[0],b[1]-a[1],b[2]-a[2],speed,t+(k*.618034%1)*period,side,fade);
          }
        }
        strip.push(65535); // WebGL 2 primitive restart
      }
      if (samples.length / 10 >= 65535) throw new Error('Too many streamline samples');
      return [new Float32Array(samples), new Uint16Array(strip)];
    }
    const data = {skin:[vertices,indices], on:paths(), off:paths()};
    if (offset !== bytes.length) throw new Error('Incomplete Fluent display data');
    return data;
  }

  function makeRenderer(gl, data) {
    const common = `#version 300 es
      precision highp float;
      layout(location=0) in vec3 position;
      layout(location=1) in vec3 direction;
      uniform mat3 camera;
      uniform vec2 scale;
      uniform float lift;
      vec3 orient(vec3 p){
        if(gl_InstanceID == 1) p.y = -p.y;
        return camera * p;
      }
      vec4 project(){
        vec3 v = orient(position - vec3(0.,0.,1.4));
        return vec4(v.xy*scale + vec2(0.,lift), -v.z/90., 1.);
      }`;
    const fragment = `#version 300 es
      precision highp float;
      out vec4 color;
    `;
    function program(vertexCode, fragmentCode) {
      const p = gl.createProgram();
      for (const [type, code] of [[gl.VERTEX_SHADER,common+vertexCode],[gl.FRAGMENT_SHADER,fragment+fragmentCode]]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader,code);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
        gl.attachShader(p,shader);
        gl.deleteShader(shader);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const loc = name => gl.getUniformLocation(p,name);
      return {p,camera:loc('camera'),scale:loc('scale'),lift:loc('lift'),
              width:loc('width'),phase:loc('phase'),ramp:loc('ramp[0]')};
    }
    const skin = program(`
      out vec3 normal;
      void main(){
        normal = orient(direction);
        gl_Position = project();
      }`, `
      in vec3 normal;
      void main(){
        vec3 n = normalize(normal);
        vec3 light = normalize(vec3(-.45,.65,.78));
        float diffuse = max(0.,dot(n,light));
        float highlight = pow(max(0.,dot(n,normalize(light+vec3(0,0,1)))),26.);
        vec3 paint = mix(vec3(.22,.29,.37),vec3(.84,.89,.93),.15+.85*diffuse);
        paint += .13*highlight + .055*max(0.,n.z);
        color = vec4(paint,1.);
      }`);
    const flow = program(`
      layout(location=2) in vec4 track;
      uniform vec2 width;
      out vec4 line;
      void main(){
        vec2 along = orient(direction).xy;
        vec2 across = vec2(-along.y,along.x)/max(length(along),.00001);
        gl_Position = project();
        gl_Position.xy += across*track.z*width;
        line = track;
        line.y += float(gl_InstanceID)*.081;
      }`, `
      uniform float phase;
      uniform vec3 ramp[11];
      in vec4 line;
      void main(){
        float value = clamp((line.x-45.)/5.,0.,10.);
        int k = min(int(value),9);
        vec3 ink = mix(ramp[k],ramp[k+1],value-float(k));
        float y = abs(line.z);
        const float spacing = ${period};
        float age = mod(phase-line.y+spacing*.5,spacing)-spacing*.5;
        // Convert time along the path to pixel distance. Markers stay round
        // even where projection foreshortens a streamline or the air slows.
        float dt = length(vec2(dFdx(line.y),dFdy(line.y)));
        float dy = length(vec2(dFdx(line.z),dFdy(line.z)));
        float d = length(vec2(age*dy/max(dt,.000001),y));
        float head = 1.-smoothstep(.46,.69,d);
        float core = 1.-smoothstep(.26,.43,d);
        float tail = smoothstep(-.001,0.,age)*(1.-smoothstep(0.,.055,age));
        float radius = .15+.18*tail;
        float alpha = 1.-smoothstep(radius-.105,radius+.105,y);
        vec3 stroke = mix(ink*.78,ink,tail);
        stroke = mix(stroke,mix(vec3(.035,.12,.20),vec3(1.),core),head);
        color = vec4(stroke,max(head,alpha*(.72+.28*tail))*line.w);
      }`);
    // Samples at 5 m/s intervals from the native Fluent bgr-modern legend.
    const palette = ['31133e','455bce','3b9efe','1ad3d0','42f788','9efe40','dedf37','fea731','f36315','c92904','830602'];
    gl.useProgram(flow.p);
    gl.uniform3fv(flow.ramp, new Float32Array(palette.flatMap(hex => hex.match(/../g).map(c => parseInt(c,16)/255))));

    function geometry([array,indices],stride) {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      for (const [type,buffer] of [[gl.ARRAY_BUFFER,array],[gl.ELEMENT_ARRAY_BUFFER,indices]]) {
        gl.bindBuffer(type,gl.createBuffer());
        gl.bufferData(type,buffer,gl.STATIC_DRAW);
      }
      for (let i = 0; i < (stride === 6 ? 2 : 3); i++) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i,i===2?4:3,gl.FLOAT,false,stride*4,i*12);
      }
      gl.bindVertexArray(null);
      return {vao,count:indices.length};
    }
    const aircraft = geometry(data.skin,6);
    const paths = {on:geometry(data.on,10),off:geometry(data.off,10)};
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0,0,0,0);

    return (width,height) => {
      const y = camera.yaw*Math.PI/180, e = camera.pitch*Math.PI/180;
      const c = Math.cos(y), s = Math.sin(y), ce = Math.cos(e), se = Math.sin(e);
      const matrix = [c,-s*se,s*ce, s,c*se,-c*ce, 0,ce,se];
      const padding = height<300 ? 40 : 46;
      const units = Math.min(width/83,(height-padding)/(Math.max(38,70*Math.abs(se)+11*ce))) * camera.zoom;
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.depthMask(true);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      for (const [pass,mesh] of [[skin,aircraft],[flow,paths[power]]]) {
        gl.useProgram(pass.p);
        gl.bindVertexArray(mesh.vao);
        gl.uniformMatrix3fv(pass.camera,false,matrix);
        gl.uniform2f(pass.scale,2*units/width,2*units/height);
        gl.uniform1f(pass.lift,-padding/height);
        if (pass===flow) {
          const radius = clamp(width/175,3.45,6.8);
          gl.uniform2f(flow.width,2*radius/width,2*radius/height);
          gl.uniform1f(flow.phase,time);
          gl.depthMask(false);
        }
        gl.drawElementsInstanced(pass===skin?gl.TRIANGLES:gl.TRIANGLE_STRIP,mesh.count,gl.UNSIGNED_SHORT,0,2);
      }
    };
  }

  // Draw on demand while paused. Stop completely when the study leaves the screen.
  let width = 0, height = 0;
  function paint(now) {
    animation = 0;
    if (!renderer || !visible || document.hidden || !width || !height) return;
    if (!paused && previous) time = (time + Math.min(now-previous,100)*.000125) % period;
    previous = now;
    renderer(width,height);
    if (!paused) schedule();
  }
  function schedule() {
    if (visible && renderer && !document.hidden && !animation) animation = requestAnimationFrame(paint);
  }
  function refresh() {
    previous = 0;
    cancelAnimationFrame(animation);
    animation = 0;
    schedule();
  }
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    const ratio = Math.min(2,window.devicePixelRatio || 1,2100/Math.max(width,height));
    canvas.width = Math.round(width*ratio);
    canvas.height = Math.round(height*ratio);
    schedule();
  }
  function playState(value) {
    paused = value;
    const action = paused ? 'Play' : 'Pause';
    play.querySelector('span').textContent = action;
    play.querySelector('use').setAttribute('href',paused?'#i-play':'#i-pause');
    play.setAttribute('aria-label',action+' airflow');
    play.title = action+' airflow';
    refresh();
  }
  play.onclick = () => playState(!paused);
  reduced.addEventListener('change',event => playState(event.matches));
  document.addEventListener('visibilitychange',refresh);
  const diskButtons = [...root.querySelectorAll('[data-disks]')];
  function disks(setting) {
    power = setting;
    for (const button of diskButtons) button.setAttribute('aria-pressed',button.dataset.disks === power);
    document.getElementById('fans-'+power).checked = true;
    schedule();
  }
  for (const button of diskButtons) button.onclick = () => disks(button.dataset.disks);
  for (const radio of document.querySelectorAll('.fan-comparison input')) {
    radio.onchange = () => disks(radio.id.slice(5));
  }

  function reset() {
    Object.assign(camera,initial);
    schedule();
  }
  function rotate(dx,dy) {
    camera.yaw = (camera.yaw - dx) % 360;
    camera.pitch = clamp(camera.pitch+dy,-90,90);
    schedule();
  }
  function zoom(factor) {
    camera.zoom = clamp(camera.zoom*factor,.6,3.5);
    schedule();
  }
  find('[data-flow-reset]').onclick = reset;
  find('[data-flow-zoom="in"]').onclick = () => zoom(1.25);
  find('[data-flow-zoom="out"]').onclick = () => zoom(.8);
  const pointers = new Map();
  const distance = () => {
    const [a,b] = pointers.values();
    return Math.hypot(a.x-b.x,a.y-b.y);
  };
  canvas.addEventListener('pointerdown',event => {
    if (event.button !== 0 || pointers.size >= 2) return;
    canvas.focus({preventScroll:true});
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
  });
  canvas.addEventListener('pointermove',event => {
    const last = pointers.get(event.pointerId);
    if (!last) return;
    const gap = pointers.size===2 ? distance() : 0;
    const x = event.clientX, y = event.clientY;
    pointers.set(event.pointerId,{x,y});
    if (gap) zoom(distance()/gap);
    else rotate(230*(x-last.x)/width,150*(y-last.y)/height);
  });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    canvas.addEventListener(type,event => pointers.delete(event.pointerId));
  }
  canvas.addEventListener('wheel',event => {
    if (!popup.open && document.activeElement!==canvas) return;
    if (event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    zoom(Math.exp(-clamp(event.deltaY * (event.deltaMode ? 16 : 1),-180,180)*.0016));
  },{passive:false});
  canvas.addEventListener('keydown',event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    switch (event.key) {
      case 'ArrowLeft': rotate(-10,0); break;
      case 'ArrowRight': rotate(10,0); break;
      case 'ArrowUp': rotate(0,-10); break;
      case 'ArrowDown': rotate(0,10); break;
      case 'Home': reset(); break;
      case '+': case '=': zoom(1.25); break;
      case '-': zoom(.8); break;
      case ' ': if (!event.repeat) playState(!paused); break;
      default: return;
    }
    event.preventDefault();
    event.stopPropagation();
  });

  // Keep the same canvas, camera and time when switching to a larger workspace.
  const popup = document.createElement('dialog');
  popup.className = 'flow-pop';
  popup.setAttribute('aria-label','Expanded X-525 airflow');
  function toggleSize(large) {
    if (large === popup.open) return;
    if (large) {
      slot.style.height = root.offsetHeight+'px';
      popup.append(root);
      slot.after(popup);
      popup.showModal();
    } else {
      popup.close();
      slot.append(root);
      popup.remove();
      slot.style.height = '';
    }
    root.classList.toggle('is-expanded',large);
    const label = large ? 'Exit expanded view' : 'Expand viewer';
    expand.setAttribute('aria-label',label);
    expand.title = label;
    expand.querySelector('use').setAttribute('href',large?'#i-close':'#i-zoom');
    (large?canvas:expand).focus({preventScroll:true});
    resize();
  }
  expand.onclick = () => toggleSize(!popup.open);
  popup.addEventListener('cancel',event => {
    event.preventDefault();
    toggleSize(false);
  });
  reader.addEventListener('close',() => toggleSize(false));
  window.addEventListener('hashchange',() => toggleSize(false));

  function fallback() {
    renderer = null;
    toggleSize(false);
    root.classList.remove('flow-ready');
    caption.hidden = true;
    refresh();
  }
  function start(gl) {
    renderer = makeRenderer(gl,payload);
    disks(document.getElementById('fans-off').checked?'off':'on');
    playState(paused);
    root.classList.add('flow-ready');
    caption.hidden = false;
    resize();
  }
  function init() {
    loading = true;
    const gl = canvas.getContext('webgl2',{alpha:true,antialias:true});
    if (!gl) return;
    canvas.addEventListener('webglcontextlost',event => {
      event.preventDefault();
      fallback();
    });
    canvas.addEventListener('webglcontextrestored',() => {
      if (payload) start(gl);
    });
    // A local classic script works both on GitHub Pages and from a file URL.
    const script = document.createElement('script');
    script.src = 'assets/x525-tracks.js?v=1';
    script.onload = () => {
      try {
        payload = unpack(script.flowData);
        if (!gl.isContextLost()) start(gl);
      } catch (error) {
        console.warn('Showing the original Fluent plot',error);
        fallback();
      } finally {
        script.remove();
      }
    };
    script.onerror = () => { script.remove(); fallback(); };
    document.head.append(script);
  }
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(entries => {
    visible = entries[entries.length-1].isIntersecting;
    if (visible && !loading) init();
    refresh();
  }).observe(root);
})();
