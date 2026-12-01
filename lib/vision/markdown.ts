import {createElement} from 'react';
// User attachments have a protected viewer; generated Markdown must never load external image beacons.
export function BlockedMarkdownImage({alt}:{alt?:string}){return createElement('span',{className:'text-xs italic'},alt?'[Imagen omitida: '+alt+']':'[Imagen remota omitida]');}
