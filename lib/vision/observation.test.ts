import {expect,it} from 'vitest';
import {imageObservation,usableImageObservation} from './observation';
import type {OcrResult} from './ocr';
const base:OcrResult={text:'',confidence:null,words:[],engine:'synthetic',revision:'v1'};
const visual={policy:'visual-observation-v1' as const,description:'Dos bloques unidos por una flecha hacia la derecha.',uncertainties:'No hay etiquetas legibles.',usable:true};
it('acepta diagramas sin texto y conserva sus incertidumbres como observación no acreditada',()=>{
 const result={...base,visual};expect(usableImageObservation(result)).toBe(true);
 const data=JSON.parse(imageObservation(result));expect(data.visual_observation).toEqual(visual);expect(data.type).toBe('ocr_observacion_usuario');expect(data.text).toBe('');
});
it('se abstiene ante una imagen vacía aunque el modelo escriba una descripción residual',()=>{const result={...base,visual:{...visual,usable:false}};expect(usableImageObservation(result)).toBe(false);expect(JSON.parse(imageObservation(result)).visual_observation.description).toBe('');});
it('conserva transcripciones históricas sin inventar análisis visual',()=>{const result={...base,text:'Teclado 12 unidades',confidence:80};expect(usableImageObservation(result)).toBe(true);expect(JSON.parse(imageObservation(result)).visual_observation).toBeUndefined();expect(usableImageObservation({...result,confidence:20})).toBe(false);});
it('la memoria limita texto, descripción e incertidumbres y conserva el marcador',()=>{const result={...base,text:'a'.repeat(6000),visual:{...visual,description:'d'.repeat(8000),uncertainties:'u'.repeat(2000)}};const data=JSON.parse(imageObservation(result,true));expect(data.text.length).toBe(1500);expect(data.visual_observation.description.length).toBe(2500);expect(data.visual_observation.uncertainties.length).toBe(800);expect(data.visual_observation.policy).toBe('visual-observation-v1');});
