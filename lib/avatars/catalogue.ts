// Fixed historical catalogue: never accept a URL supplied by a form or database field.
export const historicalAvatarModels=['legacy-profe','legacy-teacher','legacy-astronaut','legacy-robot','legacy-cesium','legacy-brainstem','legacy-soldier','legacy-figure'] as const;
export const historicalAvatars=[
 {id:'legacy-profe',label:'Profesor Base',url:'/models/profe.glb'},
 {id:'legacy-teacher',label:'Profesor Moderno',url:'/models/teacher.glb'},
 {id:'legacy-astronaut',label:'Astronauta',url:'/models/astronaut.glb'},
 {id:'legacy-robot',label:'Robot Expresivo',url:'/models/RobotExpressive.glb'},
 {id:'legacy-cesium',label:'Hombre Cesium',url:'/models/CesiumMan.glb'},
 {id:'legacy-brainstem',label:'BrainStem',url:'/models/BrainStem.glb'},
 {id:'legacy-soldier',label:'Soldado',url:'/models/Soldier.glb'},
 {id:'legacy-figure',label:'Figura (Low Poly)',url:'/models/RiggedFigure.glb'},
] satisfies {id:typeof historicalAvatarModels[number];label:string;url:string}[];
export function historicalAvatar(model:string){return historicalAvatars.find(item=>item.id===model);}
export function historicalAvatarPoster(model:string){if(model==='legacy-profe')return '/models/posters/profe-idle.png';const item=historicalAvatar(model);return item?item.url.replace('/models/','/models/posters/').replace(/\.glb$/,'.png'):undefined;}
