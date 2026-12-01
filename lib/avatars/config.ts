import {z} from 'zod';
import {historicalAvatarModels,historicalAvatar} from './catalogue';
export const avatarPresentationSchema=z.object({
    revision:z.literal('avatar-v1'),model:z.enum(['mentor','robot','asset','none','avtr-1',...historicalAvatarModels]),assetId:z.string().uuid().nullable(),
    renderer:z.enum(['three','babylon']).optional(),
    mode:z.enum(['3d','static']),background:z.enum(['light','blue','dark']),framing:z.enum(['portrait','full']),
    skin:z.enum(['light','medium','dark']),color:z.enum(['blue','green','purple','orange']),glasses:z.boolean(),
    expression:z.enum(['neutral','smile']),gesture:z.enum(['none','calm']),
    geometricHair:z.enum(['none','short','curly','crest']).default('none'),geometricOutfit:z.enum(['shirt','jacket','hoodie']).default('shirt'),geometricAccessory:z.enum(['none','headphones','cap']).default('none'),
    voiceName:z.string().max(100).optional(),voiceSource:z.enum(['browser','piper','omnivoice']),voiceId:z.string().max(200),voiceRate:z.number().min(.75).max(1.5),
}).strict().superRefine((v,c)=>{
    if((v.model==='asset')!==Boolean(v.assetId))c.addIssue({code:'custom',message:'Selecciona un modelo privado válido.',path:['assetId']});
    if((v.model==='asset'||historicalAvatar(v.model))&&v.expression!=='neutral')c.addIssue({code:'custom',message:'Las expresiones del catálogo no se aplican a modelos importados.',path:['expression']});
    if(v.model==='avtr-1'&&v.voiceSource==='browser')c.addIssue({code:'custom',message:'AVTR-1 requiere una voz de Piper u OmniVoice.',path:['voiceSource']});
});
export type AvatarPresentation=z.infer<typeof avatarPresentationSchema>;
export const defaultPresentation:AvatarPresentation={revision:'avatar-v1',model:'mentor',assetId:null,renderer:'three',mode:'3d',background:'light',framing:'portrait',skin:'medium',color:'blue',glasses:false,expression:'smile',gesture:'calm',geometricHair:'none',geometricOutfit:'shirt',geometricAccessory:'none',voiceSource:'browser',voiceId:'',voiceRate:1};
export const avatarColors={blue:'#2563eb',green:'#16856a',purple:'#7c3aed',orange:'#d97706'};
export const skinColors={light:'#f4c9ac',medium:'#bd825d',dark:'#68432f'};
export const backgroundColors={light:'#f1f5f9',blue:'#dbeafe',dark:'#172033'};
