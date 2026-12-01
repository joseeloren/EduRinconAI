export function selectionTimeoutMs(raw=process.env.RAG_SELECTION_TIMEOUT_MS){
 const value=Number(raw??60000);
 return Number.isFinite(value)&&value>0?Math.max(1000,Math.min(1800000,Math.floor(value))):60000;
}
