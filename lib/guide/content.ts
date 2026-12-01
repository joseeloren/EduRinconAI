import { BRAND } from '@/lib/brand';
import source from '@/data/user-guide.json';
import review from '@/data/guide-review.json';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

export type GuideImage={id:string;alt:string;caption:string;capturedVersion:string;sha256:string;width:number;height:number};
type GuideSection={id:string;title:string;body:string;audience:string;images?:GuideImage[]};
const sections:GuideSection[]=source.sections;

export function canReadGuide(role: string | undefined): role is 'ADMIN' | 'TEACHER' {
    return role === 'ADMIN' || role === 'TEACHER';
}

export function getGuide(role: 'ADMIN' | 'TEACHER') {
    return {
        version: review.version,
        reviewedAt: review.date,
        title: role === 'ADMIN' ? 'Guía de uso del administrador' : 'Guía de uso del profesorado',
        sections: sections.filter(section => role === 'ADMIN' || section.audience !== 'admin'),
    };
}

export function guideMarkdown(role: 'ADMIN' | 'TEACHER') {
    const guide = getGuide(role);
    return `# ${guide.title}\n\n${BRAND.name} · Versión ${guide.version} · Revisión ${guide.reviewedAt}\n\n` +
        guide.sections.map(section => `## ${section.title}\n\n${section.body}`+
            (section.images??[]).map(image=>`\n\n![${image.alt.replace(/[\[\]\n]/g,' ')}](data:image/jpeg;base64,${guideImage(role,image.id)!.bytes.toString('base64')})\n\n${image.caption} · Captura de la versión ${image.capturedVersion}.`).join('')).join('\n\n') + '\n';
}

export function guideImage(role:'ADMIN'|'TEACHER',id:string){
    if(!/^[a-z0-9-]{1,80}$/.test(id))return null;
    const image=getGuide(role).sections.flatMap(s=>s.images??[]).find(i=>i.id===id);
    if(!image)return null;
    const bytes=readFileSync(path.join(process.cwd(),'data','guide-images',id+'.jpg'));
    if(bytes.length>2_000_000||createHash('sha256').update(bytes).digest('hex')!==image.sha256)throw Error('Captura no disponible.');
    return {image,bytes};
}

const escapeHtml=(text:string)=>text.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]!));
export function guideHtml(role:'ADMIN'|'TEACHER'){
    const guide=getGuide(role);
    const sections=guide.sections.map(section=>`<section><h2>${escapeHtml(section.title)}</h2><div class="body">${escapeHtml(section.body)}</div>${(section.images??[]).map(image=>`<figure><img src="data:image/jpeg;base64,${guideImage(role,image.id)!.bytes.toString('base64')}" width="${image.width}" height="${image.height}" alt="${escapeHtml(image.alt)}"><figcaption>${escapeHtml(image.caption)} · Captura de la versión ${escapeHtml(image.capturedVersion)}.</figcaption></figure>`).join('')}</section>`).join('');
    return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'"><title>${escapeHtml(guide.title)}</title><style>body{font:16px/1.6 system-ui,sans-serif;color:#172033;margin:2rem auto;padding:0 1rem;max-width:960px}h1,h2{line-height:1.3}section{margin:2.5rem 0}.body{white-space:pre-wrap}figure{margin:1.5rem 0;break-inside:avoid}img{display:block;max-width:100%;height:auto;border:1px solid #ccd3dc}figcaption{font-size:.9rem;color:#4b5563;margin-top:.5rem}@media print{body{margin:0;max-width:none}img{max-height:22cm;object-fit:contain}}</style></head><body><main><h1>${escapeHtml(guide.title)}</h1><p>${escapeHtml(BRAND.name)} · Versión ${escapeHtml(guide.version)} · Revisión ${escapeHtml(guide.reviewedAt)}</p>${sections}</main></body></html>`;
}
