export async function guideHttpCases({request,check}){
 const prefix='/api/guide/images/';
 for(const actor of ['anon','student_a0'])check('capturas y guía HTML protegidas '+actor,(await request(actor,prefix+'asistente')).status===(actor==='anon'?401:403)&&(await request(actor,'/api/guide?format=html')).status===(actor==='anon'?401:403));
 check('gráfico y métricas RTX restringidos a administración',(await request('teacher_a',prefix+'rtx-carga')).status===404&&(await request('admin',prefix+'rtx-carga')).ok);
 check('gráfica mixta y datos de carga reservados a administración',(await request('teacher_a',prefix+'rtx-mixta')).status===404&&(await request('admin',prefix+'rtx-mixta')).ok);
 const teacher=await request('teacher_a',prefix+'patrones');check('captura docente privada con tipo y huella de formato',teacher.ok&&teacher.headers.get('content-type')==='image/jpeg'&&teacher.headers.get('cache-control')==='private, no-store'&&Buffer.from(await teacher.arrayBuffer()).subarray(0,3).toString('hex')==='ffd8ff');
 check('captura administrativa bloqueada por enlace directo docente',(await request('teacher_a',prefix+'administracion')).status===404&&(await request('admin',prefix+'administracion')).ok);
 check('captura de umbrales restringida a administración',(await request('teacher_a',prefix+'umbrales')).status===404&&(await request('admin',prefix+'umbrales')).ok);
 for(const [actor,n] of [['teacher_a',5],['admin',9]]){const r=await request(actor,'/api/guide?format=html'),html=await r.text();check('HTML autónomo por perfil '+actor,r.ok&&r.headers.get('content-disposition').includes('.html')&&(html.match(/<img /g)??[]).length===n&&(html.match(/data:image\/jpeg;base64,/g)??[]).length===n&&!html.includes('<script'));}
 check('Markdown conserva capturas incrustadas',(await(await request('teacher_a','/api/guide')).text()).includes('data:image/jpeg;base64,'));
 for(const actor of ['teacher_a','admin']){const text=await(await request(actor,'/api/guide?format=html')).text();check('instrucciones del comparador reservadas por perfil '+actor,text.includes('npm run inference:compare -- --run')===(actor==='admin'));}
 check('formatos y parámetros de exportación validados',(await request('admin','/api/guide?format=unknown')).status===400&&(await request('teacher_a','/api/guide?format=md&format=html')).status===400);
 for(const [actor,path,n] of [['teacher_a','/es/teacher/guide',5],['admin','/es/admin/guide',9]]){const r=await request(actor,path),html=await r.text();check('guía web con figuras y pies por perfil '+actor,r.ok&&(html.match(/<figcaption/g)??[]).length===n&&html.includes('Descargar guía ilustrada'));
 }
}
