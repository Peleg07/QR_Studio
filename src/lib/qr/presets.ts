export type ColorPreset = { name: string; foreground: string; background: string };
export const colorPresets: ColorPreset[] = [
  {name:'Classic',foreground:'#000000',background:'#ffffff'},
  {name:'Minimal',foreground:'#263238',background:'#fafafa'},
  {name:'Corporate',foreground:'#173a63',background:'#ffffff'},
  {name:'Midnight',foreground:'#f8fafc',background:'#111827'},
  {name:'Ocean',foreground:'#075985',background:'#f0f9ff'},
  {name:'Sunset',foreground:'#9a3412',background:'#fff7ed'},
  {name:'Emerald',foreground:'#065f46',background:'#ecfdf5'},
  {name:'Elegant',foreground:'#3b2f45',background:'#faf5ff'},
  {name:'Monochrome',foreground:'#18181b',background:'#f4f4f5'},
  {name:'Violet',foreground:'#4c1d95',background:'#f5f3ff'},
  {name:'Soft Rounded',foreground:'#334155',background:'#f8fafc'},
  {name:'Bold Brand',foreground:'#7f1d1d',background:'#fef2f2'},
];

function luminance(hex: string): number {
  const rgb = [1,3,5].map(index => parseInt(hex.slice(index,index+2),16)/255).map(value => value <= .04045 ? value/12.92 : ((value+.055)/1.055)**2.4);
  return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
}
export function contrastRatio(a:string,b:string):number { const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05); }
