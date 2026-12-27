import * as THREE from 'three';
import {createHabitCreatureMotion} from './habitCreatureMotion';

// Original procedural character, no external models, textures or network calls.
export function createHabitCreatureScene(host,form,onContextLost){
 const canvas=document.createElement('canvas');
 const context=canvas.getContext('webgl2',{alpha:true,antialias:true});
 if(!context)return null;
 const scene=new THREE.Scene(),creature=new THREE.Group();
 const camera=new THREE.OrthographicCamera(-1.48,1.48,1.65,-1.65,0.1,20);
 camera.position.set(3.0,2.8,8);camera.lookAt(0,0.95,0);
 const renderer=new THREE.WebGLRenderer({canvas,context,alpha:true,antialias:true,powerPreference:'low-power'});
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
 renderer.setSize(112,125,false);
 renderer.setClearColor(0x000000,0);
 canvas.className='block h-full w-full';canvas.setAttribute('aria-hidden','true');
 const geometries=new Set(),materials=new Set();
 const material=(color,roughness=0.48)=>{const m=new THREE.MeshStandardMaterial({color,roughness,metalness:0});materials.add(m);return m;};
 const skin=material(form.color),belly=material(0xe6ddff),mint=material(0x96eee0),leaf=material(0x49bfb4),face=material(0x242039),shine=material(0xffffff),blush=material(0xf5a9bc);
 const sphere=new THREE.SphereGeometry(1,24,18);geometries.add(sphere);
 const mesh=(geometry,mat,x,y,z,sx,sy,sz,rz=0)=>{
  const obj=new THREE.Mesh(geometry,mat);obj.position.set(x,y,z);obj.scale.set(sx,sy,sz);obj.rotation.z=rz;creature.add(obj);return obj;
 };
 const oval=(...args)=>mesh(sphere,...args);
 const eyes=[],arms=[],leaves=[],wings=[];
 const motion=createHabitCreatureMotion();
 try{
  scene.add(new THREE.HemisphereLight(0xfff4ff,0x6b71b8,2.4));
  const key=new THREE.DirectionalLight(0xffe8d4,2.8);key.position.set(-3,5,5);scene.add(key);
  const rim=new THREE.DirectionalLight(0xa7e9ff,2.2);rim.position.set(4,1,-3);scene.add(rim);
  scene.add(creature);
  const shadowMat=new THREE.MeshBasicMaterial({color:0x342966,transparent:true,opacity:0.16,depthWrite:false});
  materials.add(shadowMat);const shadowGeo=new THREE.CircleGeometry(0.85,32);geometries.add(shadowGeo);
  const shadow=new THREE.Mesh(shadowGeo,shadowMat);shadow.rotation.x=-Math.PI/2;shadow.scale.set(1,0.55,1);shadow.position.y=-0.03;scene.add(shadow);
  // A rounded bean silhouette, tiny paws, expressive eyes and mint leaf antenna.
  oval(skin,0,0.86,0,0.82,0.95,0.67);
  oval(belly,0,0.66,0.52,0.49,0.51,0.20);
  oval(skin,-0.40,0.13,0.20,0.31,0.20,0.40,-0.13);
  oval(skin,0.40,0.13,0.20,0.31,0.20,0.40,0.13);
  for(const side of [-1,1]){
   arms.push({mesh:oval(skin,side*0.78,0.78,0.06,0.23,0.40,0.28,side*0.33),side});
   eyes.push({eye:oval(face,side*0.30,1.18,0.61,0.115,0.145,0.07),glint:oval(shine,side*0.30-0.028,1.235,0.668,0.035,0.045,0.027)});
   oval(blush,side*0.49,0.99,0.53,0.11,0.055,0.037);
  }
  oval(face,0,0.99,0.673,0.070,0.036,0.035);
  const stalkHeight=form.stage===0?0.15:0.23;
  oval(leaf,0,1.80,0,0.075,stalkHeight,0.078);
  leaves.push(oval(mint,-0.14,1.92,0.01,0.20,0.10,0.075,0.55));
  leaves.push(oval(mint,0.14,1.96,0.01,0.20,0.11,0.075,-0.55));
  if(form.stage>=1){
   oval(skin,-0.59,1.52,-0.07,0.24,0.35,0.23,0.36);
   oval(skin,0.59,1.52,-0.07,0.24,0.35,0.23,-0.36);
   oval(belly,-0.60,1.53,0.08,0.10,0.20,0.09,0.36);
   oval(belly,0.60,1.53,0.08,0.10,0.20,0.09,-0.36);
  }
  if(form.stage>=2)for(const side of [-1,1]){
   wings.push({mesh:oval(mint,side*0.78,0.91,-0.41,0.28,0.61,0.18,-side*0.62),side,angle:-side*0.62});
   wings.push({mesh:oval(leaf,side*0.78,0.65,-0.36,0.22,0.37,0.15,-side*0.85),side,angle:-side*0.85});
  }
  if(form.stage>=3){
   const crystal=new THREE.OctahedronGeometry(0.20,0);geometries.add(crystal);
   mesh(crystal,mint,0,0.67,0.78,0.80,1.16,0.45);
   oval(mint,0,1.99,0.01,0.12,0.16,0.09);
  }
  if(form.stage>=4){
   const gem=new THREE.OctahedronGeometry(0.12,0);geometries.add(gem);
   mesh(gem,shine,-1.03,1.61,-0.06,1,1.4,1,0.25);
   mesh(gem,mint,1.03,1.86,-0.12,0.85,1.2,0.85,-0.25);
  }
  creature.scale.setScalar(form.scale);
  host.appendChild(canvas);
 }catch(error){geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());renderer.dispose();renderer.forceContextLoss();throw error;}
 let disposed=false;
 const lost=()=>onContextLost?.();
 canvas.addEventListener('webglcontextlost',lost);
 const render=(time=0,animated=false,mood)=>{
  if(disposed)return;
  const pose=motion(time,animated,mood);
  creature.position.y=pose.lift;
  creature.rotation.set(pose.nod,pose.yaw,pose.tilt);
  creature.scale.set(form.scale/Math.sqrt(pose.stretch),form.scale*pose.stretch,form.scale/Math.sqrt(pose.stretch));
  for(const {eye,glint} of eyes){
   eye.scale.y=0.145*pose.eye;
   glint.scale.y=0.045*pose.eye;
   glint.position.y=1.18+0.055*pose.eye;
   glint.visible=pose.eye>0.35;
  }
  for(const {mesh,side} of arms)mesh.rotation.z=side*(0.33+pose.arm);
  leaves[0].rotation.z=0.55+pose.leaf;
  leaves[1].rotation.z=-0.55-pose.leaf;
  for(const {mesh,side,angle} of wings)mesh.rotation.z=angle+side*pose.wing;
  renderer.render(scene,camera);
 };
 const dispose=()=>{
  if(disposed)return;disposed=true;
  canvas.removeEventListener('webglcontextlost',lost);
  geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
  renderer.dispose();renderer.forceContextLoss();canvas.remove();
 };
 return {render,dispose};
}

