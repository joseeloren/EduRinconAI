'use client';
import React,{useEffect,useRef,useState} from 'react';
import {ArcRotateCamera,Engine,HemisphericLight,Scene,SceneLoader,Vector3} from '@babylonjs/core';
import '@babylonjs/loaders/glTF';

export function BabylonAvatar({url,onFailure}:{url:string;onFailure:()=>void}){
 const canvasRef=useRef<HTMLCanvasElement>(null),[status,setStatus]=useState('Preparando Babylon.js…');
 useEffect(()=>{
  const canvas=canvasRef.current;if(!canvas)return;
  let live=true;let engine:Engine|undefined;let scene:Scene|undefined;
  try{
   engine=new Engine(canvas,true,{preserveDrawingBuffer:false,stencil:true});scene=new Scene(engine);scene.clearColor.set(0,0,0,0);
   const camera=new ArcRotateCamera('avatar-camera',-Math.PI/2,Math.PI/2.2,3,new Vector3(0,1,0),scene);camera.lowerRadiusLimit=1;camera.upperRadiusLimit=20;camera.wheelPrecision=45;camera.attachControl(canvas,true);
   new HemisphericLight('avatar-light',new Vector3(0,1,0),scene).intensity=1.5;
   const onLost:EventListener=(event)=>{event.preventDefault();onFailure();};canvas.addEventListener('webglcontextlost',onLost);
   SceneLoader.AppendAsync('',url,scene,undefined,'.glb').then(()=>{
    if(!live)return;
    const meshes=scene!.meshes.filter(mesh=>mesh.getTotalVertices()>0);
    if(!meshes.length)throw new Error('El GLB no contiene mallas visibles.');
    let min=new Vector3(Infinity,Infinity,Infinity),max=new Vector3(-Infinity,-Infinity,-Infinity);
    for(const mesh of meshes){mesh.computeWorldMatrix(true);const box=mesh.getBoundingInfo().boundingBox;min=Vector3.Minimize(min,box.minimumWorld);max=Vector3.Maximize(max,box.maximumWorld);}
    const center=min.add(max).scale(.5),size=max.subtract(min);camera.setTarget(center);camera.radius=Math.max(size.x,size.y,size.z)*1.8;
    scene!.animationGroups.forEach(group=>group.start(true));setStatus('Vista Babylon.js lista. Arrastra para girar y usa la rueda para acercar.');
   }).catch(()=>{if(live){setStatus('Babylon.js no pudo abrir este GLB. Puedes cambiar el motor a Three.js.');onFailure();}});
   engine.runRenderLoop(()=>scene?.render());
   const resize=()=>engine?.resize();window.addEventListener('resize',resize);
   return()=>{live=false;window.removeEventListener('resize',resize);canvas.removeEventListener('webglcontextlost',onLost);scene?.dispose();engine?.dispose();};
  }catch{setStatus('Babylon.js no está disponible en este navegador.');onFailure();return()=>{scene?.dispose();engine?.dispose();};}
 },[url,onFailure]);
 return <div className="relative h-full min-h-40 w-full"><canvas ref={canvasRef} aria-label="Previsualización 3D con Babylon.js" className="absolute inset-0 h-full w-full touch-none"/><p role="status" className="sr-only">{status}</p></div>;
}
