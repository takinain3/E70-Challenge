// Transcendental functions may differ by an ulp across JS engines. Tiny variations
// in heading become a one-tick controller change after many laps. Use shared
// single-precision transcendental OUTPUTS, retaining double precision in the state,
// distance, work and elapsed-time integrators. No result rounding or race-time offsets.
const f=Math.fround
export const sin=x=>f(Math.sin(x))
export const cos=x=>f(Math.cos(x))
export const atan=x=>f(Math.atan(x))
export const atan2=(y,x)=>f(Math.atan2(y,x))
export const tan=x=>f(Math.tan(x))
export const tanh=x=>f(Math.tanh(x))
export const exp=x=>f(Math.exp(x))
export const hypot=(x,y)=>Math.sqrt(x*x+y*y)
export const loadFactor=x=>f(Math.pow(x,-.105))
