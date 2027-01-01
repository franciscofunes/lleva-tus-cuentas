import * as THREE from 'three';
import {createHabitCreatureMotion} from './habitCreatureMotion';
import {createHabitCreaturePerformance,nubyRenderBudget} from './habitCreaturePerformance';
import {createHabitCreatureEvolutionVisual,NUBY_MAX_PARTICLES} from './habitCreatureEvolutionVisual';

// Original procedural character, no external models, textures or network calls.
export function createHabitCreatureScene(host,form,onContextLost,initialQuality=createHabitCreaturePerformance().quality()){
 const canvas=document.createElement('canvas');
 const context=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
 if(!context)return null;
 const scene=new THREE.Scene(),creature=new THREE.Group();
 const camera=new THREE.OrthographicCamera(-1.48,1.48,1.65,-1.65,0.1,20);
 camera.position.set(3.0,2.8,8);camera.lookAt(0,0.95,0);
 const renderer=new THREE.WebGLRenderer({canvas,context,alpha:true,antialias:true,powerPreference:'low-power'});
 let quality=initialQuality,pixelRatio=nubyRenderBudget(quality,window.devicePixelRatio,1).dpr;
 renderer.setPixelRatio(pixelRatio);
 renderer.setSize(112,125,false);
 canvas.dataset.nubyQuality=quality.name;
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
 const eyes=[],arms=[],leaves=[],wings=[],ears=[],cheeks=[];
 const motion=createHabitCreatureMotion(),evolution=createHabitCreatureEvolutionVisual(form);
 const accessories=[];
 let halo,haloMat,particles,particleMat,particleGeo,stalk,mouth;
 const positions=new Float32Array(NUBY_MAX_PARTICLES*3);
 const unlock=(stage,object)=>{accessories.push({stage,object,scale:object.scale.clone()});return object;};
 try{
  scene.add(new THREE.HemisphereLight(0xfff4ff,0x6b71b8,2.4));
  const key=new THREE.DirectionalLight(0xffe8d4,2.8);key.position.set(-3,5,5);scene.add(key);
  const rim=new THREE.DirectionalLight(0xa7e9ff,2.2);rim.position.set(4,1,-3);scene.add(rim);
  scene.add(creature);
  // Camera-facing spiritual aura behind the original character; one quad and
  // one bounded particle batch, no textures, postprocessing or extra renderer.
  const haloGeo=new THREE.PlaneGeometry(2.85,2.85);geometries.add(haloGeo);
  haloMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{
   tint:{value:new THREE.Color()},energy:{value:0},opacity:{value:0.45}
  },vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:'varying vec2 vUv; uniform vec3 tint; uniform float energy; uniform float opacity; void main(){float r=length(vUv-.5)*2.0; float d=(r-.70-energy*.07)*13.0; float h=(r-.55)*3.6; float ring=exp(-d*d); float haze=exp(-h*h); gl_FragColor=vec4(tint,(ring*.42+haze*.20)*opacity*(1.0-smoothstep(.87,1.0,r)));}'});
  materials.add(haloMat);halo=new THREE.Mesh(haloGeo,haloMat);halo.position.set(-0.25,0.92,-0.72);halo.quaternion.copy(camera.quaternion);scene.add(halo);
  particleGeo=new THREE.BufferGeometry();geometries.add(particleGeo);
  particleGeo.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
  particleMat=new THREE.PointsMaterial({color:0xc5b2ff,size:2.4,sizeAttenuation:false,transparent:true,opacity:0.68,depthWrite:false});
  materials.add(particleMat);particles=new THREE.Points(particleGeo,particleMat);particles.frustumCulled=false;particles.position.copy(halo.position);particles.quaternion.copy(camera.quaternion);scene.add(particles);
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
   eyes.push({x:side*0.30,eye:oval(face,side*0.30,1.18,0.61,0.115,0.145,0.07),glint:oval(shine,side*0.30-0.028,1.235,0.668,0.035,0.045,0.027)});
   cheeks.push(oval(blush,side*0.49,0.99,0.53,0.11,0.055,0.037));
  }
  mouth=oval(face,0,0.99,0.673,0.070,0.036,0.035);
  const stalkHeight=form.stage===0?0.15:0.23;
  stalk=oval(leaf,0,1.80,0,0.075,stalkHeight,0.078);
  leaves.push(oval(mint,-0.14,1.92,0.01,0.20,0.10,0.075,0.55));
  leaves.push(oval(mint,0.14,1.96,0.01,0.20,0.11,0.075,-0.55));
  {
   for(const side of [-1,1]){
    const angle=-side*.36;
    ears.push({side,angle,outer:unlock(1,oval(skin,side*.59,1.52,-.07,.24,.35,.23,angle)),
     inner:unlock(1,oval(belly,side*.60,1.53,.08,.10,.20,.09,angle))});
   }
  }
  for(const side of [-1,1]){
   wings.push({mesh:unlock(2,oval(mint,side*0.78,0.91,-0.41,0.28,0.61,0.18,-side*0.62)),side,angle:-side*0.62});
   wings.push({mesh:unlock(2,oval(leaf,side*0.78,0.65,-0.36,0.22,0.37,0.15,-side*0.85)),side,angle:-side*0.85});
  }
  {
   const crystal=new THREE.OctahedronGeometry(0.20,0);geometries.add(crystal);
   unlock(3,mesh(crystal,mint,0,0.67,0.78,0.80,1.16,0.45));
   unlock(3,oval(mint,0,1.99,0.01,0.12,0.16,0.09));
  }
  {
   const gem=new THREE.OctahedronGeometry(0.12,0);geometries.add(gem);
   unlock(4,mesh(gem,shine,-1.03,1.61,-0.06,1,1.4,1,0.25));
   unlock(4,mesh(gem,mint,1.03,1.86,-0.12,0.85,1.2,0.85,-0.25));
  }
  creature.scale.setScalar(form.scale);
  host.appendChild(canvas);
 }catch(error){geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());renderer.dispose();renderer.forceContextLoss();throw error;}
 let disposed=false;
 const lost=()=>onContextLost?.();
 canvas.addEventListener('webglcontextlost',lost);
 const setQuality=next=>{
  if(disposed)return;
  quality=next;
  const ratio=nubyRenderBudget(quality,window.devicePixelRatio,1).dpr;
  if(ratio!==pixelRatio){pixelRatio=ratio;renderer.setPixelRatio(ratio);}
  if(canvas.dataset.nubyQuality!==quality.name)canvas.dataset.nubyQuality=quality.name;
 };
 const render=(time=0,animated=false,mood,attention,responseCue)=>{
  if(disposed)return;
  const visual=evolution.frame(time,animated),pose=motion(time,animated,mood,attention,responseCue);
  const reacting=String(pose.reaction>0);
  if(canvas.dataset.nubyReacting!==reacting)canvas.dataset.nubyReacting=reacting;
  const {profile,pulse,stage,evolving,progress,previous,scale}=visual;
  skin.color.setHex(visual.color);
  stalk.scale.y=stage===0?0.15:0.23;
  for(const item of accessories){
   item.object.visible=item.stage<=stage;
   if(item.object.visible)item.object.scale.copy(item.scale).multiplyScalar(evolving&&item.stage>previous?Math.max(.02,progress):1);
  }
  haloMat.uniforms.tint.value.setHex(profile.aura);
  // Bounded expression overlay; stage hue, geometry and particle budget remain authoritative.
  haloMat.uniforms.energy.value=Math.min(1,pulse+pose.auraWave*.24);
  haloMat.uniforms.opacity.value=Math.min(1,.49+stage*.065+pulse*.28+pose.aura*.13);
  halo.scale.setScalar(1+pose.auraWave*.035);
  particleMat.color.setHex(profile.aura);
  particleMat.opacity=Math.min(1,.54+pulse*.25+pose.aura*.12);
  const count=nubyRenderBudget(quality,pixelRatio,evolving?NUBY_MAX_PARTICLES:profile.particles).particles;
  for(let i=0;i<count;i++){
   const angle=i*2.39996+visual.clock*(.22+profile.energy*.15);
   const radius=.93+(i%3)*.095+pulse*.15+pose.auraWave*.06;
   positions[i*3]=Math.cos(angle)*radius;positions[i*3+1]=Math.sin(angle)*radius;positions[i*3+2]=0;
  }
  particleGeo.setDrawRange(0,count);
  const position=particleGeo.attributes.position;
  position.clearUpdateRanges();position.addUpdateRange(0,count*3);position.needsUpdate=true;
  if(canvas.dataset.nubyParticles!==String(count))canvas.dataset.nubyParticles=String(count);
  const stageValue=String(stage),evolvingValue=String(evolving);
  if(canvas.dataset.nubyStage!==stageValue)canvas.dataset.nubyStage=stageValue;
  if(canvas.dataset.nubyEvolving!==evolvingValue)canvas.dataset.nubyEvolving=evolvingValue;
  creature.position.y=0.045+(pose.lift-0.045)*profile.energy+pulse*.10;
  creature.rotation.set(pose.nod,pose.yaw,pose.tilt);
  creature.scale.set(scale/Math.sqrt(pose.stretch),scale*pose.stretch,scale/Math.sqrt(pose.stretch));
  mouth.scale.x=.070*pose.mouth;
  mouth.scale.y=.036*(2-pose.mouth);
  for(const {x,eye,glint} of eyes){
   eye.position.x=x+pose.gaze;
   eye.position.y=1.18+pose.gazeY;
   glint.position.x=x-.028+pose.gaze;
   eye.scale.y=0.145*pose.eye;
   glint.scale.y=0.045*pose.eye;
   glint.position.y=1.18+pose.gazeY+0.055*pose.eye;
   glint.visible=pose.eye>0.35;
  }
  for(const {mesh,side} of arms)mesh.rotation.z=side*(0.33+pose.arm);
  for(const {side,angle,outer,inner} of ears)outer.rotation.z=inner.rotation.z=angle+side*pose.ear+pose.earBias;
  for(const blush of cheeks)blush.scale.x=.11*pose.cheek;
  leaves[0].rotation.z=0.55+pose.leaf+pose.leafAccent;
  leaves[1].rotation.z=-0.55-pose.leaf+pose.leafAccent;
  for(const {mesh,side,angle} of wings)mesh.rotation.z=angle+side*pose.wing*profile.energy;
  renderer.render(scene,camera);
 };
 const dispose=()=>{
  if(disposed)return;disposed=true;
  canvas.removeEventListener('webglcontextlost',lost);
  geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
  scene.clear();renderer.dispose();renderer.forceContextLoss();canvas.remove();
 };
 return {render,dispose,setForm:evolution.setForm,setQuality,resetAttention:motion.resetAttention};
}

