import { describe,it,expect,beforeEach,afterEach,vi } from 'vitest';
import { validateUpload,validateDocx,digest } from './input';
import { extractFragments } from './extract';
import { embeddingProfile,documentEmbedding,validVector } from './embedding';
import { pdfFixture,docxFixture } from '../../scripts/document-fixtures.mjs';
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});
describe('validación y extracción documental',()=>{
 beforeEach(()=>vi.stubEnv('VISION_OCR_URL',''));
 it('rechaza nombres, tipos y UTF-8 inválidos antes de guardar',()=>{expect(()=>validateUpload('../x.txt',Buffer.from('text'))).toThrow();expect(()=>validateUpload('x.exe',Buffer.from('text'))).toThrow();expect(()=>validateUpload('x.txt',Buffer.from([0xff]))).toThrow();expect(()=>validateUpload('x.pdf',Buffer.from('fake'))).toThrow();});
 it('rechaza ZIP truncado y descompresión declarada desproporcionada',()=>{expect(()=>validateDocx(Buffer.from('tiny'))).toThrow();const bytes=docxFixture();const at=bytes.indexOf(Buffer.from([0x50,0x4b,0x01,0x02]));bytes.writeUInt32LE(30*1024*1024,at+24);expect(()=>validateDocx(bytes)).toThrow('DOCX_LIMIT');});
 it('reconoce extensiones sin depender de mayúsculas',()=>{expect(validateUpload('sample.PDF',pdfFixture())).toBe('pdf');expect(validateUpload('sample.DOCX',docxFixture())).toBe('docx');});
 it('fragmenta de forma determinista con hashes y líneas',async()=>{const bytes=Buffer.from('SYNTHETIC_TEXT_LINE\n'.repeat(160));const first=await extractFragments('source.txt',bytes),second=await extractFragments('source.txt',bytes);expect(first).toEqual(second);expect(first.fragments.length).toBeGreaterThan(1);expect(first.fragments.every(f=>f.contentHash===digest(f.content)&&f.section.startsWith('Líneas '))).toBe(true);expect(new Set(first.fragments.map(f=>f.ordinal)).size).toBe(first.fragments.length);});
 it('conserva páginas PDF reales',async()=>{const data=await extractFragments('pages.pdf',pdfFixture());expect(data.fragments.map(f=>f.pageNumber)).toEqual([1,2]);expect(data.fragments[1].content).toContain('SOURCE_PAGE_TWO');expect(data.warning).toBeNull();});
 it('no inventa páginas en DOCX',async()=>{const data=await extractFragments('paragraphs.docx',docxFixture());expect(data.fragments).toHaveLength(2);expect(data.fragments.every(f=>f.pageNumber===null&&f.section.startsWith('Párrafo '))).toBe(true);});
 it('detecta páginas sin texto y rechaza documentos sin contenido',async()=>{const partial=await extractFragments('mixed.pdf',pdfFixture(['','SOURCE_TEXT']));expect(partial.warning).toBe('MISSING_PAGE_TEXT');await expect(extractFragments('empty.pdf',pdfFixture(['']))).rejects.toThrow('NO_TEXT');await expect(extractFragments('empty.txt',Buffer.from('   '))).rejects.toThrow('NO_TEXT');});
});
describe('espacio vectorial de la ingesta',()=>{
 it('distingue prefijos Nomic de consulta y documento y cambia el perfil',async()=>{
  vi.stubEnv('LLM_EMBEDDING_PREFIX_MODE','none');const previous=embeddingProfile().profileHash;
  vi.stubEnv('LLM_EMBEDDING_PREFIX_MODE','nomic-v1.5');const profile=embeddingProfile();expect(profile.profileHash).not.toBe(previous);
  const mock=vi.fn().mockResolvedValue({ok:true,json:async()=>({data:[{embedding:Array(768).fill(1)}]})});vi.stubGlobal('fetch',mock);
  await documentEmbedding('texto',profile.profileHash);await documentEmbedding('consulta',profile.profileHash,'query');
  expect(JSON.parse(mock.mock.calls[0][1].body).input).toBe('search_document: texto');expect(JSON.parse(mock.mock.calls[1][1].body).input).toBe('search_query: consulta');
 });
 it('rechaza modos de prefijo desconocidos',()=>{vi.stubEnv('LLM_EMBEDDING_PREFIX_MODE','arbitrary');expect(()=>embeddingProfile()).toThrow('EMBEDDING_CONFIG_INVALID');});
 it('solo acepta vectores finitos, no nulos y de 768 dimensiones',()=>{expect(validVector([1,2])).toBe(false);expect(validVector(Array(768).fill(0))).toBe(false);expect(validVector([Infinity,...Array(767).fill(1)])).toBe(false);expect(validVector(Array(768).fill(1))).toBe(true);});
 it('rechaza dimensiones de configuración incompatibles',()=>{vi.stubEnv('LLM_EMBEDDING_DIMENSIONS','1536');expect(()=>embeddingProfile()).toThrow('EMBEDDING_CONFIG_INVALID');});
 it('detecta un cambio de perfil sin enviar el documento',async()=>{vi.stubEnv('LLM_EMBEDDING_DIMENSIONS','768');vi.stubGlobal('fetch',vi.fn());await expect(documentEmbedding('PRIVATE_TEXT','other-hash')).rejects.toThrow('EMBEDDING_CONFIG_CHANGED');expect(fetch).not.toHaveBeenCalled();});
 it('no propaga errores ni datos del proveedor a las respuestas',async()=>{vi.stubEnv('LLM_EMBEDDING_DIMENSIONS','768');vi.stubGlobal('fetch',vi.fn().mockResolvedValue({ok:false,status:503,text:async()=> 'private-provider-secret'}));await expect(documentEmbedding('PRIVATE_TEXT',embeddingProfile().profileHash)).rejects.toThrow('PROVIDER_UNAVAILABLE');});
});
