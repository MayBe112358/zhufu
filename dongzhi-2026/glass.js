// 起雾的玻璃：雾、字迹、水珠分两张小画布画，再由着色器合成折射和透光
const VS = `#version 300 es
in vec2 p;out vec2 uv;void main(){uv=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0,1);}`;
const FS = `#version 300 es
precision highp float;
in vec2 uv;out vec4 o;
uniform sampler2D room,mask,drops,mist;
uniform vec2 size,crop,eye,bowl;uniform float now,light,fog,steam,bw,snow;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
vec2 at(vec2 u){return (u-.5+eye*.012)*crop*.965+.5;}
vec3 see(vec2 u,float l){vec3 c=textureLod(room,at(u),l).rgb;return c*c;}
// 屋里的虚影：两圈取样抹平
vec3 blur(vec2 u,float r,float l){vec3 s=see(u,l)*2.;vec2 k=r*vec2(size.y/size.x,1.);
 for(int i=0;i<6;i++){float a=float(i)*1.0472;vec2 d=vec2(cos(a),sin(a));s+=see(u+d*k*.5,l)+see(u+vec2(-d.y,d.x)*k,l);}
 return s/14.;}
float wisp(vec2 u){vec2 q=(u-bowl)*vec2(size.x/size.y,1.)/bw;float y=-q.y;if(y<-.25)return 0.;
 float t=now*.16;vec2 w=vec2(fbm(vec2(q.x*1.1,y*.8-t*1.5)+7.),fbm(vec2(q.x*1.1+4.,y*.8-t*1.2)))-.47;
 float x=q.x+w.x*(.5+y*.9);
 float s=fbm(vec2(x*2.3+w.y*1.6,y*1.05-t*2.6));
 s=smoothstep(.42,.86,s);
 return s*exp(-x*x*(2.2/(1.+y*1.1)))*smoothstep(-.25,.3,y)*smoothstep(3.1,.7,y);}
float flake(vec2 p,float k,float r,float v){p.y-=now*v;p.x+=sin(now*.4+p.y*2.)*.05;vec2 g=p*k,i=floor(g),f=fract(g)-.5;
 vec2 q=vec2(h(i),h(i+9.))-.5;float a=h(i+3.);return smoothstep(r*(.5+a),0.,length(f-q*.6))*step(.45,a);}
void main(){
 float A=size.x/size.y;vec2 v=vec2(uv.x*A,uv.y);
 float g=n(uv*size*.07);
 float m0=textureLod(mask,uv,0.).r,m2=textureLod(mask,uv,3.).r,m4=textureLod(mask,uv,4.6).r;
 float open=smoothstep(.3,.62,m0+(g-.5)*.22);
 open=max(open,smoothstep(fog-.02,fog+.22,1.-.5*fbm(v*3.)-.02)*step(fog,.98));
 float edge=smoothstep(.12,.55,m2)*(1.-open);          // 被手指推到边上的水
 // 细雾珠
 vec4 mi=texture(mist,v*2.6);vec2 mn=(mi.rg-.5)*mi.a;
 vec3 hz=blur(uv+mn*.045,.1,4.2);
 float lum=dot(hz,vec3(.3,.5,.2));
 vec3 fogc=mix(vec3(lum),hz,1.)*.62+vec3(.33,.205,.098)*(1.2-.5*uv.y);
 fogc*=.9+.22*fbm(v*2.4)+.10*(g-.5);
 fogc+=(mi.b-.5)*mi.a*.055;
 fogc*=1.-edge*.12;fogc+=edge*max(0.,n(uv*size*.16)-.62)*.5;
 // 擦亮的地方
 float film=smoothstep(.5,.9,fbm(vec2(v.x*3.+v.y*2.,v.y*26.-v.x*9.)))*.10*fog;
 vec3 room0=see(uv+(m2-m4)*.01*fog,0.);
 float st=wisp(uv)*steam;
 room0=room0*(1.-st*.4)+vec3(1.,.85,.68)*st*.42;
 vec3 clr=mix(room0,fogc,film);
 // 细笔画里先看到的是暗处，字才清楚；擦开一大片才亮起来
 clr*=mix(1.,mix(.17,1.,smoothstep(.5,.92,textureLod(mask,uv,5.4).r)),fog);
 clr*=1.-smoothstep(.0,.5,open)*(1.-smoothstep(.5,1.,m2))*.16*fog;
 vec3 c=mix(fogc,clr,open);
 // 水珠：像小凸透镜，里头的屋子是倒的
 vec4 d=texture(drops,uv);
 if(d.a>.01){vec2 q=(d.rg/max(d.a,.01)-.5)*2.;float k=smoothstep(.25,.6,d.a);
  vec3 w=blur(uv-q*vec2(.11/A,.11),.012,2.2)*1.12;
  w*=1.-.45*smoothstep(.55,1.,length(q));w+=vec3(1.,.9,.75)*smoothstep(.34,.0,length(q-vec2(-.35,-.5)))*.55;
  c=mix(c,w,k);}
 // 灯没开时只有雪光
 float night=1.-light;
 c=c*mix(vec3(.02,.028,.05),vec3(1),light);
 c+=mix(vec3(.018,.036,.078),vec3(.003,.006,.012),light)*(1.-open*.6)*(.7+.6*fbm(v*1.7))*(1.2-uv.y*.5);
 // 窗角的霜
 vec2 e=min(uv,1.-uv)*vec2(A,1.);float ed=min(e.x,e.y);float q0=.3*min(A,1.);float cr=length(max(vec2(q0)-e,0.))/q0*.42;
 float fr=.75*smoothstep(.1,-.05,ed-.13*(fbm(v*5.+2.)-.5)*min(1.,ed*14.+.3))+smoothstep(.2,.6,cr+.22*(fbm(v*5.)-.5));
 float spk=fbm(v*46.)*1.1;
 c=mix(c,c*.6+vec3(.42,.54,.7)*(.07+.42*light)*(.45+.6*spk),clamp(fr,0.,1.)*.5*mix(.55,1.,fog));
 float sn=flake(v,6.,.05,.05)*.8+flake(v+3.,3.6,.055,.085)+flake(v+8.,11.,.06,.03)*.55;
 c+=sn*snow*mix(vec3(.10,.14,.22),vec3(.15,.145,.15),light);
 c*=1.-dot(uv-.5,uv-.5)*.55;
 c+=(h(uv*size+fract(now)*61.)-.5)*.006;
 o=vec4(sqrt(max(c,0.)),1);}`;

/** 水珠贴图：RG 法线，A 形状 */
function bead(n) {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d');
  const im = g.createImageData(n, n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const a = ((x + 0.5) / n) * 2 - 1;
      const b = ((y + 0.5) / n) * 2 - 1;
      const r = Math.hypot(a, b);
      const i = (y * n + x) * 4;
      im.data[i] = 127 + a * 127;
      im.data[i + 1] = 127 + b * 127;
      im.data[i + 2] = 127 - (a * 0.5 + b * 0.86) * 127;
      im.data[i + 3] = 255 * Math.min(1, Math.max(0, (1 - r) * n * 0.16));
    }
  }
  g.putImageData(im, 0, 0);
  return c;
}

export function createGlass(canvas) {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    powerPreference: 'high-performance',
  });
  if (!gl) return null;
  const prog = gl.createProgram();
  for (const [t, s] of [
    [gl.VERTEX_SHADER, VS],
    [gl.FRAGMENT_SHADER, FS],
  ]) {
    const sh = gl.createShader(t);
    gl.shaderSource(sh, s);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS) && !gl.isContextLost())
      throw new Error(gl.getShaderInfoLog(sh));
    gl.attachShader(prog, sh);
  }
  gl.linkProgram(prog);
  gl.useProgram(prog);
  const loc = {};
  const u = (k) => (loc[k] ??= gl.getUniformLocation(prog, k));
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(a);
  gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);

  const texs = {};
  const put = (name, src, repeat, raw) => {
    const unit = ['room', 'mask', 'drops', 'mist'].indexOf(name);
    gl.activeTexture(gl.TEXTURE0 + unit);
    if (!texs[name]) {
      texs[name] = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texs[name]);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      const w = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
      gl.uniform1i(u(name), unit);
    }
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!raw);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.generateMipmap(gl.TEXTURE_2D);
  };

  const B = bead(64);
  const tile = document.createElement('canvas');
  tile.width = tile.height = 512;
  const tg = tile.getContext('2d');
  for (let i = 0; i < 5200; i++) {
    const r = 1.4 + Math.random() ** 3 * 4.6;
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    for (const ox of [0, x > 256 ? -512 : 512])
      for (const oy of [0, y > 256 ? -512 : 512])
        tg.drawImage(B, x + ox - r, y + oy - r, r * 2, r * 2);
  }
  put('mist', tile, true);

  const mask = document.createElement('canvas');
  const wet = document.createElement('canvas');
  const mg = mask.getContext('2d');
  const wg = wet.getContext('2d');
  let k = 1; // css 像素 → 小画布像素
  let dirty = true;
  let room = null;
  return {
    mask: mg,
    touch: () => (dirty = true),
    setRoom(img) {
      room = img;
      put('room', img);
    },
    resize(w, h, dpr) {
      const old = mask.width > 1 && document.createElement('canvas');
      if (old) {
        old.width = mask.width;
        old.height = mask.height;
        old.getContext('2d').drawImage(mask, 0, 0);
      }
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      k = Math.min(1.6, 1150 / Math.max(w, h));
      for (const c of [mask, wet]) {
        c.width = Math.round(w * k);
        c.height = Math.round(h * k);
      }
      mg.setTransform(k, 0, 0, k, 0, 0);
      wg.setTransform(k, 0, 0, k, 0, 0);
      this.wipe(true);
      if (old) mg.drawImage(old, 0, 0, w, h);
      gl.viewport(0, 0, canvas.width, canvas.height);
    },
    /** 重新起雾 */
    wipe() {
      mg.fillStyle = '#000';
      mg.fillRect(0, 0, 1e4, 1e4);
      mg.strokeStyle = mg.fillStyle = '#fff';
      mg.lineCap = mg.lineJoin = 'round';
      dirty = true;
    },
    line(x0, y0, x1, y1, w) {
      mg.lineWidth = w;
      mg.beginPath();
      mg.moveTo(x0, y0);
      mg.lineTo(x1, y1 + 0.01);
      mg.stroke();
      dirty = true;
    },
    draw(f, beads) {
      wg.clearRect(0, 0, 1e4, 1e4);
      for (const d of beads) {
        const s = 1 + Math.min(0.7, d.v * 0.008);
        wg.drawImage(B, d.x - d.r, d.y - d.r * s, d.r * 2, d.r * 2 * s);
      }
      put('drops', wet, false, true);
      if (dirty) put('mask', mask);
      dirty = false;
      const A = canvas.width / canvas.height;
      const R = room.width / room.height;
      const crop = A > R ? [1, R / A] : [A / R, 1];
      // 碗在原图里的位置换算到屏幕
      const bowl = [
        (f.at[0] - 0.5) / crop[0] / 0.965 + 0.5,
        (f.at[1] - 0.5) / crop[1] / 0.965 + 0.5,
      ];
      gl.uniform2f(u('size'), canvas.width, canvas.height);
      gl.uniform2fv(u('crop'), crop);
      gl.uniform2fv(u('bowl'), bowl);
      gl.uniform2fv(u('eye'), f.eye);
      gl.uniform1f(u('bw'), (f.at[2] * (room.width / room.height)) / crop[1]);
      for (const n of ['now', 'light', 'fog', 'steam', 'snow']) gl.uniform1f(u(n), f[n]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
