export function hasSameOrigin(request:Request):boolean {
  const origin=request.headers.get('origin');
  if(origin) {
    try {return new URL(origin).origin===new URL(request.url).origin;} catch {return false;}
  }
  return request.headers.get('sec-fetch-site')==='same-origin';
}
