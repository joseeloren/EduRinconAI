import {AnimationClip,AnimationMixer,Object3D} from 'three';

// Original local clips, restricted to the matching Profesor Base skeleton.
export const professorAnimationFiles={
 idle:['M_Standing_Idle_001','M_Standing_Idle_002','M_Standing_Idle_Variations_001','M_Standing_Idle_Variations_002'],
 talking:['M_Talking_Variations_001','M_Talking_Variations_002','M_Talking_Variations_003','M_Talking_Variations_004'],
};
export function professorClip(source:AnimationClip,scene:Object3D,name:string){
 const tracks=source.tracks.flatMap(track=>{
  if(!track.name.endsWith('.quaternion'))return [];
  const bone=scene.getObjectByName(track.name.slice(0,-11));
  if(!(bone as any)?.isBone)return [];
  const copy=track.clone(),size=track.getValueSize(),times:number[]=[],values:number[]=[];
  for(let i=0;i<track.times.length;i++)if(track.times[i]>=.33){times.push(track.times[i]-.33);for(let k=0;k<size;k++)values.push(track.values[i*size+k]);}
  if(times.length<2)return [];
  // Make the first valid pose the beginning, avoiding an unanimated bind frame.
  const start=times[0];copy.times=new Float32Array(times.map(t=>t-start));copy.values=new Float32Array(values);
  return [copy];
 });
 for(const bone of ['Hips','Spine','LeftArm','RightArm'])if(!tracks.some(t=>t.name===bone+'.quaternion'))throw Error('Clip incompatible con Profesor Base');
 return new AnimationClip(name,-1,tracks);
}

export function createProfessorAnimation(scene:Object3D,idle:AnimationClip[],talking:AnimationClip[]){
 if(!idle.length||!talking.length)throw Error('Faltan animaciones del Profesor Base');
 const mixer=new AnimationMixer(scene),groups=[idle,talking].map(clips=>clips.map(clip=>mixer.clipAction(clip)));
 let state=0,index=0,elapsed=0,active=groups[0][0];
 active.play();mixer.update(0); // Neutral idle pose even before the user enables motion.
 return {
  update(delta:number,speaking:boolean,enabled:boolean){
   if(!enabled)return; // Freeze the last pose; stopping actions would restore T-pose.
   const dt=Number.isFinite(delta)?Math.max(0,Math.min(.1,delta)):0,next=speaking?1:0;
   elapsed+=dt;
   if(next!==state||elapsed>=10){
    index=next!==state?0:(index+1)%groups[next].length;state=next;elapsed=0;
    const action=groups[state][index];
    if(action!==active){active.fadeOut(.45);action.reset().setEffectiveWeight(1).fadeIn(.45).play();active=action;}
   }
   mixer.update(dt);
  },
  dispose(){mixer.stopAllAction();mixer.uncacheRoot(scene);},
 };
}
