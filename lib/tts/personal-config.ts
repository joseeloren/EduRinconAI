export class PersonalVoiceError extends Error {constructor(public status:number,message:string){super(message);}}
export function personalVoiceId(value:string){return /^personal:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value)?value.slice(9):null;}
export type PersonalVoiceSummary={id:string;name:string;language:string;centreId:string|null;durationMs:number;retiredAt:string|null};
export type VoiceReference={audio:string;sha256:string;transcript:string;language:string};
