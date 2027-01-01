// Programmen som körs på grafikkortet för Visa i 3D (GLSL).

const HOJD = `uniform sampler2D hojder;uniform vec2 storlek;
float hojd(vec2 uv){vec2 q=clamp(uv*storlek-.5,vec2(0.),storlek-1.001);ivec2 i=ivec2(q);vec2 f=q-vec2(i);
return mix(mix(texelFetch(hojder,i,0).r,texelFetch(hojder,i+ivec2(1,0),0).r,f.x),mix(texelFetch(hojder,i+ivec2(0,1),0).r,texelFetch(hojder,i+ivec2(1,1),0).r,f.x),f.y);}`

/** Marken. a är läget i området (0 till 1) och 0 för ytan, 1 för överkanten av sidan och 2 för underkanten. */
export const MARK = {
  horn: `layout(location=0) in vec3 a;uniform mat4 vy;uniform vec2 matt;uniform float hojning;out vec2 uv;out vec3 pos;out float sidan;${HOJD}
void main(){uv=a.xy;sidan=a.z;float h=hojd(uv)/1000.*hojning;if(a.z>1.5)h=-1.1;pos=vec3((uv.x-.5)*matt.x,h,(uv.y-.5)*matt.y);gl_Position=vy*vec4(pos,1.);}`,
  // ljus: rött är ljuset från nordväst och grönt är vattnet.
  punkt: `in vec2 uv;in vec3 pos;in float sidan;out vec4 ut;uniform sampler2D ljus,foto;uniform bool satellit;uniform float dagsljus,dimma,styrka,hojning;uniform vec3 skog,hed,berg,is,sjo,kurva,himmel,kant,oga;${HOJD}
float linje(float h,float steg,float bredd){float v=h/steg,f=fwidth(v);float d=abs(fract(v-.5)-.5)/max(f,1e-5);return (1.-smoothstep(bredd-.5,bredd+.5,d))*(1.-smoothstep(.12,.38,f));}
void main(){
float bort=distance(pos,oga);
if(sidan>.5){vec3 s=mix(kant,kurva,.14*linje(pos.y/hojning*1000.,100.,.7));ut=vec4(mix(s,himmel,smoothstep(.2,-1.1,pos.y)),1.);return;}
vec4 n=texture(ljus,uv);float h=hojd(uv),s=n.r,v=smoothstep(.35,.6,n.g);
vec3 b=texture(foto,uv).rgb;float gl=dot(b,vec3(.333));
if(satellit){
b*=mix(.72,1.13,smoothstep(.05,.9,s));
b=mix(b,mix(vec3(.10,.27,.36),clamp(b,vec3(0.),vec3(.34,.62,.66)),.55),v);
float k=max(linje(h,50.,.3)*.16,linje(h,250.,.7)*.40)*(1.-v);
b=mix(b,gl>.62?vec3(.20,.34,.44):vec3(1.,.97,.88),k)*dagsljus;
ut=vec4(mix(b,himmel,smoothstep(dimma*.7,dimma*2.,bort)*.8),1.);return;}
// Bilden i våra färger: satellitbilden säger vad som är skog, hed, berg och snö, och variablerna hur det ser ut.
float runt=dot(textureLod(foto,uv,5.).rgb,vec3(.333)),gront=b.g-.5*(b.r+b.b);
float arSkog=smoothstep(.03,.13,gront)*(1.-smoothstep(900.,1150.,h)),arBerg=smoothstep(.36,.60,gl)*(1.-smoothstep(.04,.10,gront)),arSno=smoothstep(.70,.86,gl)*smoothstep(600.,900.,h);
vec3 f=mix(mix(mix(hed,skog,arSkog),berg,arBerg),is,arSno);
f*=mix(.60,1.07,smoothstep(.05,.80,s))*(1.+clamp((gl-runt)*1.1,-.22,.22)*(1.-arSno));
f=mix(f,kurva,max(linje(h,50.,.35)*.20,linje(h,250.,.75)*.42)*styrka);
f=mix(f,sjo,v);
f=mix(f,kurva,(1.-smoothstep(0.,.16,abs(n.g-.48)))*.25*(1.-smoothstep(20.,60.,bort)));
ut=vec4(mix(f,himmel,smoothstep(dimma*.55,dimma*1.5,bort)*.72),1.);}`,
}

/** Leden: en remsa som är lika bred på skärmen hur långt bort den än är. */
export const LED = {
  horn: `layout(location=0) in vec3 a;layout(location=1) in vec3 fore;layout(location=2) in vec3 efter;layout(location=3) in vec2 s;uniform mat4 vy;uniform vec2 ruta;uniform float bredd,lyft;out float km;
void main(){vec4 p=vy*vec4(a,1.),f=vy*vec4(fore,1.),e=vy*vec4(efter,1.);km=s.y;vec2 d=(e.xy/max(e.w,.01)-f.xy/max(f.w,.01))*ruta;float l=length(d);d=l>1e-4?d/l:vec2(1.,0.);p.xy+=vec2(-d.y,d.x)*s.x*bredd/ruta*p.w;p.z-=lyft*p.w/max(p.w,1.);gl_Position=p;}`,
  punkt: `in float km;out vec4 ut;uniform vec4 farg;uniform vec2 streck;void main(){if(streck.x>0.&&mod(km,streck.x)>streck.y)discard;ut=farg;}`,
}

/** Husen och tälten. */
export const MODELL = {
  horn: `layout(location=0) in vec3 a;layout(location=1) in vec3 n;layout(location=2) in vec3 f;uniform mat4 vy;uniform vec4 plats;out vec3 c;
void main(){c=f*(.62+.48*max(0.,dot(normalize(n),normalize(vec3(-.5,.75,.55)))));gl_Position=vy*vec4(plats.xyz+a*plats.w,1.);}`,
  punkt: `in vec3 c;out vec4 ut;void main(){ut=vec4(c,1.);}`,
}
