'use client';
import React,{useEffect,useRef,useState} from 'react';
import {Canvas,useFrame} from '@react-three/fiber';
import {OrbitControls} from '@react-three/drei';
import {GLTFLoader,type GLTF} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js';
import {Group,Mesh,Texture} from 'three';
import {humanAssets,humanHair,humanFaces,humanFiles,humanCredits,humanRecipeSchema,initialHumanRecipe,type HumanRecipe} from '@/lib/avatars/human-catalogue';
import {composeHuman} from '@/lib/avatars/human-compose';
import {disposeStudioAvatar} from '@/lib/avatars/studio-compose';
import {createBodyMotion} from '@/lib/avatars/body-motion';
import {compactAvatar} from '@/lib/avatars/compact';
function HumanPreview({model,talking}:{model:Group;talking:boolean}){
 const motion=useRef<ReturnType<typeof createBodyMotion>|null>(null);
 useEffect(()=>{motion.current=createBodyMotion(model);return()=>motion.current?.restore();},[model]);
 useFrame(({clock})=>motion.current?.apply(clock.elapsedTime,talking?1:0,true));
 return <primitive object={model} position={[0,-.85,0]}/>;
}
class HumanPreviewBoundary extends React.Component<{children:React.ReactNode},{failed:boolean}>{state={failed:false};static getDerivedStateFromError(){return {failed:true};}render(){return this.state.failed?<p role="alert">No se pudo iniciar el visor. Necesitas un navegador con WebGL.</p>:this.props.children;}}
export default function HumanBuilder({scope,onExport}:{scope:string;onExport:(file:File,credits:ReturnType<typeof humanCredits>)=>Promise<void>}){
 const [recipe,setRecipe]=useState(initialHumanRecipe),[model,setModel]=useState<Group|null>(null),[busy,setBusy]=useState(true),[notice,setNotice]=useState(''),[name,setName]=useState('Mi avatar humano'),[portrait,setPortrait]=useState(true),[talking,setTalking]=useState(false);
 const cache=useRef(new Map<string,GLTF>()),joints=useRef<Parameters<typeof composeHuman>[1]|null>(null),current=useRef<Group|null>(null),turn=useRef(0),alive=useRef(true);
 const read=async(file:string,signal:AbortSignal)=>{
  const expected=humanAssets.files[file as keyof typeof humanAssets.files];if(!expected)throw Error('Recurso humano no permitido.');
  const response=await fetch('/character-studio/humans/'+file,{signal,cache:'no-store'});if(!response.ok)throw Error('No se pudo cargar el catálogo humano. Comprueba tu sesión.');
  const bytes=await response.arrayBuffer();if(bytes.byteLength!==expected.bytes)throw Error('Recurso incompleto. Vuelve a abrir el editor.');
  const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(n=>n.toString(16).padStart(2,'0')).join('');if(hash!==expected.sha256)throw Error('La huella del recurso no coincide.');return bytes;
 };
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;turn.current++;if(current.current)disposeStudioAvatar(current.current);const textures=new Set<Texture>();cache.current.forEach(gltf=>{gltf.scene.traverse(node=>{if(!(node as Mesh).isMesh)return;const mesh=node as Mesh;for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material])for(const value of Object.values(material))if(value instanceof Texture)textures.add(value);});disposeStudioAvatar(gltf.scene);});textures.forEach(texture=>texture.dispose());cache.current.clear();};},[]);
 useEffect(()=>{const controller=new AbortController(),generation=++turn.current;let cancelled=false;setBusy(true);setNotice('');
  void (async()=>{
   if(!joints.current)joints.current=JSON.parse(new TextDecoder().decode(await read('base_body.joints.json',controller.signal)));
   for(const file of humanFiles(recipe)){if(cache.current.has(file))continue;const data=await read(file,controller.signal),gltf=await new GLTFLoader().parseAsync(data,'');if(cancelled){disposeStudioAvatar(gltf.scene);return;}cache.current.set(file,gltf);}
   if(cancelled)return;const next=composeHuman(cache.current,joints.current!,recipe),previous=current.current;current.current=next;setModel(next);if(previous)disposeStudioAvatar(previous);
  })().catch(error=>{if(!cancelled)setNotice(error instanceof Error?error.message:'No se pudo preparar el humano.');}).finally(()=>{if(!cancelled&&turn.current===generation)setBusy(false);});
  return()=>{cancelled=true;controller.abort();};
 },[recipe]);
 const change=(values:Partial<HumanRecipe>)=>setRecipe(previous=>({...previous,...values}));
 const save=async()=>{if(busy||!joints.current)return;setBusy(true);setNotice('');const generation=++turn.current;try{const output=composeHuman(cache.current,joints.current,recipe,true);let buffer;try{buffer=await new GLTFExporter().parseAsync(output,{binary:true,onlyVisible:true,maxTextureSize:2048});}finally{disposeStudioAvatar(output);}if(!(buffer instanceof ArrayBuffer))throw Error('Exportación no válida.');const bytes=compactAvatar(new Uint8Array(buffer),true);if(bytes.length>10*1024*1024)throw Error('La combinación supera 10 MiB. Prueba otro peinado.');if(alive.current&&turn.current===generation)await onExport(new File([new Uint8Array(bytes)],(name.trim().replace(/[^\p{L}\p{N} _-]/gu,'').slice(0,80)||'Avatar humano')+'.glb',{type:'model/gltf-binary'}),humanCredits());}catch(error){if(alive.current)setNotice(error instanceof Error?error.message:'No se pudo exportar.');}finally{if(alive.current)setBusy(false);}};
 const draft='mentoria.human.'+scope;
 return <div className="grid min-h-0 flex-1 gap-4 overflow-auto lg:grid-cols-[22rem_1fr] lg:grid-rows-[minmax(0,1fr)] lg:overflow-hidden">
  <div className="min-h-0 space-y-4 overflow-y-auto p-2">
   <p className="text-sm">Anatomía humana detallada, piel y ojos con texturas. Ocho peinados, prendas completas y rasgos faciales ajustables. El GLB incluye formas de boca para sincronizar la voz en el chat.</p>
   <label className="block text-sm">Nombre del avatar<input className="mt-1 w-full rounded border bg-background p-2" value={name} onChange={e=>setName(e.target.value)} maxLength={80}/></label>
   <label className="block text-sm">Cuerpo humano<select className="mt-1 w-full rounded border bg-background p-2" value={recipe.sex} onChange={e=>change({sex:e.target.value as HumanRecipe['sex']})}><option value="male">Masculino adulto</option><option value="female">Femenino adulto</option></select></label>
   <fieldset className="space-y-3"><legend className="text-sm font-medium">Rasgos de la cara</legend>{humanFaces.map(([key,label])=><label key={key} className="block text-sm">{label}<input className="block w-full" type="range" min="-.5" max=".5" step=".05" value={recipe[key]} onChange={e=>change({[key]:Number(e.target.value)})}/></label>)}</fieldset>
   <label className="block text-sm">Peinado humano<select className="mt-1 w-full rounded border bg-background p-2" value={recipe.hair} onChange={e=>change({hair:e.target.value as HumanRecipe['hair']})}><option value="none">Sin pelo</option>{humanHair.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
   <label className="block text-sm">Prenda superior humana<select className="mt-1 w-full rounded border bg-background p-2" value={recipe.top} onChange={e=>{const top=e.target.value as HumanRecipe['top'];change({top,...(['dress','hoodie'].includes(top)?{outerwear:'none' as const}:{})});}}><option value="tshirt">Camiseta</option><option value="shirt">Camisa de manga larga</option><option value="hoodie">Sudadera con capucha</option><option value="dress">Vestido completo</option></select></label>
   <label className="block text-sm">Prenda inferior humana<select disabled={recipe.top==='dress'} className="mt-1 w-full rounded border bg-background p-2" value={recipe.bottom} onChange={e=>change({bottom:e.target.value as HumanRecipe['bottom']})}><option value="jeans">Vaquero</option><option value="shorts">Pantalón corto</option><option value="skirt">Falda</option></select></label>
   {recipe.top==='dress'&&<p className="text-xs">El vestido sustituye la prenda superior e inferior.</p>}
   <label className="block text-sm">Abrigo humano<select disabled={['dress','hoodie'].includes(recipe.top)} className="mt-1 w-full rounded border bg-background p-2" value={recipe.outerwear} onChange={e=>change({outerwear:e.target.value as HumanRecipe['outerwear']})}><option value="none">Sin abrigo</option><option value="jacket">Chaqueta</option><option value="trenchcoat">Gabardina</option></select></label>
   <p className="text-xs">Chaqueta y gabardina sobre camiseta o camisa. Las zonas cubiertas se ocultan al componer las capas; revisa el ajuste en movimiento.</p>
   <label className="block text-sm">Calzado humano<select className="mt-1 w-full rounded border bg-background p-2" value={recipe.footwear} onChange={e=>change({footwear:e.target.value as HumanRecipe['footwear']})}><option value="shoes">Zapatos</option><option value="boots">Botas</option></select></label>
   <div className="grid grid-cols-3 gap-2">{(['skin','hairColor','eyeColor','topColor','bottomColor','shoeColor','outerwearColor'] as const).map((key,index)=><label key={key} className="text-sm">{['Piel humana','Pelo humano','Ojos','Ropa superior','Prenda inferior','Calzado','Abrigo'][index]}<input type="color" value={recipe[key]} className="block h-9 w-full" onChange={e=>change({[key]:e.target.value})}/></label>)}</div>
   <fieldset className="space-y-2"><legend className="text-sm font-medium">Accesorios humanos</legend>
    <label className="flex gap-2 text-sm"><input type="checkbox" checked={recipe.glasses} onChange={e=>change({glasses:e.target.checked})}/>Gafas humanas</label>
    {recipe.glasses&&<label className="block text-sm">Forma de gafas humanas<select className="mt-1 w-full rounded border bg-background p-2" value={recipe.glassesStyle} onChange={e=>change({glassesStyle:e.target.value as HumanRecipe['glassesStyle']})}><option value="round">Redondas</option><option value="square">Rectangulares</option></select></label>}
    <label className="flex gap-2 text-sm"><input type="checkbox" checked={recipe.earrings} onChange={e=>change({earrings:e.target.checked})}/>Pendientes humanos de aro</label>
    <label className="flex gap-2 text-sm"><input type="checkbox" checked={recipe.headphones} onChange={e=>change({headphones:e.target.checked})}/>Auriculares humanos de diadema</label>
    <div className="grid grid-cols-3 gap-2">{(['glassesColor','earringsColor','headphonesColor'] as const).map((key,index)=><label key={key} className="text-sm">{['Color de gafas','Color de pendientes','Color de auriculares'][index]}<input type="color" className="block h-9 w-full" value={recipe[key]} onChange={e=>change({[key]:e.target.value})}/></label>)}</div>
    <p className="text-xs">Los accesorios siguen la cabeza al moverse y se incluyen en la copia exportada. Gira para revisar el ajuste con tu pelo y rasgos; los auriculares son un accesorio visual y no cambian la voz.</p>
   </fieldset>
   <div className="flex flex-wrap gap-2"><button type="button" className="rounded border px-3 py-2" onClick={()=>setRecipe(initialHumanRecipe())}>Restablecer humano</button><button type="button" className="rounded border px-3 py-2" onClick={()=>{try{localStorage.setItem(draft,JSON.stringify(recipe));setNotice('Borrador humano guardado en este navegador.');}catch{setNotice('No se pudo guardar el borrador.');}}}>Guardar borrador humano</button><button type="button" className="rounded border px-3 py-2" onClick={()=>{try{setRecipe(humanRecipeSchema.parse(JSON.parse(localStorage.getItem(draft)||'null')));}catch{setNotice('No hay borrador humano compatible para este usuario y centro.');}}}>Recuperar borrador humano</button></div>
   <details className="text-xs"><summary>Créditos del humano</summary><p>{humanCredits().license}</p><a className="underline" href={humanAssets.source+'/blob/'+humanAssets.revision+'/LICENSE-NOTES.md'} target="_blank" rel="noreferrer">Licencias y procedencia de los recursos</a></details>
  </div>
  <div className="flex min-h-[28rem] flex-col gap-3 rounded-xl bg-slate-100 p-3 text-slate-900 lg:min-h-0">
   <div className="flex flex-wrap gap-2"><button type="button" aria-pressed={portrait} className="rounded border bg-white px-3 py-1" onClick={()=>setPortrait(true)}>Cara humana</button><button type="button" aria-pressed={!portrait} className="rounded border bg-white px-3 py-1" onClick={()=>setPortrait(false)}>Cuerpo humano completo</button></div>
   <div className="min-h-[14rem] flex-1 overflow-hidden rounded-xl bg-gradient-to-b from-slate-200 to-white lg:min-h-0"><HumanPreviewBoundary><Canvas key={portrait?'portrait':'body'} camera={{position:portrait?[0,.69,1.05]:[0,.1,3.05],fov:portrait?32:40}} dpr={[1,2]}><hemisphereLight args={['#e9f2ff','#75695d',1.5]}/><directionalLight position={[3,4,4]} intensity={2}/><directionalLight position={[-3,2,-2]} intensity={1}/>{model&&<HumanPreview model={model} talking={talking}/>}<OrbitControls target={portrait?[0,.67,0]:[0,0,0]} minDistance={portrait?.5:1.5} maxDistance={5}/></Canvas></HumanPreviewBoundary></div>
   <label className="flex gap-2 text-sm"><input type="checkbox" checked={talking} onChange={e=>setTalking(e.target.checked)}/>Probar gestos del humano al hablar</label>
   <p role="status" className="text-sm">{busy?'Preparando humano detallado…':notice||'Humano listo. Gira y amplía para revisar cara, pelo y ropa.'}</p>
   <button type="button" disabled={busy||!model||!name.trim()} className="rounded bg-blue-600 px-4 py-3 font-medium text-white disabled:opacity-50" onClick={save}>Crear y usar este avatar</button>
   <p className="text-xs">Recursos CC0 locales con texturas, esqueleto y decenas de miles de triángulos. Se exporta una copia con los rasgos fijados; después valida y guarda la ficha. Revisa el ajuste de las prendas antes de publicar. No reproduce la identidad de una persona ni genera caras desde fotos.</p>
  </div>
 </div>;
}
