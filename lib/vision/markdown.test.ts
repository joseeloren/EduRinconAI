import {describe,it,expect} from 'vitest';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {BlockedMarkdownImage} from './markdown';
const render=(text:string)=>renderToStaticMarkup(createElement(ReactMarkdown,{children:text,remarkPlugins:[remarkGfm],components:{img:BlockedMarkdownImage}}));
describe('Imágenes no confiables en respuestas',()=>{
 it('no convierte Markdown generado en descargas externas automáticas',()=>{const html=render('![captura](https://example.invalid/beacon?data=private)');expect(html).not.toContain('<img');expect(html).not.toContain('example.invalid');expect(html).toContain('Imagen omitida');});
 it('mantiene tablas y texto sin ejecutar HTML de una observación',()=>{const html=render('|Dato|Valor|\n|---|---|\n|Stock|12|\n\n<img src="https://example.invalid/pixel">');expect(html).toContain('<table');expect(html).not.toContain('<img');});
});
