/** Asked once: a browser allows only a few of these contexts at a time. */
export const HAS_WEB_GL =
  'WebGL2RenderingContext' in window &&
  document.createElement('canvas').getContext('webgl2') !== null;
