import {defaultPresentation,type AvatarPresentation} from '@/lib/avatars/config';

// Omitting the field preserves it; removing the avatar keeps voice independent.
// An explicit presentation may select a different voice for a new version.
export function resolveAssistantPresentation(next:AvatarPresentation|null|undefined,previous:AvatarPresentation|null):AvatarPresentation|null {
    if(next===undefined)return previous;
    if(next)return next;
    const {voiceSource,voiceId,voiceRate}=previous??defaultPresentation;
    return previous&&(voiceSource!=='browser'||voiceId!==''||voiceRate!==1)?{...previous,model:'none',assetId:null}:null;
}
export function voiceSelectionChanged(next:AvatarPresentation|null,previous:AvatarPresentation|null){
    const a=next??defaultPresentation,b=previous??defaultPresentation;
    return a.voiceSource!==b.voiceSource||a.voiceId!==b.voiceId;
}
