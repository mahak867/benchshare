// Use Astro's locked build tooling. Keep public/ readable for offline use.
// Classic scripts share names with match.js. Do not mangle top-level bindings.
import { minifySync } from 'rolldown/utils';
export function controllerBytes(source) {
  const output=minifySync('desk.js',source.toString('utf8'),{module:false});
  if(output.errors?.length || !output.code)throw new Error('Could not build desk.js');
  return Buffer.from(output.code);
}
