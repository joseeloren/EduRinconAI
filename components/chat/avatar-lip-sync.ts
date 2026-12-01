'use client';

import {useEffect,useRef} from 'react';
import {Mesh,type Object3D} from 'three';

type Visemes = Record<string,number>;
type Detector = AudioWorkletNode & {
    onvalue: (name:string,weight:number)=>void;
    loadModel: (url:string)=>Promise<void>;
    update: (milliseconds:number)=>void;
};
type CapturableAudio = HTMLAudioElement & {captureStream?:()=>MediaStream};
const detectorModule='/vendor/headaudio/headaudio.min.mjs';

export function bindAvatarMouth(scene:Object3D, approximate:boolean) {
    const targets:{weights:number[]; index:number; rest:number; name:string}[]=[];
    scene.traverse(node=>{
        if(!(node instanceof Mesh)||!node.morphTargetInfluences)return;
        const weights=node.morphTargetInfluences;
        for(const [name,index] of Object.entries(node.morphTargetDictionary??{})){
            if(name.startsWith('viseme_')||(approximate&&name==='mouthOpen')){
                targets.push({weights,index,rest:weights[index],name});
            }
        }
    });
    if(!targets.length)return null;

    return (visemes:Visemes|null)=>{
        // Profesor Base only has a single mouth opening. Closed lips and silence use its rest pose.
        let opening=0;
        if(approximate&&visemes){
            for(const [name,weight] of Object.entries(visemes)){
                if(name!=='viseme_sil'&&name!=='viseme_PP')opening=Math.max(opening,weight);
            }
        }
        for(const {weights,index,rest,name} of targets){
            weights[index]=visemes===null?rest:name==='mouthOpen'?opening:visemes[name]??0;
        }
    };
}

export function useAvatarLipSync(audio:CapturableAudio|null|undefined,enabled:boolean) {
    const active=useRef<{detector:Detector;visemes:Visemes}|null>(null);

    useEffect(()=>{
        if(!enabled||!audio?.captureStream||!window.AudioContext||!window.AudioWorkletNode)return;
        let context:AudioContext|undefined;
        let stream:MediaStream|undefined;
        let source:MediaStreamAudioSourceNode|undefined;
        let disposed=false;

        async function start(){
            // Read a copy of the current playback. The original audio path is independent.
            stream=audio!.captureStream!();
            const engine=context=new AudioContext();
            if(!engine.audioWorklet)throw Error('AudioWorklet unavailable');
            const running=engine.resume();
            const [{HeadAudio}]=await Promise.all([
                import(/* webpackIgnore: true */ /* @vite-ignore */ detectorModule) as Promise<{
                    HeadAudio:new (context:AudioContext,options:{parameterData:{silMode:number}})=>Detector;
                }>,
                engine.audioWorklet.addModule('/vendor/headaudio/headworklet.min.mjs'),
                running,
            ]);
            if(disposed)return;
            const detector=new HeadAudio(engine,{parameterData:{silMode:0}});
            await detector.loadModel('/vendor/headaudio/model-en-mixed.bin');
            if(disposed)return;
            const visemes:Visemes={};
            detector.onvalue=(name,weight)=>{visemes[name]=weight;};
            const connect=()=>{
                if(disposed||source||!stream?.getAudioTracks().length)return;
                try{
                    source=engine.createMediaStreamSource(stream);
                    source.connect(detector);
                    active.current={detector,visemes};
                }catch{
                    close();
                }
            };
            stream.addEventListener('addtrack',connect,{once:true});
            connect();
        }

        const close=()=>{
            if(disposed)return;
            disposed=true;
            active.current=null;
            source?.disconnect();
            stream?.getTracks().forEach(track=>track.stop());
            void context?.close().catch(()=>{});
        };
        void start().catch(close);
        return close;
    },[audio,enabled]);

    return active;
}
