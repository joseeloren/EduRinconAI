'use client';
import React,{useEffect,useMemo,useRef,useState,Suspense} from 'react';
import {Canvas,useFrame,useThree} from '@react-three/fiber';
import {OrbitControls} from '@react-three/drei';
import {Box3,Group,Vector3} from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {VRMLoaderPlugin,VRMUtils,type VRM} from '@pixiv/three-vrm';
import {avatarColors,skinColors,type AvatarPresentation} from '@/lib/avatars/config';
import {historicalAvatar} from '@/lib/avatars/catalogue';
import {avatarMotion} from '@/lib/avatars/motion';
import {createBodyMotion,speechBlend} from '@/lib/avatars/body-motion';
import {professorAnimationFiles,professorClip,createProfessorAnimation} from '@/lib/avatars/professor-animation';
import {bindAvatarMouth,useAvatarLipSync} from './avatar-lip-sync';
import {BuiltinHeadDetails,BuiltinOutfitDetails} from './builtin-details';
function Builtin({config,speaking,motion}:{config:AvatarPresentation;speaking:boolean;motion:boolean}){
 const body=useRef<Group>(null),eyes=useRef<Group>(null),mouth=useRef<any>(null),rig=useRef<ReturnType<typeof createBodyMotion>|null>(null),weight=useRef(0);const robot=config.model==='robot';
 useEffect(()=>{if(body.current)rig.current=createBodyMotion(body.current);return()=>{rig.current?.restore();rig.current=null;};},[config.model,config.framing]);
 useFrame(({clock},delta)=>{const m=avatarMotion(clock.elapsedTime,speaking,motion);weight.current=speechBlend(weight.current,speaking,delta,motion);rig.current?.apply(clock.elapsedTime,weight.current,motion);if(body.current){body.current.position.y=m.lift;body.current.rotation.z=m.lean;body.current.rotation.y=m.turn;}if(eyes.current)eyes.current.scale.y=1-m.blink*.95;if(mouth.current)mouth.current.scale.y=speaking&&motion?1+m.mouth:config.expression==='smile'?1:.2;});
 return <group ref={body}><group position={[0,config.framing==='full'?.55:-.35,0]} scale={config.framing==='full'?.7:1.35}>
  <bone name="Spine" position={[0,-.65,0]}>
  <mesh position={[0,-.25,0]}><capsuleGeometry args={[.46,.7,4,12]}/><meshStandardMaterial color={avatarColors[config.color]}/></mesh>
  <BuiltinOutfitDetails config={config}/>
  <bone name="Head" position={[0,.65,0]}>
   <mesh>{robot?<boxGeometry args={[1,1,.75]}/>:<sphereGeometry args={[.58,20,16]}/>}<meshStandardMaterial color={robot?'#b8c6d7':skinColors[config.skin]}/></mesh>
   <BuiltinHeadDetails config={config}/>
   <group ref={eyes}>{[-.21,.21].map(x=><mesh key={x} position={[x,.12,robot?.39:.53]}><sphereGeometry args={[.055,8,8]}/><meshStandardMaterial color="#172033"/></mesh>)}</group>
   {config.glasses&&!robot&&[-.21,.21].map(x=><mesh key={x} position={[x,.12,.55]}><torusGeometry args={[.13,.018,6,16]}/><meshStandardMaterial color="#172033"/></mesh>)}
   <mesh ref={mouth} rotation={[0,0,config.expression==='smile'?Math.PI:0]} position={[0,-.23,robot?.4:.55]}>{config.expression==='smile'?<torusGeometry args={[.13,.02,6,16,Math.PI]}/>:<sphereGeometry args={[.13,10,8]}/>}<meshStandardMaterial color="#273549"/></mesh>
  </bone>
  {[-1,1].map(side=><bone key={side} name={side<0?'LeftArm':'RightArm'} position={[side*.5,-.05,0]}>
   <mesh position={[0,-.24,0]}><capsuleGeometry args={[.12,.3,4,8]}/><meshStandardMaterial color={avatarColors[config.color]}/></mesh>
   <bone name={side<0?'LeftForeArm':'RightForeArm'} position={[0,-.5,0]}><mesh position={[0,-.2,0]}><capsuleGeometry args={[.1,.25,4,8]}/><meshStandardMaterial color={robot?'#b8c6d7':skinColors[config.skin]}/></mesh></bone>
  </bone>)}
  </bone>
  {config.framing==='full'&&[-.24,.24].map(x=><mesh key={x} position={[x,-1.9,0]}><capsuleGeometry args={[.15,.7,4,8]}/><meshStandardMaterial color="#334155"/></mesh>)}
 </group></group>;
}
function Imported({url,speaking,audio,config,onFailure,inspect=false,motion}:{url:string;speaking:boolean;audio?:HTMLAudioElement|null;config:AvatarPresentation;onFailure:()=>void;inspect?:boolean;motion:boolean}){
 const native=useRef<ReturnType<typeof createProfessorAnimation>|null>(null);
 const animated=useRef<Group>(null),rig=useRef<ReturnType<typeof createBodyMotion>|null>(null),weight=useRef(0);
 const [scene,setScene]=useState<Group|null>(null),vrm=useRef<VRM|null>(null),get=useThree(s=>s.get);
 const mouth=useMemo(()=>scene&&!vrm.current?bindAvatarMouth(scene,config.model==='legacy-profe'):null,[scene,config.model]);
 const lipSync=useAvatarLipSync(audio,Boolean(mouth)&&motion&&!inspect);
 const appliedMouth=useRef<typeof mouth>(null);
 useEffect(()=>{const controller=new AbortController();let disposed=false,loaded:Group|null=null;setScene(null);vrm.current=null;rig.current=null;native.current=null;weight.current=0;
  const dispose=(object:Group)=>{object.traverse((node:any)=>{node.geometry?.dispose();for(const material of Array.isArray(node.material)?node.material:node.material?[node.material]:[]){for(const value of Object.values(material))if((value as any)?.isTexture)(value as any).dispose();material.dispose();}});};
  (async()=>{const response=await fetch(url,{signal:controller.signal,cache:'no-store'});if(!response.ok)throw Error();const loader=new GLTFLoader();loader.register(parser=>new VRMLoaderPlugin(parser));const gltf=await loader.parseAsync(await response.arrayBuffer(),'');const runtime=gltf.userData.vrm as VRM|undefined;loaded=(runtime?.scene??gltf.scene) as Group;if(disposed){dispose(loaded);return;}if(runtime)VRMUtils.rotateVRM0(runtime);vrm.current=runtime??null;rig.current=createBodyMotion(loaded,runtime?.humanoid);
   if(config.model==='legacy-profe'&&!inspect){
    const target=loaded;
    const loadClips=async(files:string[])=>Promise.all(files.map(async(file)=>{const r=await fetch('/animations/'+file+'.glb',{signal:controller.signal});if(!r.ok)throw Error('Animación no disponible');const data=await new GLTFLoader().parseAsync(await r.arrayBuffer(),'');if(!data.animations[0])throw Error('Animación vacía');return professorClip(data.animations[0],target,file);}));
    const [idle,talking]=await Promise.all([loadClips(professorAnimationFiles.idle),loadClips(professorAnimationFiles.talking)]);
    if(disposed){dispose(target);return;}
    native.current=createProfessorAnimation(target,idle,talking);
   }
   const box=new Box3().setFromObject(loaded),size=box.getSize(new Vector3()),center=box.getCenter(new Vector3());if(!Number.isFinite(size.y)||size.y<=0||size.length()>100000)throw Error();loaded.position.sub(center);const normal=new Group();normal.add(loaded);const viewport=get().viewport.getCurrentViewport(get().camera,new Vector3());normal.scale.setScalar(inspect?Math.min(viewport.height*.85/size.y,viewport.width*.85/Math.max(size.x,.01)):config.framing==='full'?Math.min(2.6/size.y,1.5/Math.max(size.x,.01)):3.8/size.y);normal.position.y=!inspect&&config.framing==='portrait'?-.8:0;setScene(normal);
  })().catch(()=>{if(!disposed)onFailure();});return()=>{disposed=true;controller.abort();native.current?.dispose();native.current=null;rig.current?.restore();rig.current=null;vrm.current=null;if(loaded)dispose(loaded);};
 },[url,config.framing,inspect,get]);
 useFrame(({clock},delta)=>{
  const enabled=motion&&!inspect;
  weight.current=speechBlend(weight.current,speaking,delta,enabled);
  if(native.current)native.current.update(delta,speaking,enabled);
  else rig.current?.apply(clock.elapsedTime,weight.current,enabled);
  const m=avatarMotion(clock.elapsedTime,speaking,enabled);
  if(animated.current){
   animated.current.position.y=native.current?0:m.lift;
   animated.current.rotation.set(rig.current?.jointCount?0:m.nod*.3,native.current?0:m.turn,native.current?0:m.lean);
  }
  const signal=lipSync.current;
  if(mouth&&signal&&enabled&&speaking){
   signal.detector.update(delta*1000);
   mouth(signal.visemes);
   appliedMouth.current=mouth;
  }else if(appliedMouth.current){
   appliedMouth.current(null);
   appliedMouth.current=null;
  }
  const value=vrm.current;
  if(!value)return;
  try{
   value.expressionManager?.setValue('aa',m.mouth);
   value.expressionManager?.setValue('blink',m.blink);
   value.update(Math.min(delta,.05));
  }catch{vrm.current=null;onFailure();}
 });
 return <group ref={animated}>{scene?<primitive object={scene}/>:null}</group>;
}
class SceneBoundary extends React.Component<{children:React.ReactNode;onFailure:()=>void},{failed:boolean}>{state={failed:false};static getDerivedStateFromError(){return {failed:true};}componentDidCatch(){this.props.onFailure();}render(){return this.state.failed?null:this.props.children;}}

export default function AvatarCanvas({config:c,assetUrl,speaking,audio,onFailure:fail,inspect=false,motion=true}:{config:AvatarPresentation;assetUrl?:string;speaking:boolean;audio?:HTMLAudioElement|null;onFailure:()=>void;inspect?:boolean;motion?:boolean}){return (<SceneBoundary key={JSON.stringify(c)} onFailure={fail}><Canvas dpr={[1,1.5]} shadows={false} camera={{position:[0,0,4],fov:45}} gl={{antialias:true,alpha:true}} onCreated={({gl})=>{gl.domElement.addEventListener('webglcontextlost',fail,{once:true});}} fallback={null}><ambientLight intensity={1.8}/><directionalLight position={[2,4,4]} intensity={2}/><Suspense fallback={null}>{(c.model==='asset'&&assetUrl)||historicalAvatar(c.model)?<Imported url={(c.model==='asset'?assetUrl:historicalAvatar(c.model)?.url)!} speaking={speaking} audio={audio} config={c} onFailure={fail} inspect={inspect} motion={motion}/>:<Builtin config={c} speaking={speaking} motion={motion&&!inspect}/>}</Suspense>{inspect&&<OrbitControls enableDamping minDistance={.5} maxDistance={20}/>}</Canvas></SceneBoundary>);}
