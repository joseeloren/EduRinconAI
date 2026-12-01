import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = name => JSON.parse(fs.readFileSync(path.join(root, name), 'utf8').replace(/^\uFEFF/, ''));
export const guideHash = () => createHash('sha256').update(JSON.stringify(read('data/user-guide.json'))).digest('hex');
export function checkGuide(version) {
    const review = read('data/guide-review.json');
    const guide = read('data/user-guide.json');
    const ids = new Set();
    const imageIds=new Set();
    if (!Array.isArray(guide.sections) || !guide.sections.length) throw new Error('La guía no contiene secciones.');
    for (const section of guide.sections) {
        if (!/^[a-z0-9-]+$/.test(section.id) || ids.has(section.id) || !section.title?.trim() || !section.body?.trim() || !['common', 'teacher', 'admin'].includes(section.audience)) throw new Error('Sección inválida en la guía.');
        ids.add(section.id);
        if(section.images!==undefined&&!Array.isArray(section.images))throw new Error('Capturas inválidas.');
        for(const image of section.images??[]){
            if(!/^[a-z0-9-]{1,80}$/.test(image.id)||imageIds.has(image.id)||!image.alt?.trim()||!image.caption?.trim()||!/^\d+\.\d+\.\d+$/.test(image.capturedVersion)||!/^[a-f0-9]{64}$/.test(image.sha256))throw new Error('Metadatos de captura inválidos.');
            imageIds.add(image.id);
            const bytes=fs.readFileSync(path.join(root,'data','guide-images',image.id+'.jpg'));
            if(bytes.length<24||bytes.length>2_000_000||bytes.subarray(0,3).toString('hex')!=='ffd8ff'||!Number.isInteger(image.width)||!Number.isInteger(image.height)||image.width<1||image.height<1||image.width>4000||image.height>4000||createHash('sha256').update(bytes).digest('hex')!==image.sha256)throw new Error('Captura ausente, modificada o incompatible: '+image.id);
        }
    }
    if (review.version !== version || review.sha256 !== guideHash() || !review.note?.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(review.date)) {
        throw new Error(`Revisa y actualiza la guía para ${version}; después ejecuta npm run guide:review -- "Resumen de la revisión" antes de release:patch.`);
    }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    try {
        const note = process.argv.slice(2).join(' ').trim();
        if (!note) throw new Error('Uso: npm run guide:review -- "Funciones documentadas o motivo por el que la guía sigue vigente"');
        const parts = read('package.json').version.split('.').map(Number);
        parts[2]++;
        const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Atlantic/Canary', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
        fs.writeFileSync(path.join(root, 'data/guide-review.json'), JSON.stringify({version: parts.join('.'), date, sha256: guideHash(), note}, null, 4) + '\n');
        checkGuide(parts.join('.'));
        console.log(`Guía revisada para la próxima versión ${parts.join('.')}.`);
    } catch (error) { console.error(error.message); process.exitCode = 1; }
}
