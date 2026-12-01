import {describe,it,expect} from 'vitest';
import {speechText,speechChunks} from './text';
describe('prosa de lectura',()=>{
    it('mantiene números, acentos y nombres de módulos sin leer código o fuentes',()=>{
        expect(speechText('# Redes **SMR**: 12,5 €. [F1] [Manual](/api/source) `rm -rf`\n```js\nsecreto\n``` ![x](https://tracking.invalid)')).toBe('Redes SMR : 12,5 €. Manual');
    });
    it('no descarga ni lee direcciones remotas',()=>expect(speechText('Visita https://example.invalid/x Texto')).toBe('Visita Texto'));
    it('fragmenta con límites sin perder prosa',()=>{const text='Instalación y configuración de sistemas operativos. '.repeat(40);const chunks=speechChunks(text);expect(chunks.length).toBeGreaterThan(2);expect(chunks.every(c=>c.length<=360)).toBe(true);expect(chunks.join(' ')).toBe(speechText(text));});
    it('limita respuestas, no las trunca en silencio',()=>expect(()=>speechChunks('a'.repeat(24001))).toThrow('VOICE_TEXT_LIMIT'));
    it('limita tokens sin espacios y soporta respuestas vacías',()=>{expect(speechChunks('a'.repeat(1000)).map(s=>s.length)).toEqual([360,360,280]);expect(speechChunks('```oculto```')).toEqual([]);});
});
