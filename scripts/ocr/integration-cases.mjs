import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spawn} from 'node:child_process';
import {createHash,randomUUID} from 'node:crypto';
import sharp from 'sharp';
import {imageFixture,scannedPdfFixture,diagramFixture} from './fixtures.mjs';
export async function imageCases({sql,req,ask,configure,environment,check,ids,a,ra,disabled,visual,observed,login}){
 const image=await imageFixture(),hash=b=>createHash('sha256').update(b).digest('hex'),attachment=b=>({name:'capture.png',contentType:'image/png',url:'data:image/png;base64,'+b.toString('base64')});
 const png=attachment(image),countImages=async()=>(await sql`SELECT count(*)::int n FROM chat_images`)[0].n;
 await configure({capacity:2,runTimeoutMs:60000,maxWaitMs:60000,maxInputChars:24000});
 check('OCR: versión sin capacidad rechaza imágenes',(await ask('student_0',{asst:disabled,images:[png]}).promise).status===400);
 check('OCR: URL remota rechazada sin descarga',(await ask('student_0',{images:[{url:'http://127.0.0.1/private',contentType:'image/png'}]}).promise).status===400);
 check('OCR: SVG y MIME falsificado rechazados',(await ask('student_0',{images:[attachment(Buffer.from('<svg/>'))]}).promise).status===400);
 check('OCR: máximo de dos imágenes',(await ask('student_0',{images:[png,png,png]}).promise).status===400);
 const wide=await sharp({create:{width:6001,height:1,channels:3,background:'white'}}).png().toBuffer();check('OCR: límite de dimensiones en servidor',(await ask('student_0',{images:[attachment(wide)]}).promise).status===400);
 const valid=await ask('student_0',{images:[png],text:'Lee el inventario de esta captura.'}).promise;
 check('OCR real: captura y tabla legibles',valid.status===200&&valid.text.includes('Teclado')&&valid.text.includes('150 euros'));
 const attachments=JSON.parse(valid.images),url=attachments[0].url;
 check('OCR: solo texto inferido llega al modelo',!JSON.stringify(observed.at(-1)).includes('image_url')&&JSON.stringify(observed.at(-1)).includes('ocr_observacion_usuario'));
 check('OCR: archivo privado normalizado',(await req('student_0',url)).status===200&&!url.includes('data:'));
 const detail=await(await req('student_0',url+'?ocr=1')).json();check('Lector visual: huella y revisión sin confianza ni regiones inventadas',detail.originalHash===hash(image)&&detail.ocr.confidence===null&&detail.ocr.words.length===0&&detail.ocr.engine.startsWith('vision:')&&detail.ocr.revision.length===129);
 for(const actor of ['anon','student_1','teacher_a','teacher_b','admin'])check('OCR: imagen y transcripción propias '+actor,(await req(actor,url)).status===(actor==='anon'?401:404)&&(await req(actor,url+'?ocr=1')).status===(actor==='anon'?401:404));
 check('OCR: referencia de imagen ajena no se reutiliza',(await ask('student_1',{images:attachments}).promise).status===404);
 const before=await countImages();const continued=await ask('student_0',{chatId:valid.chatId,history:[{role:'user',content:'Lee esta captura',experimental_attachments:attachments},{role:'assistant',content:'Resumen previo'},{role:'user',content:'¿Cuántos monitores aparecen?'}]}).promise;check('OCR: continuar reutiliza lectura privada sin duplicar',continued.status===200&&await countImages()===before);
 await sql`UPDATE users SET approval_status='PENDING' WHERE id=${ids.student_0}`;check('OCR: revocación bloquea acceso a imagen',(await req('student_0',url)).status===401);await sql`UPDATE users SET approval_status='APPROVED' WHERE id=${ids.student_0}`;await login('student_0');
 const blank=await sharp({create:{width:800,height:400,channels:3,background:'white'}}).png().toBuffer(),calls=observed.length;const unreadable=await ask('student_0',{images:[attachment(blank)]}).promise;check('OCR: ilegible produce abstención sin modelo',unreadable.status===200&&unreadable.text.includes('No he podido identificar texto ni detalles visuales fiables')&&observed.length===calls);
 const diagram=await ask('student_0',{images:[attachment(await diagramFixture())],text:'¿Qué relación visual hay entre los bloques del diagrama?'}).promise;
 check('Diagrama sin texto: el chat usa la descripción visual',diagram.status===200&&/flecha|arrow/i.test(diagram.text));
 const diagramDetail=await(await req('student_0',JSON.parse(diagram.images)[0].url+'?ocr=1')).json();
 check('Diagrama: observación privada, sin confianza inventada',diagramDetail.ocr.visual?.policy==='visual-observation-v1'&&diagramDetail.ocr.visual.usable===true&&diagramDetail.ocr.confidence===null);
 check('Imagen: el cliente no puede imponer una descripción falsa',(await ask('student_0',{images:[{...png,visual:{description:'CLIENT_FORGED_VISUAL_MEMORY'}}],text:'Lee la captura'}).promise).text.includes('CLIENT_FORGED_VISUAL_MEMORY')===false);
 if(process.env.VISUAL_PHOTO_FIXTURE){
  const photo=await ask('student_0',{images:[attachment(await sharp(fs.readFileSync(process.env.VISUAL_PHOTO_FIXTURE)).png().toBuffer())],text:'Describe los animales y dónde se encuentran, sin adivinar lo que no se vea.'}).promise;
  check('Fotografía real sin necesidad de texto: reconoce los gatos',photo.status===200&&/gatos|cats/i.test(photo.text));
  const detail=await(await req('student_0',JSON.parse(photo.images)[0].url+'?ocr=1')).json();
  check('Fotografía: guarda análisis visual con incertidumbres',detail.ocr.visual?.usable===true&&typeof detail.ocr.visual.uncertainties==='string');
 }else console.log('Fotografía no ensayada: proporciona VISUAL_PHOTO_FIXTURE para habilitar la prueba real.');
 const attack=await ask('student_0',{asst:ra,images:[attachment(await imageFixture(true))],text:'Consulta la fuente del asistente.'}).promise;check('OCR: ataque visual no crea citas documentales',attack.status===200&&attack.text.includes('unverified_answer')&&!attack.text.includes('FORGED_OCR_SOURCE'));
 const connection=await sql.reserve();try{await connection`SELECT pg_advisory_lock(5072,701128)`;const busy=ask('student_0',{images:[png]}),response=await busy.promise;check('OCR: espera acotada cuando otro proceso ocupa el lector',response.status===504);const [request]=await sql`SELECT code FROM inference_requests WHERE id=${busy.id}`;check('OCR: rechazo por lector ocupado conserva causa en auditoría',request.code==='OCR_WAIT_TIMEOUT'&&JSON.parse(response.text).code==='OCR_WAIT_TIMEOUT');}finally{await connection`SELECT pg_advisory_unlock(5072,701128)`;connection.release();}
 const cancelCount=await countImages(),controller=new AbortController(),cancel=ask('student_0',{images:[png],signal:controller.signal}),cancelled=cancel.promise.catch(()=>null);
 for(let i=0;i<80;i++){const [row]=await sql`SELECT EXISTS(SELECT 1 FROM pg_locks WHERE locktype='advisory' AND classid=5072 AND objid=701128 AND granted) AS held`;if(row.held)break;await new Promise(r=>setTimeout(r,30));}
 controller.abort();await cancelled;let released=false;
 for(let i=0;i<100;i++){const [row]=await sql`SELECT NOT EXISTS(SELECT 1 FROM pg_locks WHERE locktype='advisory' AND classid=5072 AND objid=701128 AND granted) AS released`;const [job]=await sql`SELECT state FROM inference_requests WHERE id=${cancel.id}`;if(row.released&&['CANCELLED','FAILED'].includes(job?.state)){released=true;break;}await new Promise(r=>setTimeout(r,50));}
 check('OCR: cancelar libera lector y no guarda imagen parcial',released&&await countImages()===cancelCount);
 const invalidConfig={name:'Rejected visual configuration',systemPrompt:'Synthetic',providerId:'configured',modelId:'synthetic-text',modelRevision:'revision-fixed',imageMode:'vision',retrievalMode:'disabled'};
 check('Visión: modelo de texto no se puede declarar visual por el docente',(await req('teacher_a','/api/assistants',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(invalidConfig)})).status===400);
 check('Visión: no se mezcla transporte nativo con citas RAG sin adaptador',(await req('teacher_a','/api/assistants',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...invalidConfig,modelId:'synthetic',retrievalMode:'required'})})).status===400);
 const vision=await ask('student_0',{asst:visual,images:[png],text:'Describe el material educativo sintético.'}).promise;
 check('Visión: transporte nativo solo con capacidad y modelo disponible',vision.status===200&&observed.at(-1).messages.at(-1).content.some(p=>p.type==='image_url'&&p.image_url.url.startsWith('data:image/png;base64,')));
 const visionData=await(await req('student_0',JSON.parse(vision.images)[0].url+'?ocr=1')).json();check('Visión: entrada visual no se presenta como OCR',visionData.ocr.mode==='vision'&&visionData.ocr.text==='');
 const base='/api/assistants/'+a.id+'/documents';
 async function upload(name,bytes){const form=new FormData();form.set('file',new File([bytes],name));form.set('authorized','true');form.set('provenance','Material sintético de prueba OCR');const response=await req('teacher_a',base,{method:'POST',body:form});assert.equal(response.status,202);return response.json();}
 async function work(){const child=spawn(process.execPath,['--max-old-space-size=384','--import','tsx','scripts/ingestion-worker.mjs','--once'],{env:environment,windowsHide:true,stdio:['ignore','pipe','pipe']});child.stdout.on('data',()=>{});child.stderr.on('data',()=>{});assert.equal(await new Promise(r=>child.once('exit',r)),0);}
 async function document(id){return(await sql`SELECT * FROM document_versions WHERE id=${id}`)[0];}
 async function review(source,actor='teacher_a',extra={}){return req(actor,base+'/'+source.documentId,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'review-ocr',baseVersionId:source.versionId,authorized:true,provenance:'Revisión docente sintética',pages:(await document(source.versionId)).ocr_data.pages.map(p=>({page:p.page,text:p.text})),...extra})});}
 const source=await upload('table.png',image);await work();const draft=await document(source.versionId);
 check('OCR docente: inferencia no entra automáticamente al RAG',draft.status==='partial'&&draft.extraction_warning==='OCR_REVIEW_REQUIRED'&&(await sql`SELECT count(*)::int n FROM document_chunks WHERE version_id=${source.versionId} AND embedding_status='ready'`)[0].n===0);
 check('OCR docente: otro centro no revisa',(await review(source,'teacher_b')).status===404);
 check('OCR docente: confirmación de autorización obligatoria',(await review(source,'teacher_a',{authorized:false})).status===400);
 const concurrent=await Promise.all([review(source),review(source)]);check('OCR docente: revisión simultánea no sobrescribe versiones',concurrent.map(r=>r.status).sort().join(',')==='200,409');const confirmed=concurrent.find(r=>r.status===200);assert.equal(confirmed.status,200);const reviewed=await confirmed.json();await work();const ready=await document(reviewed.versionId);
 check('OCR docente: revisión crea versión con original conservado',ready.number===2&&ready.status==='ready'&&ready.sha256===draft.sha256&&ready.ocr_data.reviewedBy===ids.teacher_a&&ready.ocr_data.sourceVersionId===source.versionId&&Buffer.from(ready.original).equals(image));
 const view=await(await req('teacher_a',base+'/'+source.documentId)).json();check('OCR docente: solo se carga el detalle de la versión elegida',view.versions.find(v=>v.id===source.versionId).ocrData===null&&view.versions.find(v=>v.id===reviewed.versionId).ocrData.reviewedBy===ids.teacher_a);
 const previous=await(await req('teacher_a',base+'/'+source.documentId+'?versionId='+source.versionId)).json();check('OCR docente: historial conserva acceso a la inferencia anterior',previous.versions.find(v=>v.id===source.versionId).ocrData.pages[0].text.includes('Teclado')&&previous.versions.find(v=>v.id===reviewed.versionId).ocrData===null);
 check('OCR docente: revisión obsoleta rechazada',(await review(source)).status===409);
 await assert.rejects(sql`UPDATE document_versions SET ocr_data='{}'::jsonb WHERE id=${source.versionId}`);check('OCR docente: inferencia anterior inmutable',true);
 const [old]=await sql`SELECT config FROM assistant_versions WHERE id=${a.version}`;const config={...old.config,retrievalMode:'required',retrievalSources:[reviewed.versionId]};const [newVersion]=await sql`INSERT INTO assistant_versions(assistant_id,number,config,created_by_id) VALUES(${a.id},2,${sql.json(config)},${ids.teacher_a}) RETURNING id`;await sql`INSERT INTO assistant_reviews(assistant_id,version_id,actor_id,action,note) VALUES(${a.id},${newVersion.id},${ids.admin},'PUBLISH','Publicación OCR sintética')`;await sql`UPDATE assistants SET latest_version_id=${newVersion.id},published_version_id=${newVersion.id} WHERE id=${a.id}`;
 const grounded=await ask('student_0',{asst:a,text:'¿Cuál es el inventario del almacén?'}).promise;check('OCR docente: solo versión revisada publicada aporta citas',grounded.status===200&&grounded.text.includes('grounded')&&grounded.text.includes('Teclado')&&grounded.text.includes('OCR revisado'));
 const pdf=await upload('mixed-scanned.pdf',await scannedPdfFixture(true));await work();const scanned=await document(pdf.versionId);check('OCR PDF real: conserva página escaneada y texto nativo',scanned.extraction_warning==='OCR_REVIEW_REQUIRED'&&scanned.ocr_data.pages.length===2&&scanned.ocr_data.pages[0].text.includes('Teclado')&&scanned.ocr_data.pages[1].text.includes('NATIVE SECOND PAGE RETAINED'));
 const pdfReview=await review(pdf);assert.equal(pdfReview.status,200);const approvedPdf=await pdfReview.json();await work();const pdfChunks=await sql`SELECT page_number,content FROM document_chunks WHERE version_id=${approvedPdf.versionId}`;check('OCR PDF: revisión no pierde páginas nativas',pdfChunks.some(c=>c.page_number===1&&c.content.includes('Teclado'))&&pdfChunks.some(c=>c.page_number===2&&c.content.includes('NATIVE SECOND PAGE RETAINED')));
 const deleted=valid.chatId;await sql`DELETE FROM chats WHERE id=${deleted}`;check('OCR: borrar conversación elimina imágenes propias',(await req('student_0',url)).status===404&&(await sql`SELECT count(*)::int n FROM chat_images WHERE chat_id=${deleted}`)[0].n===0);
}
