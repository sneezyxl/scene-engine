/* Real 3D people, drawn flat: no lighting, no outlines, only tints of the background.
   The film's Guide animators described using simple 3D; this is that idea, built for a browser with no libraries.
   One body per gender. Clothes, hair caps and small extras are numbers read by the shader, listed in kit_wardrobe.js. */
window.People3D = (function () {
  const VS = `#version 300 es
in vec3 aP;in vec3 aN;in vec2 aUv;in uvec4 aJ;in vec4 aW;in uint aPart;in vec4 aReg;uniform mat4 uB[65];uniform mat4 uVP;uniform float uYaw;uniform vec3 uAt;uniform float uS;uniform vec3 uBmin,uBspan;uniform float uWide,uInf,uFlare,uFit,uWaistY;uniform vec3 uSkC[4];uniform vec2 uSkR[4];uniform vec3 uSkZ[4];uniform vec3 uSkX;uniform float uRoll;uniform vec2 uPivot;uniform vec2 uOpen;out vec2 vQ;flat out uint vPart;out vec3 vN;out vec3 vBN;out vec3 vRest;out float vT;out vec4 vReg;
void main(){vec3 src=uBmin+(aP*.5+.5)*uBspan;vRest=src;float T=aUv.x*1.6;vT=T;vec3 base=normalize(aN);vBN=base;vReg=aReg;vPart=aPart;vec4 p;vec3 n;
if(aPart==5u){float t=src.y;int i=t<.21?0:t<.61?1:2;float a=i==0?0.:i==1?.21:.61,b=i==0?.21:i==1?.61:1.,w=(t-a)/(b-a);vec3 c=mix(uSkC[i],uSkC[i+1],w);vec2 r=mix(uSkR[i],uSkR[i+1],w)+uFlare*t+uInf;vec3 zz=normalize(mix(uSkZ[i],uSkZ[i+1],w));p=vec4(c+uSkX*src.x*r.x+zz*src.z*r.y,1.);n=uSkX*src.x+zz*src.z;}
else{float limb=max(aReg.x,aReg.y),dw=(src.y-uWaistY)/.15;float open=(uOpen.x>0.&&uOpen.x<.9?aReg.x*.024*smoothstep(uOpen.x-.14,uOpen.x,T):0.)+(uOpen.y>0.&&uOpen.y<.9?aReg.y*.03*smoothstep(uOpen.y-.18,uOpen.y,T):0.);src+=base*(uInf+limb*uFlare*T+(1.-limb)*uFit*exp(-dw*dw)+open);mat4 S=aW.x*uB[aJ.x]+aW.y*uB[aJ.y]+aW.z*uB[aJ.z]+aW.w*uB[aJ.w];p=S*vec4(src,1.);n=mat3(S)*aN;}
p.xz*=uWide;float c=cos(uYaw),s=sin(uYaw);vec3 q=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c)*uS;vN=vec3(n.x*c+n.z*s,n.y,-n.x*s+n.z*c);if(uRoll!=0.){float rc=cos(uRoll),rs=sin(uRoll);vec2 rr=q.xy-uPivot;q.xy=uPivot+vec2(rr.x*rc-rr.y*rs,rr.x*rs+rr.y*rc);vN.xy=vec2(vN.x*rc-vN.y*rs,vN.x*rs+vN.y*rc);}vec3 wq=q+uAt;vQ=wq.xy;gl_Position=uVP*vec4(wq,1.);}`;
  const FS = `#version 300 es
precision highp float;in vec2 vQ;uniform float uNight;uniform float uInk,uDot;uniform vec3 uInkC;uniform int uShadeKind;uniform vec3 uGlow;flat in uint vPart;in vec3 vN;in vec3 vBN;in vec3 vRest;in float vT;in vec4 vReg;uniform vec3 uC1,uC2,uC3,uHC,uHR;uniform float uShade;uniform int uMode,uDecal;uniform vec4 uG1,uG2,uG3,uH1,uH2,uLand;uniform vec2 uFZ;uniform vec2 uNeck;uniform float uHide;uniform vec4 uBend;uniform float uLeftX;uniform vec2 uEnds;out vec4 o;
float capLimit(vec3 h){return mix(uH1.x,uH1.y,smoothstep(uH1.z-.2,uH1.z+.1,h.z))+uH1.w*h.x+uH2.y*sin(h.x*9.+h.z*4.)-uH2.w*smoothstep(.1,-.6,h.z);}
void main(){vec3 c=uC1;float shadeAt=.02;bool shadeInside=false;
if(uMode==1){if(uHide>0.&&vReg.y>.5&&vT<uHide)discard;
  // Clothes throw a little shadow onto the skin just past where they end, and the chin shades the neck.
  float yy=vRest.y;if(vReg.x>.5&&uEnds.x>0.&&vT>uEnds.x&&vT<uEnds.x+.04)c*=.88;if(vReg.y>.5&&uEnds.y>0.&&uEnds.y<.95&&vT>uEnds.y&&vT<uEnds.y+.045)c*=.88;if(vReg.x<.5&&vReg.y<.5&&yy>uLand.w+.005&&yy<uLand.w+.07&&abs(vRest.x)<.06&&vBN.z>.2)c*=.88;}
else if(uMode==4){if(vPart==7u)c=uC2;}
else if(uMode==6){vec3 h=(vRest-uHC)/uHR;if(h.y>=capLimit(h)&&(uH2.x<=0.||abs(h.x)<=uH2.x))c=uC2;}
else if(uMode==3){vec3 h=(vRest-uHC)/uHR;if(h.y<capLimit(h))discard;if(uH2.x>0.&&abs(h.x)>uH2.x)discard;}
else if(uMode==5){vec3 h=(vRest-uHC)/uHR;if(h.z<.1)discard;vec2 q=vec2(abs(h.x)-.42,(h.y-.04)*1.2);float r=length(q);bool lens=r<.3,arm=abs(h.y-.1)<.035&&(abs(h.x)>.6||abs(h.x)<.16);if(uH2.z>.5){if(!lens&&!arm)discard;}else if(!(lens&&r>.24)&&!arm)discard;}
else if(uMode==2){float sleeve=uG1.x,pant=uG1.y,hem=uG1.z,neck=uG1.w,vd=uG2.x,skirt=uG2.y,shoe=uG2.z,legFrom=uG3.x,armX=uG3.y,armY=uG3.z,vw=uG3.w;int pat=int(uG2.w);float y=vRest.y,xs=vRest.x,x=abs(xs),z=vRest.z,hip=uLand.x,waist=uLand.y,chest=uLand.z,neckJ=uLand.w;bool front=z>-.005;float nr=length(vec2(x,z-uNeck.x)),nk=neck>chest+.1?neck+.5*smoothstep(uNeck.y-.012,uNeck.y+.012,nr):neck;float A=vReg.x,L=vReg.y,F=vReg.z,H=vReg.w;bool torso=A<.5&&L<.5&&F<.5&&H<.5;shadeAt=-.08;float T=vT;
if(vPart==5u){if(T>skirt)discard;float ang=atan(vRest.z,vRest.x);if(gl_FrontFacing)shadeInside=true;
if(pat==30&&T>skirt-.05)c=uC2;if(pat==31&&((fract(T*9.)<.3)!=(fract(ang*3.2)<.3)))c=uC2;if(pat==32&&fract(ang*4.8)<.42)c=uC2;if(pat==33&&T>skirt-.03)c=uC2;}
else if(uDecal>0){bool keep=false;
if(uDecal==11){if(front&&!(A>.5||F>.5||H>.5)&&x<.13&&y<chest+.12&&y>hip-.17&&(L<.5||y>hip-.17))keep=true;}
else if(torso||(uDecal==7&&L<.5)){
if(uDecal==1){float w=.012+(neck-y)*.0;w=.012+(neckJ-y)*.04;if(front&&x<w&&y<neckJ-.015&&y>waist-.08+x*1.6)keep=true;}
else if(uDecal==2){float d=neckJ-.04-y;if(front&&abs(d)<.012+x*.25&&x<.05)keep=true;}
else if(uDecal==3){if(y>neckJ-.06&&y<neckJ+.05)keep=true;if(front&&xs>.0&&xs<.05&&y<neckJ-.05&&y>chest-.04)keep=true;}
else if(uDecal==13){float d=neckJ+.025-y;if(y>neckJ-.04&&y<neckJ+.04&&(d<.07-x*.0))keep=true;if(front&&x<max(0.,.08-(neckJ-y)*.9)&&y<neckJ)keep=true;}
else if(uDecal==4){if(abs(y-(hip+.11))<.018){keep=true;if(front&&x<.02)c=uC2;}}
else if(uDecal==12){if(abs(y-(hip+.09))<.024){keep=true;}if(y<hip+.09&&y>hip-.03&&x>.1&&fract(z*16.)<.7){keep=true;c=uC2;}}
else if(uDecal==5){if(front&&length(vec2(xs-.08,y-chest-.1))<.024)keep=true;}
else if(uDecal==6){if(abs(x-.075)<.012&&y>hip+.11)keep=true;}
else if(uDecal==7){if(abs(xs*.72+(y-chest)*.62+.01)<.018)keep=true;if(xs<-.06&&y>hip-.02&&y<hip+.13){keep=true;if(y>hip+.1)c=uC1*.86;}}
else if(uDecal==8){float d=length(vec2(x*1.1,neckJ+.02-y));if(front&&abs(d-.12)<.006)keep=true;}
else if(uDecal==9){if(front&&abs(x-(neckJ+.0-y)*.16)<.006&&y>chest+.03)keep=true;if(front&&x<.026&&y<chest+.04&&y>chest-.03)keep=true;}
else if(uDecal==10){if(abs(x-(neckJ+.02-y)*.2)<.007&&y>chest+.0&&y<neckJ+.02)keep=true;if(front&&length(vec2(xs-.03,y-chest+.01))<.018)keep=true;}
}
if(!keep)discard;}
else if(H>.5){if(uG3.x<-.5)c=uC1;else discard;}
else if(F>.5){if(shoe<=0.)discard;float ft=(z-uFZ.x)/(uFZ.y-uFZ.x);if(shoe>1.5&&shoe<2.5){if(y>.03&&abs(ft-.68)>.055&&abs(ft-.38)>.05)discard;}if(shoe>2.5&&shoe<3.5){if(y>.026&&!(abs(ft-.7)<.04&&y<.06))discard;}if(shoe>3.5&&shoe<4.5){if(y>.075&&ft<.7)discard;}if(shoe>4.5&&shoe<5.5){if(y>.05&&ft<.75)discard;if(y>.04&&ft<.75&&ft>.3)discard;}}
else if(A>.5){if(T>sleeve)discard;}
else if(L>.5){bool byLeg=T>=legFrom&&T<=pant,byTorso=y>=hem&&y<=nk&&hem<neck;if(!byLeg&&!byTorso)discard;}
else{if(y<hem||y>nk||hem>=neck)discard;if(front&&vd>0.&&(neck-y)<vd*(1.-min(1.,x/vw)))discard;if(front&&vd<0.&&length(vec2(x/vw,(neck-y)/(-vd)))<1.)discard;if(armX>0.&&x-armX>(armY-y)*.9)discard;}
if(front&&x<.075&&y>hip-.2&&y<hip+.06)shadeAt=-9.;bool sleeveP=A>.5&&H<.5,legP=L>.5&&F<.5,hemZone=(torso||legP)&&y>=hem;float side=vBN.x*(xs>0.?1.:-1.);float edgeX=vw*(1.-min(1.,(neck-y)/max(vd,.001))),dn=neck-y;bool collar=vd>.05&&torso&&front&&dn<.09&&dn>-.03&&x>edgeX-.006&&x<edgeX+.052*(1.-dn/.09)+.006;bool collarBack=vd>.05&&torso&&!front&&y>nk-.03;
if(pat==1){if(torso&&fract(y*11.)<.42)c=uC2;if(sleeveP&&fract(T*6.5)<.42)c=uC2;}
else if(pat==2){if(torso&&front&&x<.01)c=uC2;if(collar||collarBack)c=uC2;}
else if(pat==3){if(torso&&front&&y>waist+.02&&x<max(0.,(neck-y)-.02)*.3){c=uC2;if(x<.014&&y<neck-.03)c=uC3;}}
else if(pat==4){if(hemZone&&y<hem+.035)c*=.8;if(sleeveP&&T>sleeve-.05)c=uC2;}
else if(pat==5){if(sleeveP&&T>sleeve-.06)c=uC2;if(collar||collarBack||(vd<=.05&&torso&&y>nk-.024))c=uC2;}
else if(pat==6){if(torso&&((fract(y*9.)<.3)!=(fract(x*9.)<.3)))c=uC2;if(sleeveP&&fract(T*7.)<.3)c=uC2;}
else if(pat==7){if(torso&&abs(y-chest-.05)<.024)c=uC2;if(hemZone&&y<hem+.045)c=uC2;if(sleeveP&&abs(T-.66)<.04)c=uC2;if(legP&&abs(T-.78)<.03)c=uC2;}
else if(pat==8){if(legP&&side>.72)c=uC2;}
else if(pat==9){if(legP&&T>.26&&T<.42&&side>.3)c*=.82;}
else if(pat==10){if(torso&&front&&x<.009)c=uC2;if(torso&&y>neckJ-.075&&x>.105&&x<.175)c=uC2;if(torso&&front&&x>.05&&x<.115&&y>chest+.03&&y<chest+.09)c*=.88;if(collar||collarBack)c=uC2;if(sleeveP&&T>sleeve-.025)c=uC2;}
else if(pat==11){if(legP&&T>pant-.04)c=uC2;if(torso&&y>neck-.03)c=uC2;if(torso&&front&&x<.007)c=uC2;}
else if(pat==12){if(torso&&front&&abs(x-.055)<.012&&fract(y*11.)<.5)c=uC2;if(torso&&y>nk-.03)c=uC2;}
else if(pat==13){if(sleeveP&&T>sleeve-.05)c=uC2;if(hemZone&&y<hem+.04)c*=.84;if(torso&&front&&y>hip+.05&&y<hip+.17&&x<.11-(y-hip-.05)*.3)c*=.84;if(torso&&front&&abs(x-.025)<.005&&y>neck-.1)c=uC2;}
else if(pat==14){if(sleeveP)c=uC2;if(torso&&y>nk-.022)c=uC2;}
else if(pat==15){if(torso&&fract(y*9.)<.1)c=uC2;if(sleeveP&&fract(T*7.)<.12)c=uC2;}
else if(pat==16){if(torso&&(abs(y-chest+.03)<.022||abs(x-.09)<.012))c=uC2;}
else if(pat==17){if(F>.5&&y<.03)c=uC2;}
else if(pat==18){if(F>.5&&y<.024)c=uC2;if(legP&&T<legFrom+.04)c=uC2;}
else if(pat==19){if(torso&&y>neck-.035)c=uC2;if(legP&&T>pant-.05)c=uC2;}
else if(pat==22){if(torso&&front&&x<.009&&fract(y*12.)<.5)c=uC2;if(collar)c=uC2;}
else if(pat==24){if(torso&&front&&x<.009)c=uC2;if(torso&&front&&x>.05&&x<.115&&y>chest+.03&&y<chest+.09)c*=.86;if(hemZone&&y<hem+.03)c=uC2;if(collar)c=uC2;if(sleeveP&&T>sleeve-.05)c=uC2;}
else if(pat==25){if(torso&&front&&x<.038)c=uC2;}
else if(pat==26){if(torso&&x>.14)c=uC2;if(torso&&front&&x<.06&&abs(y-chest-.04)<.05)c=uC2;if(sleeveP&&T>sleeve-.05)c=uC2;}
else if(pat==27){if(torso&&y>chest+.08&&y<chest+.1+x*.3)c=uC2;if(torso&&front&&x<.009)c=uC2;if(sleeveP&&T>sleeve-.05)c=uC2;}
}
if(uMode==2&&vPart!=5u&&uDecal==0){
  float A=vReg.x,L=vReg.y,F=vReg.z,T=vT,y=vRest.y,xs=vRest.x;bool torso=A<.5&&L<.5&&F<.5,left=xs*uLeftX>0.;
  float elb=left?uBend.x:uBend.y,kne=left?uBend.z:uBend.w;
  // A doubled edge where cloth ends.
  if(A>.5&&uG1.x>0.&&T>uG1.x-.016)c*=.9;
  if(L>.5&&F<.5&&uG1.y>0.&&uG1.y<.99&&T>uG1.y-.016)c*=.9;
  if(torso&&uG1.z>uLand.x-.2&&y<uG1.z+.01&&uG1.w>uLand.z)c*=.91;
  // Fabric gathers inside a bent elbow and behind a bent knee, and breaks over the front of a bent knee.
  if(A>.5&&uG1.x>.55&&elb>.18&&abs(T-.5)<.035+.05*elb&&vBN.z>.1)c*=.8;
  if(L>.5&&F<.5&&uG1.y>.55&&kne>.18&&abs(T-.5)<.03+.05*kne&&vBN.z<-.1)c*=.8;
  if(L>.5&&F<.5&&uG1.y>.6&&kne>.3&&vBN.z>.2&&(abs(T-.44)<.009||abs(T-.58)<.008))c*=.82;
  // Trousers bunch a little where they meet the shoe.
  if(L>.5&&F<.5&&uG1.y>.9&&T>.935&&T<.965&&vBN.z>.1&&uG1.w<uLand.z)c*=.88;
}
float l=dot(normalize(vN),normalize(vec3(-.5,.6,.6)));if(uShade>.5){if(uShadeKind==2){if(shadeAt>-1.)c*=mix(.8,1.,smoothstep(-.6,.45,l));}else if(l<shadeAt){if(uShadeKind==1){vec2 q=mod(gl_FragCoord.xy,uDot)-uDot*.5;c*=length(q)<uDot*.36?.6:.95;}else if(uShadeKind==4){float q=mod(dot(gl_FragCoord.xy,vec2(.77,.64)),uDot*.9);c*=q<uDot*.3?.6:.95;}else c*=uShadeKind==3?.68:.76;}}if(shadeInside)c*=.7;if(uInk>0.&&abs(normalize(vN).z)<uInk)c=uInkC;if(uNight>0.){vec3 dark=c*(1.-uNight);if(uGlow.z>0.){vec2 dp=uGlow.xy-vQ;float d=length(dp),f=dot(normalize(vN),normalize(vec3(dp,uGlow.z*.5)));vec3 lit=mix(c,vec3(.86,.93,1.),.22);if(d<uGlow.z&&f>.1)dark=mix(dark,lit,.62);if(d<uGlow.z*.62&&f>.32)dark=lit;}c=dark;}o=vec4(c,1.);}`;
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const CREAM = [.953, .906, .8], INK = [.024, .05, .07];
  function tonesFor(groundHex) {
    const g = hex(groundHex), dark = g[0] + g[1] + g[2] < .67;
    if (dark) return { d: mix(g, CREAM, .3), m: mix(g, CREAM, .5), p: mix(g, CREAM, .68), skin: CREAM, hair: mix(g, CREAM, .12) };
    return { d: mix(g, INK, .78), m: mix(g, INK, .42), p: mix(g, CREAM, .56), skin: mix(g, CREAM, .92), hair: mix(g, INK, .86) };
  }
  const mat = (T, R) => { const [x, y, z, w] = R; return [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 0, 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 0, 2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y), 0, T[0], T[1], T[2], 1]; };
  const mul = (a, c) => { const o = new Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * c[i * 4 + k]; o[i * 4 + j] = s; } return o; };
  const nlerp = (a, b, t) => { const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = d < 0 ? -1 : 1, r = a.map((v, i) => v + (s * b[i] - v) * t), l = Math.hypot(...r); return r.map(v => v / l); };
  const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const rotDir = (G, v) => [G[0] * v[0] + G[4] * v[1] + G[8] * v[2], G[1] * v[0] + G[5] * v[1] + G[9] * v[2], G[2] * v[0] + G[6] * v[1] + G[10] * v[2]];
  const apply = (M, off, p) => [0, 1, 2].map(i => M[off + i] * p[0] + M[off + 4 + i] * p[1] + M[off + 8 + i] * p[2] + M[off + 12 + i]);
  // Rotate a bone so its direction moves from a to b, leaving its position where it is.
  function turnBone(G, a, b) {
    const axisRaw = cross(a, b), s = Math.hypot(...axisRaw), c = dot(a, b); if (s < 1e-5) return G;
    const k = axisRaw.map(v => v / s), t = 1 - c;
    const R = [t * k[0] * k[0] + c, t * k[0] * k[1] + s * k[2], t * k[0] * k[2] - s * k[1], 0, t * k[0] * k[1] - s * k[2], t * k[1] * k[1] + c, t * k[1] * k[2] + s * k[0], 0, t * k[0] * k[2] + s * k[1], t * k[1] * k[2] - s * k[0], t * k[2] * k[2] + c, 0, 0, 0, 0, 1];
    const o = mul(R, [G[0], G[1], G[2], 0, G[4], G[5], G[6], 0, G[8], G[9], G[10], 0, 0, 0, 0, 1]); o[12] = G[12]; o[13] = G[13]; o[14] = G[14]; return o;
  }
  const RAD = Math.PI / 180;
  function armTargets(a, side, bow) {
    const th = a[0] * RAD, ph = a[1] * RAD, el = a[2] * RAD, Rt = [-1, 0, 0], F = [0, 0, 1];
    // Arm angles are measured from the body as it bows, so a bowing body tips them forward with it.
    if (bow) { const c = Math.cos(bow * RAD), s = Math.sin(bow * RAD), tip = x => [x[0], x[1] * c - x[2] * s, x[1] * s + x[2] * c], r = armTargets(a, side); return { upper: tip(r.upper), fore: tip(r.fore) }; }
    const d = norm([Rt[0] * side * Math.sin(ph), -Math.cos(th) * Math.cos(ph), Math.sin(th) * Math.cos(ph)]);
    let perp = [F[0] - d[0] * dot(F, d), F[1] - d[1] * dot(F, d), F[2] - d[2] * dot(F, d)]; if (Math.hypot(...perp) < .05) perp = [0, 1, 0]; perp = norm(perp);
    return { upper: d, fore: norm([d[0] * Math.cos(el) + perp[0] * Math.sin(el), d[1] * Math.cos(el) + perp[1] * Math.sin(el), d[2] * Math.cos(el) + perp[2] * Math.sin(el)]) };
  }
  const FINGER_AXIS = [1, 0, 0];
  let D = null, meshBuf = null, loading = null, from = '', version = 0;
  const have = {}, fetching = {};
  // Skirts need the true width of each body at waist and hip, so measure it once from the mesh.
  function measure(g) {
    const c = D.parts[g + '_body'], land = D.skeletons[g].land, pos = new Int16Array(meshBuf, c.pos.off, c.pos.n), reg = new Uint8Array(meshBuf, c.reg.off, c.reg.n);
    const at = (i, k) => c.bmin[k] + (pos[i * 3 + k] / 32767 * .5 + .5) * (c.bmax[k] - c.bmin[k]);
    const ring = y0 => { let rx = 0, z0 = 1e9, z1 = -1e9; for (let i = 0; i < c.verts; i++) { if (Math.abs(at(i, 1) - y0) > .03 || reg[i * 4] > 127 || reg[i * 4 + 3] > 127) continue; rx = Math.max(rx, Math.abs(at(i, 0))); z0 = Math.min(z0, at(i, 2)); z1 = Math.max(z1, at(i, 2)); } return { rx, rz: (z1 - z0) / 2, zc: (z1 + z0) / 2 }; };
    let f0 = 1e9, f1 = -1e9; for (let i = 0; i < c.verts; i++) if (reg[i * 4 + 2] > 127) { f0 = Math.min(f0, at(i, 2)); f1 = Math.max(f1, at(i, 2)); }
    // The neck is measured well above the shoulders, so the opening of a shirt can follow it rather than cutting across them.
    let nx = 0, nz0 = 1e9, nz1 = -1e9; for (let i = 0; i < c.verts; i++) { if (Math.abs(at(i, 1) - land.neck - .065) > .015 || reg[i * 4] > 127) continue; nx = Math.max(nx, Math.abs(at(i, 0))); nz0 = Math.min(nz0, at(i, 2)); nz1 = Math.max(nz1, at(i, 2)); }
    return { waist: ring(land.waist), hip: ring(land.hip), foot: [f0, f1], neck: [(nz0 + nz1) / 2, nx + .022] };
  }
  // Load the people, and the bodies listed (both unless told otherwise). A film passes only the bodies its cast uses
  // (SceneKit.bodies()), so a cast that's all one body never downloads the other.
  function load(base, bodies) {
    if (!loading) loading = (async () => {
      if (!window.PEOPLE3D) throw new Error('People data did not load');
      D = window.PEOPLE3D; from = base || '';
      // The mesh comes packed, one file per body, with no hair, hats or skirt: kit_pack.js builds those from their shapes.
      if (!window.PeoplePack) throw new Error('kit_pack.js did not load');
      meshBuf = window.PeoplePack.layout(D);
      const index = {}; D.main.forEach((n, i) => { index[n] = i; }); D.mainIdx = index;
      D.size = {};
    })();
    return loading.then(() => need(bodies === undefined ? ['m', 'f'] : bodies));
  }
  // Download and unpack more bodies. Each is fetched once; drawing waits for nothing, and skips a person whose body
  // hasn't arrived (asking for it). settle() waits for any body still on its way, and says whether there was one, so
  // a page draws its frame again only then (drawing again moves people on, since they follow from the frame before).
  function need(bodies) {
    return loading.then(() => Promise.all([...new Set((bodies || []).map(g => (g === 'f' ? 'f' : 'm')))].map(g => fetching[g] || (fetching[g] = (async () => {
      const res = await fetch(from + 'people_mesh_' + g + '.bin?v=12'); if (!res.ok) throw new Error(`people_mesh_${g}.bin: ${res.status}`);
      window.PeoplePack.fill(D, meshBuf, await res.arrayBuffer(), g);
      D.size[g] = measure(g); have[g] = true; version++;
    })()))));
  }
  const settle = async () => { const late = Object.keys(fetching).some(g => !have[g]); await Promise.all(Object.values(fetching)); return late; };
  const clipAt = (name, t) => { const c = D.clips[name]; if (!c) return null; const pos = c.loop ? ((t * c.fps) % c.n + c.n) % c.n : Math.max(0, Math.min(c.n - 1.001, t * c.fps)), i = Math.floor(pos); return { a: c.f[i], b: c.f[(i + 1) % c.n], u: pos - i, c }; };
  function bones(ch, pose, out) {
    if (!ch.at) { ch.at = {}; ch.fingerOf = {}; ch.names.forEach((n, i) => { ch.at[n] = i; const m = /^(thumb|index|middle|ring|pinky)_0([123])_([lr])$/.exec(n); if (m) ch.fingerOf[i] = { thumb: m[1] === 'thumb', seg: +m[2] - 1, side: m[3].toUpperCase(), axis: FINGER_AXIS }; }); }
    let layers = (pose.layers || []).map(l => [clipAt(l.name, l.t), l.w]).filter(l => l[0]);
    if (!layers.length) layers = [[clipAt('Idle_Loop', 0), 1]];
    const total = layers.reduce((a, l) => a + l[1], 0), G = new Array(ch.names.length), scale = ch.restT[ch.at.pelvis][1] / D.pelvisRest[1];
    // How much each arm follows its aim: armW on the side(s) armSide names, unless armWL or armWR give one arm its own.
    const wL = pose.armWL !== undefined ? pose.armWL : pose.armW && (pose.armSide === 'L' || pose.armSide === 'B') ? pose.armW : 0, wR = pose.armWR !== undefined ? pose.armWR : pose.armW && (pose.armSide === 'R' || pose.armSide === 'B') ? pose.armW : 0;
    const left = wL ? armTargets(pose.aL, -1, pose.pitch) : null, right = wR ? armTargets(pose.aR, 1, pose.pitch) : null;
    for (let j = 0; j < ch.names.length; j++) {
      const nm = ch.names[j]; let R = null, acc = 0, T = ch.restT[j];
      const fg = ch.fingerOf[j];
      for (const [s, w] of layers) { let q; const mi = D.mainIdx[nm]; if (mi !== undefined) { const k = mi * 4; q = nlerp(s.a.slice(k, k + 4), s.b.slice(k, k + 4), s.u); } else q = s.c.fingers[nm] || ch.restR[j]; R = R ? nlerp(R, q, w / (acc + w)) : q; acc += w; }
      if (fg && pose.grip && (pose.grip === 'B' || pose.grip === fg.side)) { const a = (fg.thumb ? [18, 26, 22] : [58, 72, 48])[fg.seg] * RAD * (pose.gripAmt === undefined ? 1 : pose.gripAmt), sn = Math.sin(a / 2), cs = Math.cos(a / 2), ax = fg.axis, q1 = [ax[0] * sn, ax[1] * sn, ax[2] * sn, cs], q0 = R; R = [q0[3] * q1[0] + q0[0] * q1[3] + q0[1] * q1[2] - q0[2] * q1[1], q0[3] * q1[1] - q0[0] * q1[2] + q0[1] * q1[3] + q0[2] * q1[0], q0[3] * q1[2] + q0[0] * q1[1] - q0[1] * q1[0] + q0[2] * q1[3], q0[3] * q1[3] - q0[0] * q1[0] - q0[1] * q1[1] - q0[2] * q1[2]]; }
      if (nm === 'pelvis') { T = [0, 0, 0]; for (const [s, w] of layers) { const k = D.main.length * 4, ta = s.a.slice(k, k + 3), tb = s.b.slice(k, k + 3); for (let i = 0; i < 3; i++) T[i] += (ta[i] + (tb[i] - ta[i]) * s.u) * scale * w / total; } }
      const p = ch.parents[j]; let g = mul(p < 0 ? ch.base : G[p], mat(T, R));
      // Pointing and holding: aim this arm over whatever the body is doing.
      if (left || right) {
        const fix = (t, childName, w) => { const ci = ch.at[childName], cur = norm(rotDir(g, ch.restT[ci])), want = norm(cur.map((v, i) => v + (t[i] - v) * w)); g = turnBone(g, cur, want); };
        if (left && nm === 'upperarm_l') fix(left.upper, 'lowerarm_l', wL); if (left && nm === 'lowerarm_l') fix(left.fore, 'hand_l', wL);
        if (right && nm === 'upperarm_r') fix(right.upper, 'lowerarm_r', wR); if (right && nm === 'lowerarm_r') fix(right.fore, 'hand_r', wR);
      }
      // Bowing: the bend is shared down the back, so it curves rather than folding at one joint.
      if (pose.pitch) { const share = nm === 'spine_01' ? .45 : nm === 'spine_02' ? .35 : nm === 'spine_03' ? .2 : 0; if (share) { const b = Math.max(-.2, Math.min(.9, pose.pitch * RAD)) * share; g = turnBone(g, [0, 1, 0], [0, Math.cos(b), Math.sin(b)]); } }
      // Looking round: the turn is shared by the upper back, neck and head, so it never looks like a head on a swivel.
      if (pose.hy) { const share = nm === 'spine_03' ? .2 : nm === 'neck_01' ? .3 : nm === 'Head' ? .5 : 0; if (share) { const b = Math.max(-1.3, Math.min(1.3, pose.hy * RAD)) * share; g = turnBone(g, [0, 0, 1], [Math.sin(b), 0, Math.cos(b)]); } }
      if (pose.hp && nm === 'Head') { const a = Math.max(-.6, Math.min(.6, pose.hp * RAD)); g = turnBone(g, [0, 1, 0], [0, Math.cos(a), Math.sin(a)]); }
      G[j] = g; out.set(mul(g, ch.ibm[j]), j * 16);
    }
    return G;
  }
  const yawed = (m, yaw, w, S) => { const a = (yaw || 0) * RAD, x = m[12] * w, z = m[14] * w; return [(x * Math.cos(a) + z * Math.sin(a)) * S, m[13] * S]; };
  const rolled = (q, P) => { if (!P.roll) return q; const c = Math.cos(P.roll), s = Math.sin(P.roll), x = q[0] - P.pivot[0], y = q[1] - P.pivot[1]; return [P.pivot[0] + x * c - y * s, P.pivot[1] + x * s + y * c]; };
  // Normally feet rest on the floor at x,y. A rolled person (lying, leaning) is placed by the pelvis instead, because there is no floor under their feet.
  function placeOf(person, G, ch, S, dress) {
    if (person.roll) { const pivot = yawed(G[ch.at.pelvis], person.pose.yaw, dress.build || 1, S); return { roll: person.roll * RAD, pivot, at: [person.x - pivot[0], -person.y - pivot[1]] }; }
    let low = 1e9; for (const n of ['ball_l', 'ball_r', 'foot_l', 'foot_r']) low = Math.min(low, G[ch.at[n]][13] - (n[0] === 'b' ? .025 : .08));
    return { roll: 0, pivot: [0, 0], at: [person.x, -person.y - low * S] };
  }
  // A posed person's skeleton, placed on the page exactly as it is drawn, with no WebGL: G holds each bone's matrix in the
  // body's own space, at(name) gives a bone's place on the page [x, y, and z towards the camera] in page units.
  // The referee (kit_referee.js) measures this, so it judges what the viewer sees.
  function skeleton(person) {
    if (!D) D = window.PEOPLE3D;
    if (!D.mainIdx) { const index = {}; D.main.forEach((n, i) => { index[n] = i; }); D.mainIdx = index; }
    const dress = person.dress || {}, g = dress.gender === 'f' ? 'f' : 'm', ch = D.skeletons[g], S = person.scale * (1.75 / 1.82) * (dress.height || 1), w = dress.build || 1;
    const G = bones(ch, person.pose, scratch), P = placeOf(person, G, ch, S, dress), a = (person.pose.yaw || 0) * RAD, c = Math.cos(a), sn = Math.sin(a);
    const at = name => { const m = G[ch.at[name]], q = rolled(yawed(m, person.pose.yaw, w, S), P); return [q[0] + P.at[0], -(q[1] + P.at[1]), (-m[12] * w * sn + m[14] * w * c) * S]; };
    return { G, ch, S, at };
  }
  const scratch = new Float32Array(65 * 16);
  function create(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true });
    if (!gl) throw new Error('This browser has no WebGL2');
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); return x; };
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); gl.useProgram(p); gl.enable(gl.DEPTH_TEST);
    const u = {}; ['uB', 'uVP', 'uYaw', 'uAt', 'uS', 'uShade', 'uBmin', 'uBspan', 'uWide', 'uInf', 'uFlare', 'uMode', 'uDecal', 'uG1', 'uG2', 'uG3', 'uH1', 'uH2', 'uHC', 'uHR', 'uLand', 'uFZ', 'uNeck', 'uC1', 'uC2', 'uC3', 'uFit', 'uWaistY', 'uSkC', 'uSkR', 'uSkX', 'uSkZ', 'uHide', 'uRoll', 'uPivot', 'uNight', 'uGlow', 'uOpen', 'uBend', 'uLeftX', 'uEnds', 'uInk', 'uInkC', 'uShadeKind', 'uDot'].forEach(n => { u[n] = gl.getUniformLocation(p, n); });
    const meshes = {};
    const vbo = gl.createBuffer(), ibo = gl.createBuffer(); let sent = -1;
    // The mesh goes to the GPU again whenever another body has arrived since it was last sent.
    const send = () => { if (sent === version) return; gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, meshBuf, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, meshBuf, gl.STATIC_DRAW); sent = version; };
    send();
    const regLoc = gl.getAttribLocation(p, 'aReg'); gl.vertexAttrib4f(regLoc, 0, 0, 0, 0);
    function meshOf(key) {
      if (meshes[key]) return meshes[key];
      const c = D.parts[key]; if (!c) return null;
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
      const attr = (n, ch, sz, type, normal, int) => { const l = gl.getAttribLocation(p, n); if (l < 0) return; gl.enableVertexAttribArray(l); if (int) gl.vertexAttribIPointer(l, sz, type, 0, ch.off); else gl.vertexAttribPointer(l, sz, type, normal, 0, ch.off); };
      attr('aP', c.pos, 3, gl.SHORT, true); attr('aN', c.nor, 3, gl.BYTE, true); attr('aUv', c.uv, 2, gl.UNSIGNED_SHORT, true); attr('aJ', c.jnt, 4, gl.UNSIGNED_BYTE, false, true); attr('aW', c.wgt, 4, gl.UNSIGNED_BYTE, true); attr('aPart', c.part, 1, gl.UNSIGNED_BYTE, false, true);
      if (c.reg) attr('aReg', c.reg, 4, gl.UNSIGNED_BYTE, true);
      gl.bindVertexArray(null);
      return meshes[key] = { vao, n: c.tris * 3, off: c.idx.off, c };
    }
    const bonesBuf = new Float32Array(65 * 16), tmpBuf = new Float32Array(65 * 16);
    const part = (key) => { const mesh = meshOf(key); if (!mesh) return; const c = mesh.c; gl.uniform3fv(u.uBmin, c.bmin); gl.uniform3f(u.uBspan, c.bmax[0] - c.bmin[0], c.bmax[1] - c.bmin[1], c.bmax[2] - c.bmin[2]); gl.bindVertexArray(mesh.vao); gl.drawElements(gl.TRIANGLES, mesh.n, gl.UNSIGNED_SHORT, mesh.off); };
    const outfits = new WeakMap(), W = window.Wardrobe;
    const skC = new Float32Array(12), skR = new Float32Array(8), skZ = new Float32Array(12);
    // A skirt is rebuilt every frame from where the legs actually are, so legs can't come through it.
    function fitSkirt(ch, G, sz, land, lag) {
      const off = ch.at.pelvis * 16, X = norm([bonesBuf[off], bonesBuf[off + 1], bonesBuf[off + 2]]), Zp = norm([bonesBuf[off + 8], bonesBuf[off + 9], bonesBuf[off + 10]]);
      const P = n => { const m = G[ch.at[n]]; return [m[12], m[13], m[14]]; }, kL = P('calf_l'), kR = P('calf_r'), aL = P('foot_l'), aR = P('foot_r');
      const midOf = (a, b) => a.map((v, i) => (v + b[i]) / 2), dk = kL.map((v, i) => v - kR[i]), da = aL.map((v, i) => v - aR[i]);
      const C = [apply(bonesBuf, off, [0, land.waist, sz.waist.zc]), apply(bonesBuf, off, [0, land.hip, sz.hip.zc]), midOf(kL, kR), midOf(aL, aR)];
      // Cloth trails behind the body and lags its bounce, so a skirt or coat swings when someone walks or stops.
      if (lag) { for (const [i, k] of [[2, .45], [3, 1]]) for (let c = 0; c < 3; c++) C[i][c] -= lag[c] * k; }
      // Each ring stands square to the way the cloth is running, so a seated skirt wraps the thighs instead of lying flat.
      const Z = C.map((c, i) => { const a = C[Math.max(0, i - 1)], b = C[Math.min(3, i + 1)], t = norm(b.map((v, k) => v - a[k])); let z = norm(cross(X, t)); if (dot(z, Zp) < 0) z = z.map(v => -v); return z; });
      // An ellipse narrows towards its tips, so spread legs need it wider the other way too.
      const around = (d, r, baseX, baseZ, Zi) => { const dx = Math.abs(dot(d, X)) / 2, dz = Math.abs(dot(d, Zi)) / 2; let rx = Math.max(baseX, dx + r + .012), rz = Math.max(baseZ, dz + r + .012); rz = Math.max(rz, r / Math.sqrt(Math.max(.05, 1 - dx * dx / (rx * rx)))); rx = Math.max(rx, r / Math.sqrt(Math.max(.05, 1 - dz * dz / (rz * rz)))); return [rx, rz]; };
      C.forEach((c, i) => { skC.set(c, i * 3); skZ.set(Z[i], i * 3); });
      skR.set([sz.waist.rx + .016, sz.waist.rz + .016, sz.hip.rx + .026, sz.hip.rz + .026, ...around(dk, .1, sz.hip.rx * .96, sz.hip.rz, Z[2]), ...around(da, .07, sz.hip.rx * .84, sz.hip.rz * .84, Z[3])]);
      gl.uniform3fv(u.uSkC, skC); gl.uniform2fv(u.uSkR, skR); gl.uniform3fv(u.uSkX, X); gl.uniform3fv(u.uSkZ, skZ);
      // Cloth flares only when it hangs. Across a seated lap it lies close.
      const run = norm(C[2].map((v, k) => v - C[1][k]));
      return .15 + .85 * Math.abs(run[1]);
    }
    // The film's style (kit_style.js): ink lines where the body turns away from the camera, and how the shadow side is shaded.
    let look = null;
    const api = {
      style(s) { look = s && window.SceneStyle && !window.SceneStyle.plain(s) ? s : null; },
      // Where a joint is in the scene for a posed person, so a held object can follow the hand.
      jointAt(person, name) {
        const dress = person.dress || {}, g = dress.gender === 'f' ? 'f' : 'm', ch = D.skeletons[g], S = person.scale * (1.75 / 1.82) * (dress.height || 1), G = bones(ch, person.pose, bonesBuf), P = placeOf(person, G, ch, S, dress);
        const m = G[ch.at[name]], q = yawed(m, person.pose.yaw, dress.build || 1, S), r = rolled(q, P);
        return [r[0] + P.at[0], -(r[1] + P.at[1])];
      },
      clear() {
        const r = canvas.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2), w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
        gl.viewport(0, 0, w, h); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      },
      // view is the visible area in the scene's own units, with y pointing down. Each person gives x, floor y, order and scale.
      draw(view, people, ground, opts) {
        opts = opts || {};
        if (!opts.keep) api.clear();
        if (opts.clip) { const w = canvas.width, h = canvas.height, [y0, y1] = opts.clip; gl.enable(gl.SCISSOR_TEST); gl.scissor(0, h * (1 - (y1 - view[1]) / view[3]), w, h * (y1 - y0) / view[3]); } else gl.disable(gl.SCISSOR_TEST);
        const sx = 2 / view[2], sy = 2 / view[3], cx = view[0] + view[2] / 2, cy = -(view[1] + view[3] / 2);
        gl.uniformMatrix4fv(u.uVP, false, new Float32Array([sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, -.0004, 0, -cx * sx, -cy * sy, 0, 1]));
        const T = tonesFor(ground);
        gl.uniform1f(u.uShade, 1);
        gl.uniform1i(u.uShadeKind, look ? { halftone: 1, soft: 2, cel: 3, hatch: 4 }[look.shading] || 0 : 0);
        gl.uniform1f(u.uInk, look ? { ink: .3, fine: .17, pale: .17 }[look.line] || 0 : 0); gl.uniform3fv(u.uInkC, look && look.line === 'pale' && window.SceneStyle ? hex(window.SceneStyle.ink(ground, look)) : mix(hex(ground), INK, .8)); gl.uniform1f(u.uDot, 5 * Math.min(window.devicePixelRatio || 1, 2));
        send();
        for (const person of people) {
          if (!have[(person.dress || {}).gender === 'f' ? 'f' : 'm']) { need([(person.dress || {}).gender]); continue; }
          const dress = person.dress || {}, g = dress.gender === 'f' ? 'f' : 'm', ch = D.skeletons[g], land = ch.land, sz = D.size[g], S = person.scale * (1.75 / 1.82) * (dress.height || 1);
          let fit = outfits.get(dress); if (!fit) { fit = W.outfitOf(dress); outfits.set(dress, fit); }
          const G = bones(ch, person.pose, bonesBuf);
          gl.uniformMatrix4fv(u.uB, false, bonesBuf);
          const P = placeOf(person, G, ch, S, dress);
          gl.uniform1f(u.uYaw, (person.pose.yaw || 0) * RAD); gl.uniform3f(u.uAt, P.at[0], P.at[1], -person.order * 1400); gl.uniform1f(u.uRoll, P.roll); gl.uniform2f(u.uPivot, P.pivot[0], P.pivot[1]); gl.uniform1f(u.uNight, person.night || 0); if (person.glow) gl.uniform3f(u.uGlow, person.glow[0], -person.glow[1], person.glow[2]); else gl.uniform3f(u.uGlow, 0, 0, 0); gl.uniform1f(u.uS, S); gl.uniform1f(u.uWide, dress.build || 1);
          gl.uniform1f(u.uFlare, 0); gl.uniform1f(u.uFit, 0); gl.uniform1f(u.uWaistY, land.waist);
          { const P = n => { const m = G[ch.at[n]]; return [m[12], m[13], m[14]]; }, bend = (a, b, c) => { const p = P(a), q = P(b), r = P(c), u1 = norm([q[0] - p[0], q[1] - p[1], q[2] - p[2]]), u2 = norm([r[0] - q[0], r[1] - q[1], r[2] - q[2]]); return Math.min(1, Math.acos(Math.max(-1, Math.min(1, dot(u1, u2)))) / 2.1); };
            gl.uniform4f(u.uBend, bend('upperarm_l', 'lowerarm_l', 'hand_l'), bend('upperarm_r', 'lowerarm_r', 'hand_r'), bend('thigh_l', 'calf_l', 'foot_l'), bend('thigh_r', 'calf_r', 'foot_r')); gl.uniform1f(u.uLeftX, ch.restT[ch.at.thigh_l][0] >= 0 ? 1 : -1);
            let sl = 0, pt = 0; for (const L of fit.layers) { if (L.mesh !== 'body' || L.decal || L.shoe) continue; if (L.sleeve > sl) sl = L.sleeve; if (L.pant > pt) pt = L.pant; } fit.ends = [sl, pt]; gl.uniform2f(u.uEnds, sl, pt); }
          gl.uniform4f(u.uLand, land.hip, land.waist, land.chest, land.neck); gl.uniform2f(u.uFZ, sz.foot[0], sz.foot[1]); gl.uniform2f(u.uNeck, sz.neck[0], sz.neck[1]); gl.uniform3fv(u.uHC, ch.headC); gl.uniform3fv(u.uHR, ch.headR);
          // A spot palette keeps one red, and the lead person wears it.
          const red = look && look.palette === 'spot' && person.lead ? hex(window.SceneStyle.KEEP) : null;
          const tones = fit.tones, tone = k => red && k === 'a' ? red : k === 'lite' ? T.p : k === 'shoe' ? T.d : k === 'accent' ? T.m : T[tones[k] || k];
          gl.uniform1i(u.uDecal, 0);
          const hair = W.HAIRDO[dress.hair] || W.HAIRDO.bald, capped = !hair.none, H = hair.cap;
          // Legs inside a skirt aren't drawn at all, so they can't show through it. skirt length t runs waist 0, hip .21, knee .61, ankle 1.
          let hide = 0; for (const L of fit.layers) if (L.mesh === 'skirt') { const t = L.skirt; hide = Math.max(hide, t <= .61 ? (t - .21) / .4 * .5 : .5 + (t - .61) / .39 * .5); }
          gl.uniform1f(u.uHide, Math.max(0, hide - .05));
          gl.uniform3fv(u.uC1, T.skin); gl.uniform1f(u.uInf, 0);
          if (capped) { gl.uniform1i(u.uMode, 6); gl.uniform3fv(u.uC2, T.hair); gl.uniform4f(u.uH1, H.a, H.d, H.c, H.e); gl.uniform4f(u.uH2, H.m, H.wave, 0, H.back); } else gl.uniform1i(u.uMode, 1);
          part(g + '_head');
          gl.uniform1i(u.uMode, 1); gl.uniform1f(u.uInf, -.003); part(g + '_body'); gl.uniform1f(u.uHide, 0);
          gl.uniform1i(u.uMode, 2);
          let flareBy = 1, skirtReady = false, lag = null;
          if (fit.layers.some(L => L.mesh === 'skirt')) {
            const past = Object.assign({}, person.pose, { layers: (person.pose.layers || []).map(l => Object.assign({}, l, { t: l.t - .12 })) }), Gp = bones(ch, past, tmpBuf), pc = G[ch.at.pelvis], pp = Gp[ch.at.pelvis], a = (person.pose.yaw || 0) * RAD, wv = (person.vel || 0) * .12 / (person.scale / 100 || 1) * .01 * 100;
            lag = [(pc[12] - pp[12]) * 1.6 + wv * Math.cos(a), (pc[13] - pp[13]) * 1.6, (pc[14] - pp[14]) * 1.6 + wv * Math.sin(a)];
            bones(ch, person.pose, bonesBuf); gl.uniformMatrix4fv(u.uB, false, bonesBuf);
          }
          for (const L of fit.layers) {
            if (L.mesh === 'skirt' && !skirtReady) { flareBy = fitSkirt(ch, G, sz, land, lag); skirtReady = true; }
            gl.uniform4f(u.uG1, L.sleeve, L.pant, land.hip + L.hem, L.waist !== undefined ? land.hip + L.waist : land.neck + L.neck); gl.uniform1f(u.uFit, L.fit);
            gl.uniform4f(u.uG2, L.vd, L.skirt, L.shoe, L.pat); gl.uniform4f(u.uG3, L.legFrom, L.armX, land.neck + L.armTop, L.vw); gl.uniform1i(u.uDecal, L.decal);
            gl.uniform1f(u.uInf, L.inf); gl.uniform1f(u.uFlare, L.mesh === 'skirt' ? L.flare * flareBy : L.flare); gl.uniform2f(u.uOpen, L.mesh === 'body' && !L.decal && !L.shoe ? Math.max(0, L.sleeve) : 0, L.mesh === 'body' && !L.decal && !L.shoe ? Math.max(0, L.pant) : 0);
            gl.uniform3fv(u.uC1, tone(L.c1)); gl.uniform3fv(u.uC2, tone(L.c2)); gl.uniform3fv(u.uC3, tone(L.c3));
            part(L.mesh === 'skirt' ? 'skirt' : g + '_body');
          }
          gl.uniform1i(u.uDecal, 0); gl.uniform1f(u.uInf, 0); gl.uniform1f(u.uFlare, 0); gl.uniform1f(u.uFit, 0); gl.uniform2f(u.uOpen, 0, 0);
          // Hair: a cap drawn on the head with a smooth edge, then a shape for anything longer. A hat keeps only what would show under it.
          if (capped) {
            const c = H;
            gl.uniform1i(u.uMode, 3); gl.uniform3fv(u.uC1, T.hair); gl.uniform4f(u.uH1, c.a, c.d, c.c, c.e); gl.uniform4f(u.uH2, c.m, c.wave, 0, c.back); gl.uniform1f(u.uInf, c.inf);
            part(g + '_head'); gl.uniform1f(u.uInf, 0);
            gl.uniform1i(u.uMode, 1);
            if (hair.vol && !(fit.hat && hair.tall) && fit.hat !== 'hood') part(`${g}_hair_${hair.vol}`);
          }
          gl.uniform1i(u.uMode, 1); gl.uniform3fv(u.uC1, T.hair);
          if (g === 'm' && dress.face && dress.face !== 'none') part('m_face_' + dress.face);
          if (fit.glasses !== 'none') { gl.uniform1i(u.uMode, 5); gl.uniform3fv(u.uC1, T.hair); gl.uniform4f(u.uH2, 0, 0, fit.glasses === 'shades' ? 1 : 0, 0); gl.uniform1f(u.uInf, .004); part(g + '_head'); gl.uniform1f(u.uInf, 0); }
          if (fit.hat) { gl.uniform1i(u.uMode, 4); gl.uniform3fv(u.uC1, tone(tones.h || 'b')); gl.uniform3fv(u.uC2, tone(tones.h2 || 'c')); part(`${g}_hat_${fit.hat}`); }
        }
        gl.bindVertexArray(null);
      }
    };
    return api;
  }
  return { load, need, settle, create, skeleton };
})();
