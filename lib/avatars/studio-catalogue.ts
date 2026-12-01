import catalogue from '@/data/studio-catalogue.json';
import {z} from 'zod';
export const studioModels=catalogue.models;
export const studioLooks=[
 {label:'Urbano · azul y denim',shirt:'#344e71',trousers:'#263b54',shoes:'#e2e8f0'},
 {label:'Casual · terracota',shirt:'#ac634b',trousers:'#293446',shoes:'#ded6c9'},
 {label:'Minimal · verde salvia',shirt:'#7c9484',trousers:'#34373c',shoes:'#e9e4dc'},
 {label:'Profesional · noche',shirt:'#253047',trousers:'#253047',shoes:'#25262c'},
 {label:'Deportivo · coral',shirt:'#d35d64',trousers:'#263047',shoes:'#f2eee6'},
 {label:'Taller · mostaza',shirt:'#c69b3c',trousers:'#364650',shoes:'#382e26'},
 {label:'Creativo · violeta',shirt:'#8066a8',trousers:'#303244',shoes:'#ece3f1'},
 {label:'Natural · arena',shirt:'#b9a481',trousers:'#5e6e58',shoes:'#493a31'},
];
export const studioHairMaterials:Record<string,string[]>={
 'male-gKLBoRsyKe':['Hair','Eyebrows'],'male-kZ3DmIoGip':['Hair','Eyebrows'],'male-Yg2bQZO6Hj':['Moustache','Eyebrows'],'male-JFrLIKqvCH':['Hair','Eyebrows'],
 'female-E8079Ahx7k':['DarkBrown'],'female-sOUciDsoVV':['Hair_Blond','Hair_Brown'],'female-nIItLV9nxS':['Red'],'female-djXoqejw6w':['Pink','Hair_Brown'],'female-qJ2gsTUBHL':['Hair_Blond','Hair_Brown'],
 'male-5EGWBMpuXq':['Hair','Eyebrows'],'male-I1gTjmuK2m':['Hair_White'],'male-DojKLcO34E':['Hair','Eyebrows'],'male-BTALZymknF':['Red','Eyebrows'],'male-Btfn3G5Xv4':[],'male-3hC2i0CTuO':[],
 'female-4pUXv5V8kq':['Hair_Black'],'female-QBEOV9ZUT8':['Hair_Black'],'female-oAArCNHjFB':['Hair_Brown'],'female-ZwF0K7WBmu':['Hair_Brown'],'female-y9KWOVG21R':[],
 'male-7pn3R6hPvE':['Eyebrows'],
};
export const studioHairstyles=studioModels.filter(model=>studioHairMaterials[model.id]?.some(name=>!/eyebrow|moustache/i.test(name))&&!['female-E8079Ahx7k'].includes(model.id));
export const studioRecipeSchema=z.object({family:z.enum(['male','female']),head:z.string(),body:z.string(),legs:z.string(),feet:z.string(),skin:z.string().regex(/^#[a-f0-9]{6}$/i),hair:z.string().regex(/^#[a-f0-9]{6}$/i),shirt:z.string().regex(/^#[a-f0-9]{6}$/i),hairstyle:z.string().optional(),face:z.enum(['original','slim','wide']).default('original'),trousers:z.string().regex(/^#[a-f0-9]{6}$/i).optional(),shoes:z.string().regex(/^#[a-f0-9]{6}$/i).optional(),finish:z.enum(['original','soft']).default('original'),height:z.number().min(.9).max(1.1),glasses:z.boolean().default(false),glassesStyle:z.enum(['round','square']).default('round'),earrings:z.boolean().default(false),headphones:z.boolean().default(false),accessoryColor:z.string().regex(/^#[a-f0-9]{6}$/i).default('#263047')}).strict().superRefine((recipe,context)=>{
 for(const part of ['head','body','legs','feet'] as const)if(!studioModels.some(model=>model.id===recipe[part]&&model.family===recipe.family))context.addIssue({code:'custom',path:[part],message:'Pieza no disponible para este cuerpo.'});
 if(recipe.hairstyle!==undefined&&recipe.hairstyle!=='none'&&!studioHairstyles.some(model=>model.id===recipe.hairstyle&&model.family===recipe.family))context.addIssue({code:'custom',path:['hairstyle'],message:'Peinado incompatible.'});
});
export type StudioRecipe=z.infer<typeof studioRecipeSchema>;
export function initialStudioRecipe(family:StudioRecipe['family']='male'):StudioRecipe {
 const id=studioModels.find(model=>model.family===family&&model.label.startsWith('Informal'))!.id;
 return {family,head:id,body:id,legs:id,feet:id,skin:'#c58e68',hair:'#302622',shirt:'#344e71',hairstyle:id,face:'original',trousers:'#263b54',shoes:'#e2e8f0',finish:'soft',height:1,glasses:false,glassesStyle:'round',earrings:false,headphones:false,accessoryColor:'#263047'};
}
export function studioCredits(recipe:StudioRecipe){
 const used=studioModels.filter(model=>[recipe.head,recipe.body,recipe.legs,recipe.feet,recipe.hairstyle].includes(model.id));
 return {license:'Quaternius · '+[...new Set(used.map(model=>model.license))].join(' + ')+' · cambios de combinación, color y proporciones por el docente; gafas, pendientes y auriculares generados en MentorIA-FP.',provenance:'Creado en MentorIA-FP / CharacterStudio modular v3. Fuentes: '+used.map(model=>model.source).join(' ')};
}
