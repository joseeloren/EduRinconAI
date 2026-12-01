// Called only by the disposable analytics integration harness.
import {thresholdCases} from './threshold-cases.mjs';
export async function interventionCases({sql,request,json,check,cell,ids,centreA,centreB}){
 const month='2020-02',copy=structuredClone(cell);copy.month=month;
 for(const key of ['usefulness','understanding','autonomy','satisfaction'])copy.stats.ratings[key]={distribution:[0,5,0,0,0],unable:0,rated:5,mean:2,median:2};
 copy.stats.achievement={yes:0,partly:5,no:0,unable:0};
 // Published synthetic aggregate, without modifying the real source release.
 copy.dimensions.ownerId=ids.teacher_a;
 const [release]=await sql`INSERT INTO analytics_releases(month,policy,payload,created_by_id) VALUES(${month},'monthly-cohorts-v1',${sql.json({cells:[copy]})},${ids.admin}) RETURNING id`;
 const target={month,cellId:copy.id},path='/api/analytics/interventions?'+new URLSearchParams(target);
 check('patrones anónimos bloqueados',(await request('anon',path)).status===401);
 check('patrones de alumnado bloqueados',(await request('student_a0',path)).status===403);
 for(const actor of ['teacher_a2','teacher_b'])check('patrones aislados '+actor,(await request(actor,path)).status===404);
 const r=await request('teacher_a',path),report=await r.json();check('cinco reglas explicables en cohorte publicada',r.ok&&report.items.length===5&&report.items.every(i=>i.state==='pending'&&i.revision===0)&&r.headers.get('cache-control').includes('no-store'));
 const decision={...target,rule:'satisfaction',expectedRevision:0,state:'action',note:'Añadir ejemplos a la actividad sintética.'};
 check('rechaza filtros duplicados y cohortes inexistentes',(await request('teacher_a',path+'&month='+month)).status===422&&(await request('teacher_a',path.replace(copy.id,'f'.repeat(24)))).status===404);
 check('rechaza señal inventada y texto corto',(await request('teacher_a','/api/analytics/interventions',json({...decision,rule:'inactivity'}))).status===422&&(await request('teacher_a','/api/analytics/interventions',json({...decision,note:'x'}))).status===422);
 check('compañero no registra decisiones ajenas',(await request('teacher_a2','/api/analytics/interventions',json(decision))).status===404);
 const race=await Promise.all([request('teacher_a','/api/analytics/interventions',json(decision)),request('admin','/api/analytics/interventions',json(decision))]);check('concurrencia conserva una decisión y exige recarga',race.map(r=>r.status).sort().join(',')==='200,409');
 check('seguimiento añade revisión sin reemplazar la anterior',(await request('teacher_a','/api/analytics/interventions',json({...decision,expectedRevision:1,state:'resolved',note:'Contraste realizado; revisar el próximo mes.'}))).ok);
 const history=(await(await request('teacher_a',path)).json()).items.find(i=>i.rule==='satisfaction');check('historial cronológico conserva dos decisiones',history.revision===2&&history.state==='resolved'&&history.history.length===2&&history.history[1].note===decision.note);
 await thresholdCases({sql,request,json,check,target,path,decision,centreA,centreB,release});
 await sql`UPDATE assistants SET analytics_excluded=true WHERE id=${copy.dimensions.assistantId}`;check('exclusión oculta señales y notas',(await request('admin',path)).status===404);await sql`UPDATE assistants SET analytics_excluded=false WHERE id=${copy.dimensions.assistantId}`;
 check('reinclusión recupera historial sin recalcular',(await(await request('admin',path)).json()).items.find(i=>i.rule==='satisfaction').revision===3);
 await sql`UPDATE users SET centre_id=${centreB.id} WHERE id=${ids.teacher_a}`;check('traslado bloquea historial de intervenciones',(await request('teacher_a',path)).status===404);await sql`UPDATE users SET centre_id=${centreA.id} WHERE id=${ids.teacher_a}`;
 await sql`UPDATE users SET approval_status='PENDING' WHERE id=${ids.teacher_a}`;check('revocación bloquea decisiones con cookie anterior',(await request('teacher_a','/api/analytics/interventions',json({...decision,expectedRevision:2}))).status===401);await sql`UPDATE users SET approval_status='APPROVED' WHERE id=${ids.teacher_a}`;
 const [entry]=await sql`SELECT id FROM pedagogical_interventions WHERE release_id=${release.id} LIMIT 1`;
 let prevented=0;for(const query of [()=>sql`UPDATE pedagogical_interventions SET note='cambio indebido' WHERE id=${entry.id}`,()=>sql`DELETE FROM pedagogical_interventions WHERE id=${entry.id}`]){try{await query();}catch{prevented++;}}check('SQL impide editar y borrar el historial',prevented===2);
 await sql`UPDATE analytics_releases SET withdrawn_at=now() WHERE id=${release.id}`;check('retirada oculta señales e historial y bloquea escrituras',(await request('admin',path)).status===404&&(await request('admin','/api/analytics/interventions',json({...decision,expectedRevision:2}))).status===404);
 check('retirada conserva las evidencias en almacenamiento',(await sql`SELECT count(*)::int n FROM pedagogical_interventions WHERE release_id=${release.id}`)[0].n===3);
}
