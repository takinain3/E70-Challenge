// The meter is the full five-second clock. One input per attempt.
export const LIMIT=5000, EXIT_MS=2140, HALF=145, PERFECT=40
export function newTarget(random=Math.random){
 return 1450+Math.round(random()*1180)
}
export function judge(ms,target){
 const offset=ms-target
 if(ms>=LIMIT)return {kind:'timeout',ms:LIMIT,offset:LIMIT-target}
 if(offset< -HALF)return {kind:'early',ms,offset}
 if(offset>HALF)return {kind:'late',ms,offset}
 return {kind:Math.abs(offset)<=PERFECT?'perfect':'hit',ms,offset,landed:ms+EXIT_MS}
}
export function validBest(best){
 return best&&Number.isInteger(best.time)&&best.time>=EXIT_MS&&best.time<=LIMIT&&Number.isInteger(best.error)&&best.error>=0&&best.error<=HALF
  ?{time:best.time,error:best.error}:null
}
