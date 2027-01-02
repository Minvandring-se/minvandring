// Programmen som körs på grafikkortet för Visa i 3D (GLSL).

// Området har skarpa höjder och bilder. Runt omkring ligger omlandet, grövre och mycket större. Vid områdets kant går det
// ena över i det andra, så att skarven inte syns. inat är hur långt innanför kanten en punkt ligger, i km.
const HOJD = `uniform sampler2D hojder,uthojder;uniform vec2 matt,utmatt,utmitt,storlek,utstorlek;
float las(sampler2D t,vec2 st,vec2 uv){vec2 q=clamp(uv*st-.5,vec2(0.),st-1.001);ivec2 i=ivec2(q);vec2 f=q-vec2(i);
return mix(mix(texelFetch(t,i,0).r,texelFetch(t,i+ivec2(1,0),0).r,f.x),mix(texelFetch(t,i+ivec2(0,1),0).r,texelFetch(t,i+ivec2(1,1),0).r,f.x),f.y);}
float inat(vec2 p){vec2 d=matt*.5-abs(p);return min(d.x,d.y);}
float hojd(vec2 p){float d=inat(p),h=las(hojder,storlek,p/matt+.5);return d>=0.?h:mix(h,las(uthojder,utstorlek,(p-utmitt)/utmatt+.5),smoothstep(0.,4.,-d));}`

/** Marken, både området och omlandet. a är läget i km, och 1 för kjolen som döljer glipor i skarven. */
export const MARK = {
  horn: `layout(location=0) in vec3 a;uniform mat4 vy;uniform float hojning;out vec3 pos;${HOJD}
void main(){pos=vec3(a.x,hojd(a.xy)/1000.*hojning-a.z*.12,a.y);gl_Position=vy*vec4(pos,1.);}`,
  // ljus: rött är ljuset från nordväst och grönt är vattnet.
  punkt: `in vec3 pos;out vec4 ut;uniform sampler2D ljus,foto,utljus,utfoto,skarp;uniform vec2 skarpantal;uniform vec4 skarpnat;uniform vec3 skarpa[20];uniform bool satellit;uniform float dagsljus,dimma,styrka;uniform vec3 skog,hed,berg,is,sjo,kurva,himmel,oga;${HOJD}
float linje(float h,float steg,float bredd){float v=h/steg,f=fwidth(v);float d=abs(fract(v-.5)-.5)/max(f,1e-5);return (1.-smoothstep(bredd-.5,bredd+.5,d))*(1.-smoothstep(.12,.38,f));}
// Bilden i full skärpa där den har hämtats. Varje ruta har en plats i skarp, och skarpa säger vilken ruta som ligger där och hur mycket den syns.
vec3 skarpt(vec3 b,vec2 uv){vec2 t=skarpnat.xy+uv*skarpnat.zw,i=floor(t),p=mod(i,skarpantal);vec4 s=texture(skarp,t/skarpantal);vec3 r=skarpa[int(p.x+p.y*skarpantal.x)];
return r.xy==i?b+(s.rgb-b*s.a)*r.z:b;}
void main(){
vec2 uv=pos.xz/matt+.5,uu=(pos.xz-utmitt)/utmatt+.5;float bort=distance(pos,oga),inne=smoothstep(0.,3.,inat(pos.xz));
vec4 n=mix(texture(utljus,uu),texture(ljus,uv),inne);float h=hojd(pos.xz),s=n.r,v=smoothstep(.35,.6,n.g);
vec3 b=texture(foto,uv).rgb;if(satellit)b=skarpt(b,uv);b=mix(texture(utfoto,uu).rgb,b,inne);float gl=dot(b,vec3(.333));
// Längst bort försvinner landet i diset.
vec2 k=abs(pos.xz)/utmatt*2.;float slut=smoothstep(.62,.97,max(k.x,k.y));
if(satellit){
b*=mix(.72,1.13,smoothstep(.05,.9,s));
b=mix(b,mix(vec3(.10,.27,.36),clamp(b,vec3(0.),vec3(.34,.62,.66)),.55),v);
float l=max(linje(h,50.,.3)*.16,linje(h,250.,.7)*.40)*(1.-v)*inne;
b=mix(b,gl>.62?vec3(.20,.34,.44):vec3(1.,.97,.88),l)*dagsljus;
ut=vec4(mix(b,himmel,max(smoothstep(dimma*.7,dimma*2.,bort)*.8,slut)),1.);return;}
// Bilden i våra färger: satellitbilden säger vad som är skog, hed, berg och snö, och variablerna hur det ser ut.
float runt=dot(mix(textureLod(utfoto,uu,4.).rgb,textureLod(foto,uv,5.).rgb,inne),vec3(.333)),gront=b.g-.5*(b.r+b.b);
float arSkog=smoothstep(.03,.13,gront)*(1.-smoothstep(900.,1150.,h)),arBerg=smoothstep(.36,.60,gl)*(1.-smoothstep(.04,.10,gront)),arSno=smoothstep(.70,.86,gl)*smoothstep(600.,900.,h);
vec3 f=mix(mix(mix(hed,skog,arSkog),berg,arBerg),is,arSno);
f*=mix(.60,1.07,smoothstep(.05,.80,s))*(1.+clamp((gl-runt)*1.1,-.22,.22)*(1.-arSno));
f=mix(f,kurva,max(linje(h,50.,.35)*.20,linje(h,250.,.75)*.42)*styrka*mix(.35,1.,inne));
f=mix(f,sjo,v);
f=mix(f,kurva,(1.-smoothstep(0.,.16,abs(n.g-.48)))*.25*inne*(1.-smoothstep(20.,60.,bort)));
ut=vec4(mix(f,himmel,max(smoothstep(dimma*.55,dimma*1.5,bort)*.72,slut)),1.);}`,
}

/** Himlen: diset vid horisonten och en djupare ton uppåt. */
export const HIMMEL = {
  horn: `layout(location=0) in vec2 a;out float y;void main(){y=a.y;gl_Position=vec4(a,.99999,1.);}`,
  punkt: `in float y;out vec4 ut;uniform vec3 himmel,topp;uniform float horisont;void main(){ut=vec4(mix(himmel,topp,smoothstep(0.,.9,y-horisont)),1.);}`,
}

/** Leden: en remsa som är lika bred på skärmen hur långt bort den än är. */
export const LED = {
  horn: `layout(location=0) in vec3 a;layout(location=1) in vec3 fore;layout(location=2) in vec3 efter;layout(location=3) in vec2 s;uniform mat4 vy;uniform vec2 ruta;uniform float bredd,lyft,sid;out float km;
void main(){vec4 p=vy*vec4(a,1.),f=vy*vec4(fore,1.),e=vy*vec4(efter,1.);km=s.y;vec2 d=(e.xy/max(e.w,.01)-f.xy/max(f.w,.01))*ruta;float l=length(d);d=l>1e-4?d/l:vec2(1.,0.);p.xy+=vec2(-d.y,d.x)*(s.x*bredd+sid*2.)/ruta*p.w;p.z-=lyft*p.w/max(p.w,1.);gl_Position=p;}`,
  punkt: `in float km;out vec4 ut;uniform vec4 farg;uniform vec2 streck;void main(){if(streck.x>0.&&mod(km,streck.x)>streck.y)discard;ut=farg;}`,
}

/**
 * Vattendragen: varje bit mellan två punkter är en remsa. Punkterna är x, y, z och storleken, som är 0 på den första i varje
 * vattendrag. Små bäckar tonas bort på håll, och alla vid områdets kant.
 */
export const VATTEN = {
  horn: `layout(location=0) in vec4 a;layout(location=1) in vec4 b;uniform mat4 vy;uniform vec2 ruta,matt;uniform vec3 oga;uniform float skala,lyft,bredd,racker;out float syns;
void main(){vec4 p=vy*vec4(a.xyz,1.),q=vy*vec4(b.xyz,1.);if(b.w<.5||min(p.w,q.w)<.05){gl_Position=vec4(0.,0.,2.,1.);return;}
bool slut=gl_VertexID>1;vec3 w=slut?b.xyz:a.xyz;float bort=distance(w,oga);vec2 d=(q.xy/q.w-p.xy/p.w)*ruta;float l=length(d);d=l>1e-4?d/l:vec2(1.,0.);
vec2 k=matt*.5-abs(w.xz);syns=smoothstep(0.,3.,min(k.x,k.y))*(1.-smoothstep(racker*.55,racker,bort));
vec4 r=slut?q:p;r.xy+=vec2(-d.y,d.x)*(float(gl_VertexID%2)*2.-1.)*bredd*mix(1.,.55,smoothstep(racker*.1,racker*.7,bort))*skala/ruta*r.w;r.z-=lyft*r.w/max(r.w,1.);gl_Position=r;}`,
  punkt: `in float syns;out vec4 ut;uniform vec3 farg;void main(){if(syns<.02)discard;ut=vec4(farg,syns);}`,
}

/** Husen och tälten. */
export const MODELL = {
  horn: `layout(location=0) in vec3 a;layout(location=1) in vec3 n;layout(location=2) in vec3 f;uniform mat4 vy;uniform vec4 plats;out vec3 c;
void main(){c=f*(.62+.48*max(0.,dot(normalize(n),normalize(vec3(-.5,.75,.55)))));gl_Position=vy*vec4(plats.xyz+a*plats.w,1.);}`,
  punkt: `in vec3 c;out vec4 ut;void main(){ut=vec4(c,1.);}`,
}
