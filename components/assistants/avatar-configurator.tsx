'use client';
import {omniVoices,omniVoice,omniVoiceLabel} from '@/lib/tts/omni-catalogue';
import {VoicePreview} from './voice-preview';
import {PersonalVoiceLibrary} from './personal-voice-library';
import {personalVoiceId,type PersonalVoiceSummary} from '@/lib/tts/personal-config';
import React,{useEffect,useState,useRef,useId} from 'react';
import {defaultPresentation,type AvatarPresentation} from '@/lib/avatars/config';
import {CharacterStudio} from './character-studio';
import {VRoidImport} from './vroid-import';
import {vroidProvenance} from '@/lib/avatars/vroid-import';
import {ConfiguredAvatar} from '@/components/chat/configured-avatar';
import {localVoices,localVoice,localVoiceLabel} from '@/lib/tts/catalogue';
import {historicalAvatars,historicalAvatar} from '@/lib/avatars/catalogue';
type Asset={id:string;name:string;centreId:string|null;license:string;metadata:{triangles:number;format:string;importSource?:string}};
export function AvatarConfigurator({value,onChange,centreId,assistantId,versionId,voiceReadOnly=false,currentUserId}:{value:AvatarPresentation|null;onChange:(v:AvatarPresentation|null)=>void;centreId:string;assistantId?:string;versionId?:string|null;voiceReadOnly?:boolean;currentUserId?:string}){
 const [personalVoices,setPersonalVoices]=useState<PersonalVoiceSummary[]>([]);
 const voiceScope=useRef(centreId);voiceScope.current=centreId;
 const loadPersonal=async()=>{const requested=centreId;const response=await fetch('/api/personal-voices?'+new URLSearchParams({centreId:requested}));if(response.ok){const rows=await response.json();if(voiceScope.current===requested)setPersonalVoices(Array.isArray(rows)?rows:[]);}};
 useEffect(()=>{setPersonalVoices([]);let active=true;fetch('/api/personal-voices?'+new URLSearchParams({centreId})).then(r=>r.ok?r.json():[]).then(rows=>{if(active)setPersonalVoices(Array.isArray(rows)?rows:[]);}).catch(()=>{});return()=>{active=false;};},[centreId]);
 const personalOptions=personalVoices.filter(v=>!v.retiredAt).map(v=>({id:'personal:'+v.id,name:v.name,language:v.language}));
 const voiceOptions=[...omniVoices,...personalOptions];
 const [omniAvailable,setOmniAvailable]=useState(false),[avtrAvailable,setAvtrAvailable]=useState(false);
 useEffect(()=>{
  const abort=new AbortController();
  fetch('/api/voice',{signal:abort.signal}).then(r=>r.ok?r.json():null).then(data=>{
   setOmniAvailable(Boolean(data?.providers?.find((p:any)=>p.id==='omnivoice')?.available));
   setAvtrAvailable(data?.avtrAvailable===true);
  }).catch(()=>{});
  return()=>abort.abort();
 },[]);
 const [voices,setVoices]=useState<SpeechSynthesisVoice[]>([]);
 useEffect(()=>{const load=()=>setVoices(window.speechSynthesis?.getVoices()??[]);load();window.speechSynthesis?.addEventListener('voiceschanged',load);return()=>window.speechSynthesis?.removeEventListener('voiceschanged',load);},[]);
 const [assets,setAssets]=useState<Asset[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(false),[file,setFile]=useState<File|null>(null),[license,setLicense]=useState(''),[provenance,setProvenance]=useState(''),[confirmed,setConfirmed]=useState(false);
 const [importSource,setImportSource]=useState<'generic'|'vroid-studio'>('generic');
 const fileInput=useRef<HTMLInputElement>(null),provenanceInput=useRef<HTMLInputElement>(null),licenseInput=useRef<HTMLInputElement>(null),rightsInput=useRef<HTMLInputElement>(null),requirementsId=useId();
 const missing=[...provenance.trim().length<8?['Completa la procedencia (mínimo 8 caracteres).']:[],...license.trim().length<3?['Indica la licencia o tu autoría y el permiso de uso (mínimo 3 caracteres).']:[],...!confirmed?['Marca la confirmación de que puedes usar y mostrar este modelo en el centro.']:[]];
 useEffect(()=>{setFile(null);setLicense('');setProvenance('');setConfirmed(false);setImportSource('generic');setError('');},[centreId]);
 const load=async()=>{const r=await fetch('/api/teacher-avatars');if(!r.ok)throw Error('No se pudo cargar el catálogo privado.');setAssets(await r.json());};useEffect(()=>{load().catch(e=>setError(e.message));},[]);
 const set=(part:Partial<AvatarPresentation>)=>onChange({...value??defaultPresentation,...part});
 const upload=async()=>{if(!file||busy)return;if(missing.length){setError('Para añadir el avatar: '+missing.join(' '));(provenance.trim().length<8?provenanceInput:license.trim().length<3?licenseInput:rightsInput).current?.focus();return;}const requested=centreId;setError('');setBusy(true);try{const data=new FormData();data.set('file',file);data.set('name',file.name);data.set('centreId',centreId);data.set('provenance',provenance);data.set('license',license);data.set('confirmed',String(confirmed));data.set('importSource',importSource);const r=await fetch('/api/upload/avatar',{method:'POST',body:data});const body=await r.json();if(!r.ok)throw Error(body.error);await load();if(voiceScope.current===requested){set({model:'asset',assetId:body.id,expression:'neutral',gesture:'none'});setFile(null);setConfirmed(false);}}catch(e){setError(e instanceof Error?e.message:'No se pudo guardar el modelo.');}finally{setBusy(false);}};
 const selected=assets.find(a=>a.id===value?.assetId);
 const portrait=value?.model==='avtr-1';
 const imported=portrait||value?.model==='asset'||Boolean(value&&historicalAvatar(value.model));
 const chooseModel=(id:string)=>{
  if(id==='avtr-1'){
   set({model:'avtr-1',assetId:null,renderer:'three',framing:'portrait',expression:'neutral',gesture:'none',glasses:false,
    ...(value?.voiceSource==='browser'?{voiceSource:'piper',voiceId:localVoice()!.id,voiceName:undefined}:{})});
   return;
  }
  if(id.startsWith('asset:'))set({model:'asset',assetId:id.slice(6),renderer:'three',expression:'neutral',gesture:'none'});
  else set({model:id as AvatarPresentation['model'],assetId:null,renderer:'three',glasses:false,...historicalAvatar(id)?{expression:'neutral',gesture:'none'}:{}});
 };
 const url=value?.assetId?'/api/avatar-assets/'+value.assetId+(!selected&&assistantId&&versionId?'?'+new URLSearchParams({assistantId,versionId}):''):undefined;
 const select=(label:string,current:string,values:{id:string;label:string;disabled?:boolean}[],change:(v:string)=>void,disabled=false)=><label className="flex flex-col gap-1 text-sm">{label}<select className="rounded border bg-background px-2 py-2" value={current} onChange={e=>change(e.target.value)} disabled={disabled}>{values.map(v=><option disabled={v.disabled} value={v.id} key={v.id}>{v.label}</option>)}</select></label>;
 return <fieldset className="border rounded-xl p-4 space-y-4"><legend className="px-2 font-semibold">Avatar y voz de esta versión</legend>
  {!value?<><p className="text-sm">Se conserva la referencia histórica del avatar. No se cargarán automáticamente recursos sin revisión.</p><button type="button" className="rounded border p-2" onClick={()=>onChange({...defaultPresentation})}>Configurar avatar de esta versión</button></>:<>
  <div className="grid gap-3 sm:grid-cols-2">
   {select('Modelo',value.model==='asset'?'asset:'+value.assetId:value.model,[{id:'mentor',label:'Docente geométrico'},{id:'robot',label:'Robot geométrico'},{id:'none',label:'Sin avatar'},...avtrAvailable||portrait?[{id:'avtr-1',label:avtrAvailable?'AVTR-1 · Retrato animado':'AVTR-1 · Servicio no disponible',disabled:!avtrAvailable||voiceReadOnly&&value.voiceSource==='browser'}]:[],...historicalAvatars.map(a=>({id:a.id,label:'Catálogo anterior · '+a.label})),...assets.filter(a=>a.centreId===(centreId||null)).map(a=>({id:'asset:'+a.id,label:(a.metadata?.importSource==='vroid-studio'?'VRoid Studio · ':'')+a.name})),...value.model==='asset'&&!selected?[{id:'asset:'+value.assetId,label:'Modelo de la versión anterior'}]:[]],chooseModel)}
   {value.model==='asset'&&selected?.metadata.format==='glb'&&select('Motor 3D',value.renderer??'three',[{id:'three',label:'Three.js · completo'},{id:'babylon',label:'Babylon.js · alternativo'}],v=>set({renderer:v as 'three'|'babylon'}))}
   {select('Fondo',value.background,[{id:'light',label:'Claro'},{id:'blue',label:'Azul'},{id:'dark',label:'Oscuro'}],v=>set({background:v as any}),portrait)}
   {select('Encuadre',value.framing,[{id:'portrait',label:'Retrato'},{id:'full',label:'Cuerpo completo'}],v=>set({framing:v as any}),portrait)}
   {select('Color del catálogo',value.color,[{id:'blue',label:'Azul'},{id:'green',label:'Verde'},{id:'purple',label:'Violeta'},{id:'orange',label:'Naranja'}],v=>set({color:v as any}),imported)}
   {select('Tono de piel',value.skin,[{id:'light',label:'Claro'},{id:'medium',label:'Medio'},{id:'dark',label:'Oscuro'}],v=>set({skin:v as any}),value.model!=='mentor')}
   {select('Expresión del catálogo',value.expression,[{id:'neutral',label:'Neutral'},{id:'smile',label:'Sonrisa'}],v=>set({expression:v as any}),imported)}
   <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={value.glasses} disabled={value.model!=='mentor'} onChange={e=>set({glasses:e.target.checked})}/>Gafas del docente geométrico</label>
   {select('Pelo geométrico',value.geometricHair??'none',[{id:'none',label:'Sin pelo'},{id:'short',label:'Corto'},{id:'curly',label:'Rizado'},{id:'crest',label:'Cresta'}],v=>set({geometricHair:v as AvatarPresentation['geometricHair']}),value.model!=='mentor')}
   {select('Ropa geométrica',value.geometricOutfit??'shirt',[{id:'shirt',label:'Camiseta'},{id:'jacket',label:'Chaqueta'},{id:'hoodie',label:'Sudadera'}],v=>set({geometricOutfit:v as AvatarPresentation['geometricOutfit']}),!['mentor','robot'].includes(value.model))}
   {select('Accesorio geométrico',value.geometricAccessory??'none',[{id:'none',label:'Ninguno'},{id:'headphones',label:'Auriculares'},{id:'cap',label:'Gorra'}],v=>set({geometricAccessory:v as AvatarPresentation['geometricAccessory']}),!['mentor','robot'].includes(value.model))}
   {!voiceReadOnly&&<>{select('Fuente de voz',value.voiceSource,[{id:'browser',label:'Navegador',disabled:portrait},{id:'piper',label:'Piper local · español e inglés'},{id:'omnivoice',label:omniAvailable?'OmniVoice local · experimental':'OmniVoice local · no preparado',disabled:!omniAvailable}],v=>set({voiceSource:v as any,voiceId:v==='omnivoice'?omniVoices[0].id:'',voiceName:undefined}))}
   {value.voiceSource==='omnivoice'?select('Voz OmniVoice',value.voiceId,[...voiceOptions.map(v=>({id:v.id,label:omniVoiceLabel(v)})),...(personalVoiceId(value.voiceId)&&!personalOptions.some(v=>v.id===value.voiceId)?[{id:value.voiceId,label:(value.voiceName??'Voz personal')+' · guardada, no seleccionable',disabled:true}]:[])],v=>set({voiceId:v,voiceName:personalOptions.find(p=>p.id===v)?.name})):value.voiceSource==='browser'?select('Voz del navegador',value.voiceId,[{id:'',label:'Automática según idioma'},...voices.map(v=>({id:v.voiceURI,label:v.name+' ('+v.lang+')'})),...(value.voiceId&&!voices.some(v=>v.voiceURI===value.voiceId)?[{id:value.voiceId,label:'Voz guardada no disponible aquí; se usará automática'}]:[])],v=>set({voiceId:v})):select('Voz local',localVoice(value.voiceId)?.id??localVoice()!.id,localVoices.map(v=>({id:v.id,label:localVoiceLabel(v)})),v=>set({voiceId:v}))}
   {select('Velocidad inicial',String(value.voiceRate),[.75,1,1.25,1.5].map(n=>({id:String(n),label:n+'×'})),v=>set({voiceRate:Number(v)}))}</>}
  </div>
  {!voiceReadOnly&&<VoicePreview source={value.voiceSource} voiceId={value.voiceId} rate={value.voiceRate} centreId={centreId}/>}
  {voiceReadOnly&&<p className="text-sm">Voz del asistente: {value.voiceSource==='omnivoice'?omniVoice(value.voiceId)?omniVoiceLabel(omniVoice(value.voiceId)!):value.voiceName??'OmniVoice':value.voiceSource==='piper'?localVoiceLabel(localVoice(value.voiceId)??localVoice()!):value.voiceId||'Navegador · automática según idioma'}. La voz pertenece a esta versión.</p>}
  {value.voiceSource==='omnivoice'&&<p className="text-xs">OmniVoice · pesos CC BY-NC, uso no comercial; código Apache 2.0. Perfiles sintéticos y referencias privadas de tu propia voz. El timbre puede variar entre fragmentos; requieren revisión de pronunciación y calidad.</p>}
  {value.voiceSource==='piper'&&<p className="text-xs">{(localVoice(value.voiceId)??localVoice())!.attribution} · {(localVoice(value.voiceId)??localVoice())!.license}. La voz debe estar instalada en el servidor.</p>}
  <p className="text-sm text-muted-foreground">{portrait?'AVTR-1 usa el retrato preparado por la administración. El retrato se mueve en reposo y habla al llegar la respuesta. El alumno puede pasar a reproducción bajo demanda.':'Los modelos 3D conservan sus materiales y se animan también en pantallas pequeñas. Requieren WebGL.'} Guardar crea una versión nueva. En el chat puedes ajustar la reproducción.</p>
  <p className="text-sm">Las opciones «Catálogo anterior» recuperan los ocho modelos originales de la aplicación con su geometría original. El movimiento de reposo y habla se activa automáticamente, con gestos de torso, cabeza y brazos cuando hay articulaciones compatibles, conservando los archivos originales. Guardar conserva la elección en una nueva versión. Los archivos personales antiguos aparecen en el catálogo privado del responsable una vez incorporados desde la revisión administrativa, con su centro y permiso de uso.</p>
  <div className="h-80 max-w-sm mx-auto"><ConfiguredAvatar key={JSON.stringify(value)} config={value} assetUrl={url}/></div>
  </>}
  {!voiceReadOnly&&<PersonalVoiceLibrary centreId={centreId} onChange={()=>{void loadPersonal();}}/>}
  <CharacterStudio scope={[currentUserId??'session',centreId||'admin',assistantId??'new'].join(':')} onExport={(file,credits)=>{setFile(file);setError('');setConfirmed(false);setImportSource('generic');setLicense(credits?.license??'');setProvenance(credits?.provenance??'');}}/>
  <VRoidImport key={centreId} onPrepare={(file,summary)=>{setFile(file);setError('');setConfirmed(false);setImportSource('vroid-studio');setProvenance(vroidProvenance(summary));setLicense('');}}/>
  {file&&<p role="status" className="text-sm">Archivo preparado: {file.name}. Abre «Añadir un modelo GLB/VRM privado» y completa procedencia y licencia antes de guardar.</p>}
  <details key={file?'prepared':'empty'} open={Boolean(file)} className="border rounded p-3"><summary className="cursor-pointer font-medium">Añadir un modelo GLB/VRM privado</summary><div className="space-y-3 pt-3 text-sm">
   <p>VRM: hasta 50 MiB, 300.000 triángulos y 64 imágenes de textura de hasta 4096×4096 (aproximadamente 67 millones de píxeles en total). GLB: hasta 10 MiB, 100.000 triángulos y 16 imágenes de hasta 2048×2048 (16 millones de píxeles en total). Sin recursos externos o compresión Draco/KTX. Indica centro, procedencia y licencia; cada modelo conserva su propia licencia. La confirmación no sustituye una revisión jurídica de sus permisos.</p>
   {file&&importSource==='vroid-studio'&&<p className="rounded border p-2">VRoid Studio · copia VRM original preparada. Completa la licencia de este modelo; tras validar podrás revisar su aspecto y movimiento antes de guardar el asistente.</p>}
   {file&&<p className="rounded bg-muted p-2" role="status">Archivo listo para validar: <strong>{file.name}</strong> · {(file.size/1048576).toFixed(2)} MiB. No necesitas seleccionarlo de nuevo.</p>}
   <input ref={fileInput} aria-label="Archivo" className="hidden" type="file" accept=".glb,.vrm" onChange={e=>{const next=e.target.files?.[0];if(!next)return;setFile(next);setImportSource('generic');setConfirmed(false);setLicense('');setProvenance('');setError('');e.target.value='';}}/>
   <button type="button" className="border rounded px-3 py-2" disabled={busy} onClick={()=>fileInput.current?.click()}>{file?'Cambiar archivo':'Seleccionar archivo'}</button>
   <label className="block">Procedencia<input ref={provenanceInput} aria-required={Boolean(file)} className="block w-full border rounded p-2 bg-background" value={provenance} onChange={e=>{setProvenance(e.target.value);setError('');}} maxLength={1000}/></label>
   <label className="block">Licencia y atribución<input ref={licenseInput} aria-required={Boolean(file)} className="block w-full border rounded p-2 bg-background" placeholder="Indica tu autoría y permiso de uso, o la licencia y los créditos del modelo" value={license} onChange={e=>{setLicense(e.target.value);setError('');}} maxLength={500}/></label>
   <label className="flex gap-2"><input ref={rightsInput} type="checkbox" checked={confirmed} onChange={e=>{setConfirmed(e.target.checked);setError('');}}/>Confirmo que puedo usar y mostrar este modelo y sus texturas a los usuarios autorizados del centro.</label>
   <div id={requirementsId} role="status" className="text-sm">{!file?<p>Selecciona un archivo o prepáralo desde VRoid Studio o CharacterStudio para continuar.</p>:missing.length?<><p className="font-medium">Antes de añadir el avatar:</p><ul className="list-disc pl-5">{missing.map(item=><li key={item}>{item}</li>)}</ul></>:<p>Datos completos. Pulsa Validar y añadir para comprobar y guardar el modelo.</p>}</div>
   <button type="button" className="border rounded px-3 py-2" aria-describedby={requirementsId} disabled={!file||busy} onClick={upload}>{busy?'Validando y guardando…':'Validar y añadir'}</button>
   {assets.filter(a=>a.centreId===(centreId||null)).map(a=><div key={a.id} className="flex flex-wrap justify-between gap-2 border-t pt-2"><span>{a.name} · {a.metadata.format} · {a.metadata.triangles} triángulos</span><button type="button" className="underline" onClick={async()=>{const r=await fetch('/api/teacher-avatars/'+a.id,{method:'DELETE'});if(r.ok)await load();else setError('No se pudo retirar el modelo.');}}>Retirar del catálogo</button></div>)}
   <p>Retirar conserva los bytes y las versiones que ya lo utilizan. No se borran evidencias históricas.</p>
  </div></details>
  {error&&<p role="alert" className="text-destructive text-sm">{error}</p>}
 </fieldset>;
}
