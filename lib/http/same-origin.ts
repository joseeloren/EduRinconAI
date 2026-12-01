/** Next may use its internal bind address in request.url. Host is the browser-facing authority. */
export function sameOrigin(request:Request){
    const origin=request.headers.get('origin');if(!origin)return true;
    try{const value=new URL(origin);return ['http:','https:'].includes(value.protocol)&&value.host===(request.headers.get('host')||new URL(request.url).host).toLowerCase();}catch{return false;}
}
