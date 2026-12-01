import catalogue from '@/data/omni-voices.json';
export const omniVoices=catalogue.voices.map(voice=>({...voice,license:catalogue.license,licenseUrl:catalogue.licenseUrl,attribution:catalogue.attribution}));
export function omniVoice(id:string){return omniVoices.find(voice=>voice.id===id);}
export function omniVoiceLabel(voice:{name:string;language:string;gender?:string},english=false){return voice.name+' · '+voice.language+' · '+(voice.gender!=='female'&&voice.gender!=='male'?(english?'personal':'personal'):voice.gender==='female'?(english?'female':'femenina'):(english?'male':'masculina'));}
