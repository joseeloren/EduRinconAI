export async function thresholdCases({sql,request,json,check,target,path,decision,centreA,centreB,release}){
 const url='/api/analytics/thresholds',query=url+'?centreId='+centreA.id;
 const defaults={usefulness:3,understanding:3,autonomy:3,satisfaction:3,achievement:.5},changed={...defaults,satisfaction:1};
 const input={centreId:centreA.id,expectedRevision:0,thresholds:changed,note:'Contraste sintético: revisar sensibilidad de satisfacción.'};
 check('umbrales no públicos ni accesibles a alumnado',(await request('anon',query)).status===401&&(await request('student_a0',query)).status===403);
 check('docente solo consulta su centro',(await request('teacher_a',query)).ok&&(await request('teacher_b',query)).status===404&&(await(await request('teacher_a',url)).json()).centres.length===1);
 check('docente no modifica criterios del centro',(await request('teacher_a',url,json(input))).status===403);
 check('rechaza rangos, pasos, propiedades y centros inválidos',(await request('admin',url,json({...input,thresholds:{...changed,satisfaction:0}}))).status===422&&(await request('admin',url,json({...input,thresholds:{...changed,achievement:.53}}))).status===422&&(await request('admin',url,json({...input,studentId:'forged'}))).status===422&&(await request('admin',url,json({...input,centreId:'00000000-0000-4000-8000-000000000000'}))).status===404);
 const [before]=await sql`SELECT md5(payload::text) AS hash FROM analytics_releases WHERE id=${release.id}`;
 const race=await Promise.all([request('admin',url,json(input)),request('admin',url,json(input))]);check('revisiones concurrentes exigen recarga',race.map(r=>r.status).sort().join(',')==='200,409');
 const configured=await(await request('admin',query)).json(),id=configured.current.id;
 check('criterios versionados con motivo e historial',configured.current.revision===1&&configured.history.length===1&&configured.current.thresholds.satisfaction===1);
 const inactive=(await(await request('teacher_a',path)).json()).items.find(i=>i.rule==='satisfaction');check('señal deja de activarse y conserva historial y criterio anterior',inactive.active===false&&inactive.history.length===2&&inactive.history.every(h=>h.thresholds.satisfaction===3&&h.profile_revision===0));
 check('otra pestaña no decide con criterios anteriores',(await request('teacher_a','/api/analytics/interventions',json({...decision,expectedRevision:2}))).status===409);
 check('seguimiento no activo admite cierre explícito con criterio nuevo',(await request('teacher_a','/api/analytics/interventions',json({...decision,expectedRevision:2,expectedProfileId:id,state:'resolved',note:'Cierre sintético tras contrastar los nuevos criterios.'}))).ok);
 const history=(await(await request('teacher_a',path)).json()).items.find(i=>i.rule==='satisfaction').history;
 check('cada decisión conserva los umbrales usados',history[0].thresholds.satisfaction===1&&history[0].profile_id===id&&history[1].thresholds.satisfaction===3);
 const other=await(await request('admin',url+'?centreId='+centreB.id)).json();check('ajuste no se propaga a otros centros',other.current.revision===0&&other.current.thresholds.satisfaction===3);
 check('restaurar valores crea otra revisión',(await request('admin',url,json({...input,expectedRevision:1,thresholds:defaults,note:'Recuperar valores iniciales después del contraste sintético.'}))).ok);
 const restored=await(await request('admin',query)).json();check('historial anterior conservado al restaurar',restored.current.revision===2&&restored.history.length===2&&restored.history[1].thresholds.satisfaction===1);
 const active=(await(await request('teacher_a',path)).json()).items.find(i=>i.rule==='satisfaction');check('nuevo criterio reactiva evaluación pendiente sin borrar decisiones',active.active&&active.state==='pending'&&active.revision===3&&active.history.length===3);
 const [after]=await sql`SELECT md5(payload::text) AS hash FROM analytics_releases WHERE id=${release.id}`;check('calibración no reescribe la publicación',before.hash===after.hash);
 let protectedCount=0;for(const query of [()=>sql`UPDATE pedagogical_threshold_profiles SET note='Reemplazo indebido' WHERE id=${id}`,()=>sql`DELETE FROM pedagogical_threshold_profiles WHERE id=${id}`]){try{await query();}catch{protectedCount++;}}check('SQL impide editar o borrar criterios históricos',protectedCount===2);
 check('lectura de criterios sin caché compartida y filtros duplicados rechazados',(await request('admin',query)).headers.get('cache-control')==='private, no-store'&&(await request('admin',query+'&centreId='+centreA.id)).status===422);
}
