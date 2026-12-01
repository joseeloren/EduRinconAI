import catalogue from '@/data/local-voices.json';
export const defaultLocalVoiceId='es_ES-davefx-medium';
export const localVoices=catalogue.voices.map(voice=>{
 const model=catalogue.models.find(model=>model.id===voice.modelId)!;
 return {...voice,license:model.license,licenseUrl:model.licenseUrl,attribution:model.attribution};
});
export function localVoice(id=''){return localVoices.find(voice=>voice.id===(id||defaultLocalVoiceId));}
export function localVoiceLabel(voice:typeof localVoices[number],english=false){return voice.name+' · '+voice.language+' · '+(voice.gender==='female'?(english?'female':'femenina'):(english?'male':'masculina'));}
