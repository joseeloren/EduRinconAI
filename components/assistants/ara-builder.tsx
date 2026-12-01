'use client';
import React,{useEffect,useState} from 'react';
import {Canvas,useFrame} from '@react-three/fiber';
import {OrbitControls} from '@react-three/drei';
import * as THREE from 'three';
import {createCharacter,PRESET_NAMES,ANIMATIONS,type AraCharacter} from 'ara3d';

function CharacterModel({character}:{character:AraCharacter}){
 const mixer=React.useMemo(()=>new THREE.AnimationMixer(character.scene),[character]);
 useEffect(()=>{const clip=character.animations[0];if(clip)mixer.clipAction(clip).play();return()=>{mixer.stopAllAction();};},[character,mixer]);
 useFrame((_,delta)=>{mixer.update(delta);character.update(delta);});
 return <primitive object={character.scene}/>;
}

export function AraBuilder({onExport}:{onExport:(file:File)=>void|Promise<void>}){
 const [preset,setPreset]=useState(PRESET_NAMES[0]??'The Soldier');
 const [animation,setAnimation]=useState('idle');
 const [top,setTop]=useState('#315a78');
 const [bottom,setBottom]=useState('#30343b');
 const [character,setCharacter]=useState<AraCharacter|null>(null);
 const [busy,setBusy]=useState(false),[notice,setNotice]=useState('Preparando generador…');
 useEffect(()=>{let active=true;setBusy(true);setCharacter(null);setNotice('Construyendo personaje 3D en este navegador…');
  createCharacter(preset,{animations:[animation],detail:'low',colors:{top,bottom},onProgress:(label)=>{if(active)setNotice(label);}}).then(value=>{if(active){setCharacter(value);setNotice('Personaje listo. Gira la vista para revisarlo.');}else value.dispose();}).catch(error=>{if(active)setNotice(error instanceof Error?`No se pudo crear el personaje: ${error.message}`:'No se pudo crear el personaje. Comprueba la conexión e inténtalo de nuevo.');}).finally(()=>{if(active)setBusy(false);});
  return()=>{active=false;};
 },[preset,animation,top,bottom]);
 useEffect(()=>()=>{character?.dispose();},[character]);
 const exportCharacter=()=>{if(!character)return;const bytes=character.glb;const blob=new Blob([bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength) as ArrayBuffer],{type:'model/gltf-binary'});void onExport(new File([blob],`${preset.toLowerCase().replace(/[^a-z0-9]+/g,'-')||'personaje'}-ara.glb`,{type:'model/gltf-binary'}));};
 return <div className="grid min-h-0 flex-1 gap-3 overflow-auto lg:grid-cols-[20rem_1fr]">
  <div className="space-y-3 overflow-auto rounded border p-3">
   <label className="block text-sm">Personaje<select className="mt-1 w-full rounded border bg-background p-2" value={preset} onChange={e=>setPreset(e.target.value)}>{PRESET_NAMES.map(name=><option key={name}>{name}</option>)}</select></label>
   <label className="block text-sm">Animación de vista y exportación<select className="mt-1 w-full rounded border bg-background p-2" value={animation} onChange={e=>setAnimation(e.target.value)}>{ANIMATIONS.filter(x=>x.loop).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
   <div className="grid grid-cols-2 gap-3"><label className="text-sm">Color superior<input className="mt-1 block h-10 w-full" type="color" value={top} onChange={e=>setTop(e.target.value)}/></label><label className="text-sm">Color inferior<input className="mt-1 block h-10 w-full" type="color" value={bottom} onChange={e=>setBottom(e.target.value)}/></label></div>
   <p role="status" className="text-sm">{notice}</p>
   <button type="button" disabled={!character||busy} onClick={exportCharacter} className="rounded bg-blue-600 px-4 py-3 font-medium text-white disabled:opacity-50">Crear y usar este avatar</button>
   <p className="text-xs">Ara genera el modelo en el navegador y lo guarda automáticamente en esta ficha. Se exporta una animación y detalle bajo. La generación puede tardar según la conexión y el dispositivo.</p>
  </div>
  <div className="min-h-[24rem] overflow-hidden rounded-xl bg-gradient-to-b from-slate-200 to-white"><Canvas camera={{position:[0,1.05,3],fov:36}} dpr={[1,1.5]}><hemisphereLight args={['#e9f2ff','#75695d',1.5]}/><directionalLight position={[3,4,4]} intensity={2}/><directionalLight position={[-3,2,-2]} intensity={1}/>{character&&<CharacterModel character={character}/>}<OrbitControls target={[0,.9,0]} minDistance={1.4} maxDistance={5}/></Canvas></div>
 </div>;
}
