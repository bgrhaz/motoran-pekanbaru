import * as THREE from 'three';
import {$,R,pick,V,renderer,scene,cam,d,tex,noise,M,mesh,box,cyl,instanced,put} from './core.js';
// Langit, cahaya, hujan
const sunDir=V(), U={s:{value:sunDir},top:{value:new THREE.Color()},hor:{value:new THREE.Color()},t:{value:0}};
const skyMat=new THREE.ShaderMaterial({side:1,depthWrite:false,uniforms:U,vertexShader:'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
fragmentShader:`uniform vec3 s,top,hor;uniform float t;varying vec3 p;
float h(vec2 q){return fract(sin(dot(q,vec2(12.9,78.2)))*43758.5);}
float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
void main(){vec3 d=normalize(p);vec3 c=mix(hor,top,pow(max(d.y,0.),.5));vec2 q=d.xz/(d.y+.15)*2.+t*.02;
float k=n(q)*.55+n(q*2.3)*.3+n(q*5.1)*.15;c=mix(c,hor*1.25+.05,smoothstep(.5,.8,k)*smoothstep(0.,.2,d.y));
float a=max(dot(d,s),0.);c+=vec3(1.,.75,.4)*(pow(a,1500.)*20.+pow(a,12.)*.35);gl_FragColor=vec4(c,1.);}`});
const sky=new THREE.Mesh(new THREE.SphereGeometry(1000,32,16),skyMat);sky.renderOrder=-1;scene.add(sky);
const sun=new THREE.DirectionalLight(),hemi=new THREE.HemisphereLight(0xbcd8ff,0x6b5038);scene.add(sun,sun.target,hemi);
sun.castShadow=true;sun.shadow.mapSize.set(4096,4096);
sun.shadow.camera.near = 1;
sun.shadow.radius = 4;Object.assign(sun.shadow.camera,{left:-90,right:90,top:90,bottom:-90,far:500});sun.shadow.bias=-.0004;sun.shadow.normalBias=.04;
const lampu=new THREE.SpotLight(0xfff0cc,0,60,.55,.6,1);scene.add(lampu,lampu.target);
const rp=new Float32Array(18000);for(let i=0;i<18000;i+=6){const x=R(30,-30),y=R(20),z=R(30,-30);rp.set([x,y,z,x,y+.5,z],i)}
const rain=new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(rp,3)),new THREE.LineBasicMaterial({color:0xaac4dd,transparent:true,opacity:.35,depthWrite:false}));scene.add(rain);

export {sunDir,U,skyMat,sky,sun,hemi,lampu,rain};
