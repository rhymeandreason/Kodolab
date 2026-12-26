/* Words the default captions share: lab/captions.js and each verb's caption hook. Nothing here knows
 * a verb or a bench. */
import { substance } from '../substances.js';

/** The prop a reference names: 'tube.mouth' or { at: 'tube.mouth' } → 'tube'. */
export const idOf = (ref) => (typeof ref === 'string' ? ref.split('.')[0] : ref && typeof ref.at === 'string' ? ref.at.split('.')[0] : null);
export const cap = (s) => s[0].toUpperCase() + s.slice(1);
/** 'Zip-top bag' reads 'zip-top bag'; 'DNA precipitate' keeps its capitals. */
export const lower = (s) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
/** 'isopropyl alcohol 91%' reads '91% isopropyl alcohol'. */
export const subName = (k) => substance(k).name.replace(/^(.*) (\d+(?:\.\d+)?%)$/, '$2 $1');
