import * as THREE from 'three';
import {$,R,pick,V,renderer,scene,cam,d,tex,noise,M,mesh,box,cyl,instanced,put} from './core.js';
import {U,sun,rain} from './sky.js';
// Pasca-proses: SSR ray march, SSAO, volumetrik, DoF, motion blur, bloom
const rt=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,samples:4,depthTexture:new THREE.DepthTexture(),generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});
const P={tC:{value:rt.texture},tD:{value:rt.depthTexture},inv:{value:new THREE.Matrix4()},vp:{value:new THREE.Matrix4()},prev:{value:new THREE.Matrix4()},eye:{value:V()},sun2:{value:new THREE.Vector3()},fog:{value:new THREE.Color()},res:{value:new THREE.Vector2()},wet:{value:0},q:{value:1},s:U.s};
const post=new THREE.ShaderMaterial({uniforms:P,depthTest:false,vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
fragmentShader:`uniform sampler2D tC,tD;uniform mat4 inv,vp,prev;uniform vec3 eye,sun2,fog,s;uniform vec2 res;uniform float wet,q;varying vec2 u;
vec3 W(vec2 a){vec4 p=inv*vec4(a*2.-1.,texture2D(tD,a).x*2.-1.,1.);return p.xyz/p.w;}
float h(vec2 a){return fract(sin(dot(a,vec2(12.9,78.2)))*43758.5);}
void main(){if(q<.5){vec3 c=texture2D(tC,u).rgb,p=W(u);float L=length(p-eye);if(texture2D(tD,u).x<1.)c=mix(c,fog,1.-exp(-min(L,500.)*(.0022+wet*.003)));
c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);gl_FragColor=vec4(pow(c,vec3(1./2.2)),1.);return;}
vec3 p=W(u),v=p-eye;float z=texture2D(tD,u).x,L=length(v),j=h(u*res);v/=L;
vec4 o=prev*vec4(p,1.);vec2 vel=clamp((u-(o.xy/o.w*.5+.5))*.5,-.025,.025)*smoothstep(7.,20.,L)*q;
float coc=smoothstep(70.,350.,L)*2.5*q;vec3 c=vec3(0);
for(int i=0;i<10;i++){float f=float(i),a=f*2.4;c+=textureLod(tC,u+vel*(f/9.-.5)+vec2(cos(a),sin(a))*sqrt(f/10.)*coc/res,0.).rgb;}c/=10.;
if(z<1.&&L<90.&&q>0.){vec3 n=normalize(cross(dFdx(p),dFdy(p)));float ao=0.,rad=min(.8/L,.12);
for(int i=0;i<16;i++){float f=float(i),a=f*2.4+j*6.28;vec3 e=W(u+vec2(cos(a)*res.y/res.x,sin(a))*rad*(f+1.)/16.)-p;float l=length(e);ao+=max(dot(n,e/(l+.001))-.15,0.)/(1.+l*l);}
c*=clamp(1.-ao*.2,.25,1.);}
if(z<1.&&p.y<.06&&L<150.){vec3 n=normalize(vec3((h(floor(p.xz*9.))-.5)*.025,1.,(h(floor(p.zx*7.))-.5)*.025)),r=reflect(v,n),hit=fog;float t=.3+j*.3,st=.5;
for(int i=0;i<48;i++){vec3 a=p+r*t;vec4 cl=vp*vec4(a,1.);vec2 b=cl.xy/cl.w*.5+.5;if(cl.w<0.||b.x<0.||b.x>1.||b.y<0.||b.y>1.)break;
float df=length(a-eye)-length(W(b)-eye);if(df>.1&&df<st*1.5+.5){hit=textureLod(tC,b,wet>.5?0.:1.5).rgb;break;}t+=st;st*=1.08;}
c=mix(c,hit,(.04+.96*pow(1.-max(dot(-v,n),0.),4.))*mix(.25,.85,wet));}
float dist=min(L,500.),f=1.-exp(-dist*(.0022+wet*.003)*exp(-max(p.y,0.)*.04));float ph=pow(max(dot(v,s),0.),6.);
if(z<1.)c=mix(c,fog*(1.+ph),f);
if(sun2.z>0.){vec2 a=u,st=(sun2.xy-u)/40.;a+=st*j;float g=0.,w=1.;for(int i=0;i<40;i++){g+=step(1.,texture2D(tD,a).x)*w*step(length((a-sun2.xy)*vec2(res.x/res.y,1.)),.35);a+=st;w*=.95;}c+=vec3(1.,.7,.35)*g*.018*(1.-wet);}
vec3 bl=vec3(0);for(int l=2;l<7;l++)bl+=max(textureLod(tC,u,float(l)).rgb-.9,0.);c+=bl*.12;
c*=1.-.3*dot(u-.5,u-.5);c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);
gl_FragColor=vec4(pow(c,vec3(1./2.2))+(j-.5)/255.,1.);}`});
const pScene=new THREE.Scene(),pCam=new THREE.OrthographicCamera(-1,1,1,-1,.1,10);pCam.position.z=1;pScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),post));
export let quality=2; // AAA preset: native/high-DPI render target and full post-processing.
export function cycleQuality(){quality=(quality+1)%3;resize()}
function resize(){const r=[.75,1,Math.min(devicePixelRatio || 1,2)][quality];
 rt.dispose();rt.samples=[0,2,4][quality];sun.castShadow=quality>0;sun.shadow.mapSize.setScalar(quality>1?4096:2048);
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.map?.dispose();sun.shadow.map=null;renderer.setPixelRatio(r);renderer.setSize(innerWidth,innerHeight);
 rt.setSize(innerWidth*r|0,innerHeight*r|0);P.res.value.set(rt.width,rt.height);P.q.value=quality?1:0;rain.geometry.setDrawRange(0,quality?6000:1500);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()}
addEventListener('resize',resize);resize();

export {rt,P,pScene,pCam};
