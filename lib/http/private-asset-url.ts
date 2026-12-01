/** Next's HTTP listener can inherit the public HTTPS scheme from a trusted proxy. */
export function privateAssetUrl(originalUrl:string){
 const original=new URL(originalUrl),pathname=decodeURIComponent(original.pathname).replaceAll('\\','/'),lower=pathname.toLowerCase();
 // A loopback rewrite must use the listener transport, not the forwarded public
 // scheme. Otherwise Next proxies HTTPS to its own HTTP port (EPROTO / 500).
 // Never downgrade a public destination or derive a target from forwarded hosts.
 if(original.protocol==='https:'&&['localhost','127.0.0.1','[::1]'].includes(original.hostname))original.protocol='http:';
 if(lower.startsWith('/character-studio')){
  const relative=pathname.slice('/character-studio'.length).replace(/^\//,'')||'index.html';
  return new URL('/api/character-studio/'+relative,original);
 }
 if(lower.startsWith('/models/uploads/'))return new URL('/api/legacy-avatar-files/'+encodeURIComponent(pathname.slice('/models/uploads/'.length)),original);
 return null;
}
