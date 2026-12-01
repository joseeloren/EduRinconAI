import { ADMIN_USERNAME, passwordSchema, registrationSchema, usernameSchema } from '@/lib/auth/registration';

export const CSV_MAX_BYTES=256*1024;
export const CSV_MAX_ROWS=100;
export type CsvRecord={line:number;cells:string[]};
export type ImportRow={line:number;username:string;name:string;role:'TEACHER'|'STUDENT'|null;course:string;errors:string[]};
export type ImportCandidate={username:string;name:string;password:string;role:'TEACHER'|'STUDENT';centreId:string;courseId:string};
export type BulkPreview={valid:boolean;total:number;rows:ImportRow[]};
export const BULK_TEMPLATE='\uFEFFusuario;contrasena;nombre;perfil;curso\r\nalumno_ejemplo;;Ana;alumno;\r\nprofesor_ejemplo;;Luis;profesor;\r\n';
const normalized=(value:string)=>value.trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const control=/[\u0000-\u001f\u007f]/;

export function parseCsv(source:string):CsvRecord[] {
    if(new TextEncoder().encode(source).length>CSV_MAX_BYTES)throw Error('El CSV supera 256 KB.');
    const text=source.replace(/^\uFEFF/,'');
    if(!text.trim())throw Error('El archivo está vacío.');
    let commas=0,semicolons=0,quoted=false;
    for(let i=0;i<text.length;i++){
        const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){i++;continue;}quoted=!quoted;}
        if(!quoted){if(c==='\n'||c==='\r')break;if(c===',')commas++;if(c===';')semicolons++;}
    }
    const delimiter=semicolons>commas?';':',';
    const records:CsvRecord[]=[];let cells:string[]=[],field='',line=1,start=1,state:'field'|'quoted'|'closed'='field';
    function record(){cells.push(field);if(cells.some(value=>value.trim()!==''))records.push({line:start,cells});cells=[];field='';if(records.length>CSV_MAX_ROWS+1)throw Error('Máximo 100 usuarios por archivo. Divide la carga en varios CSV.');}
    for(let i=0;i<text.length;i++){
        let c=text[i];
        if(state==='quoted'){
            if(c==='"'){if(text[i+1]==='"'){field+='"';i++;}else state='closed';}
            else if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;field+='\n';line++;}
            else field+=c;
            continue;
        }
        if(c===delimiter){cells.push(field);field='';state='field';continue;}
        if(c==='\r'||c==='\n'){record();if(c==='\r'&&text[i+1]==='\n')i++;line++;start=line;state='field';continue;}
        if(state==='closed')throw Error(`Línea ${line}: hay texto después del cierre de comillas.`);
        if(c==='"'){if(field!=='')throw Error(`Línea ${line}: comillas mal colocadas.`);state='quoted';}else field+=c;
    }
    if(state==='quoted')throw Error('El CSV contiene comillas sin cerrar.');
    if(field!==''||cells.length||state==='closed')record();
    return records;
}
const aliases:Record<string,string>={usuario:'usuario',username:'usuario',contrasena:'contrasena',password:'contrasena',nombre:'nombre',name:'nombre',perfil:'perfil',role:'perfil',curso:'curso',course:'curso'};
export function inspectCsv(source:string,options:{centreId:string;defaultCourseId?:string;courses:{id:string;name:string}[];occupied:Set<string>}) {
    const records=parseCsv(source);
    if(!records.length)throw Error('El CSV no contiene una cabecera válida.');
    const headers=records.shift()!.cells.map(value=>aliases[normalized(value)]);
    if(headers.some(value=>!value)||new Set(headers).size!==headers.length||['usuario','contrasena','nombre','perfil'].some(key=>!headers.includes(key)))throw Error('Cabecera inválida. Usa usuario, contrasena, nombre, perfil y, opcionalmente, curso.');
    if(!records.length)throw Error('El CSV no contiene usuarios.');
    const candidates:ImportCandidate[]=[];const rows:ImportRow[]=[];
    for(const record of records){
        const data=Object.fromEntries(headers.map((key,i)=>[key,record.cells[i]??'']));
        const username=data.usuario.trim().toLowerCase(),name=data.nombre.trim();
        const roleKey=normalized(data.perfil);
        const role=['alumno','alumna','estudiante','student'].includes(roleKey)?'STUDENT':['profesor','profesora','docente','teacher'].includes(roleKey)?'TEACHER':null;
        const courseValue=(data.curso||'').trim();
        const matches=courseValue?options.courses.filter(c=>c.id===courseValue||normalized(c.name)===normalized(courseValue)):options.courses.filter(c=>c.id===options.defaultCourseId);
        const errors:string[]=[];
        if(record.cells.length!==headers.length)errors.push('Número de columnas incorrecto.');
        if(!usernameSchema.safeParse(username).success)errors.push('Usuario inválido: 3–40 caracteres sin espacios ni tildes.');
        if(username===ADMIN_USERNAME)errors.push('El usuario administrador está reservado.');
        if(options.occupied.has(username))errors.push('Ese usuario o su identificador interno ya existe.');
        if(!registrationSchema.shape.name.safeParse(name).success||control.test(name))errors.push('El nombre debe tener 1–80 caracteres, sin saltos de línea.');
        if(!passwordSchema.safeParse(data.contrasena).success||control.test(data.contrasena))errors.push('Contraseña inválida: mínimo 8 caracteres, máximo 72 bytes y sin caracteres de control.');
        if(!role)errors.push('Perfil inválido: usa alumno o profesor.');
        if(matches.length!==1)errors.push(matches.length>1?'Curso ambiguo: utiliza su identificador.':'Selecciona un curso del centro, en la fila o como curso predeterminado.');
        rows.push({line:record.line,username,name,role,course:matches.length===1?matches[0].name:'',errors});
        if(!errors.length&&role)candidates.push({username,name,role,password:data.contrasena,centreId:options.centreId,courseId:matches[0].id});
    }
    const counts=new Map<string,number>();for(const row of rows)counts.set(row.username,(counts.get(row.username)||0)+1);
    for(const row of rows)if(counts.get(row.username)!>1)row.errors.push('Usuario repetido dentro del CSV.');
    const preview:BulkPreview={valid:rows.every(row=>!row.errors.length),total:rows.length,rows};
    return {preview,candidates};
}
