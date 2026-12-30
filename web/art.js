// Wingtip v0.7 · 项目原稿矢量素材
const icons={"Plug": "<path d=\"M12 22v-5\"/><path d=\"M15 8V2\"/><path d=\"M17 8a1 1 0 0 1 1 1v4a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1z\"/><path d=\"M9 8V2\"/>", "ArrowRight": "<path d=\"M5 12h14\"/><path d=\"m12 5 7 7-7 7\"/>", "CircleHelp": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3\"/><path d=\"M12 17h.01\"/>", "Settings2": "<path d=\"M14 17H5\"/><path d=\"M19 7h-9\"/><circle cx=\"17\" cy=\"17\" r=\"3\"/><circle cx=\"7\" cy=\"7\" r=\"3\"/>", "BookOpen": "<path d=\"M12 7v14\"/><path d=\"M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z\"/>", "NotebookPen": "<path d=\"M13.4 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7.4\"/><path d=\"M2 6h4\"/><path d=\"M2 10h4\"/><path d=\"M2 14h4\"/><path d=\"M2 18h4\"/><path d=\"M21.378 5.626a1 1 0 1 0-3.004-3.004l-5.01 5.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z\"/>", "Check": "<path d=\"M20 6 9 17l-5-5\"/>", "X": "<path d=\"M18 6 6 18\"/><path d=\"m6 6 12 12\"/>", "FolderOpen": "<path d=\"m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2\"/>", "CircleAlert": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><line x1=\"12\" x2=\"12\" y1=\"8\" y2=\"12\"/><line x1=\"12\" x2=\"12.01\" y1=\"16\" y2=\"16\"/>", "RefreshCw": "<path d=\"M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8\"/><path d=\"M21 3v5h-5\"/><path d=\"M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16\"/><path d=\"M8 16H3v5\"/>", "Search": "<path d=\"m21 21-4.34-4.34\"/><circle cx=\"11\" cy=\"11\" r=\"8\"/>", "ScanLine": "<path d=\"M3 7V5a2 2 0 0 1 2-2h2\"/><path d=\"M17 3h2a2 2 0 0 1 2 2v2\"/><path d=\"M21 17v2a2 2 0 0 1-2 2h-2\"/><path d=\"M7 21H5a2 2 0 0 1-2-2v-2\"/><path d=\"M7 12h10\"/>", "Plus": "<path d=\"M5 12h14\"/><path d=\"M12 5v14\"/>", "ShieldCheck": "<path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\"/><path d=\"m9 12 2 2 4-4\"/>", "Download": "<path d=\"M12 15V3\"/><path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\"/><path d=\"m7 10 5 5 5-5\"/>", "Sun": "<circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 2v2\"/><path d=\"M12 20v2\"/><path d=\"m4.93 4.93 1.41 1.41\"/><path d=\"m17.66 17.66 1.41 1.41\"/><path d=\"M2 12h2\"/><path d=\"M20 12h2\"/><path d=\"m6.34 17.66-1.41 1.41\"/><path d=\"m19.07 4.93-1.41 1.41\"/>", "Moon": "<path d=\"M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401\"/>", "ArrowLeft": "<path d=\"m12 19-7-7 7-7\"/><path d=\"M19 12H5\"/>", "ArrowUpRight": "<path d=\"M7 7h10v10\"/><path d=\"M7 17 17 7\"/>", "BookMarked": "<path d=\"M10 2v8l3-3 3 3V2\"/><path d=\"M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20\"/>", "PencilLine": "<path d=\"M13 21h8\"/><path d=\"m15 5 4 4\"/><path d=\"M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z\"/>", "Clock3": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 6v6h4\"/>", "BookOpenText": "<path d=\"M12 7v14\"/><path d=\"M16 12h2\"/><path d=\"M16 8h2\"/><path d=\"M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z\"/><path d=\"M6 12h2\"/><path d=\"M6 8h2\"/>", "ChevronRight": "<path d=\"m9 18 6-6-6-6\"/>"};
icons.Copy='<rect x="8" y="8" width="13" height="13" rx="3"/><path d="M15 5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v9a1 1 0 0 0 1 1h1"/>'
icons.Sparkles='<path d="M10 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2zM19 2v6m-3-3h6"/>'
const ic=k=>'<svg viewBox="0 0 24 24" class="ico" aria-hidden="true">'+icons[({logo:'Compass',desk:'SquareTerminal',close:'X',tools:'Plug',right:'ArrowRight'})[k]||k]+'</svg>';
function brand(i){
return '<svg class="ico brandicon" aria-hidden="true" viewBox="0 0 28 28">'+[
'<g stroke="currentColor" stroke-width="1.85">'+Array.from({length:6},(_,i)=>'<path transform="rotate('+i*60+' 14 14)" d="M10 16.31V8a6.2 6.2 0 0 1 10.95-4"/>').join('')+'</g>',
'<rect x="1" y="1" width="26" height="26" rx="6" fill="#c86b46" stroke="none"/><path d="'+Array.from({length:12},(_,i)=>'M14 14L'+(14+Math.cos(i*Math.PI/6+.24)*(i%3?9:10))+' '+(14+Math.sin(i*Math.PI/6+.24)*9)).join('')+'" stroke="white" stroke-width="2.3"/>',
'<path d="M3 23C9 21 9 5 14 5S19 21 25 23" stroke-width="5.2" stroke="#417af5"/><path d="M14 5C19 5 19 21 25 23" stroke-width="5.2" stroke="#34b5a3"/><path d="M11.8 7Q14 3 16.4 7" stroke-width="5.2" stroke="#f4a63b"/>'
][i]+'</svg>'}
function random(seed){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)}
function starry(w,h,count){
 const rnd=random(743);
 return Array.from({length:count},(_,i)=>{const x=(w*rnd()).toFixed(1),y=(h*rnd()).toFixed(1),s=rnd();return i%43===0?'<path transform="translate('+x+' '+y+') scale('+(s*.8+.35)+')" d="M0 -6Q.5 -.6 5 0Q.5 .6 0 6Q-.5 .6 -5 0Q-.5 -.6 0 -6" fill="white" opacity=".75"/>':'<circle cx="'+x+'" cy="'+y+'" r="'+(.32+s*.95).toFixed(2)+'" fill="white" opacity="'+(.16+rnd()*.78).toFixed(2)+'"/>'}).join('')
}
const mark='<svg class="mark" viewBox="0 0 48 44" aria-hidden="true"><path fill="#3984ff" d="M1 3 29 16 22 31Z"/><path fill="#1148c8" d="M1 3 19 24 22 31 10 37Z"/><path fill="#74b9ff" d="M19 24 46 6 31 32Z"/><path fill="#235deb" d="M19 24 31 32 46 6Z"/><path fill="#113ca6" d="M31 32 23 41 19 24Z"/></svg>';
function illustration(){
 const rnd=random(512);
 let ridges='',mist='';
 for(let j=0;j<5;j++){
 let d='M-2 200';let r=0;
 for(let i=0;i<=530;i++){
 let x=i-5; r=r*.96+(rnd()-.5)*2.8;
 let y=133+12*j+12*Math.cos(i/55+j*1.8)+7*Math.sin(i/28+j*1.6)+4*Math.sin(i/11+j)+r-Math.max(x-386,0)*.27+Math.min(0,x-124)*.19;
 d+='L'+x+' '+y.toFixed(1)
 }
 ridges+='<path fill="var(--ridge)" opacity="'+(.11+.085*j)+'" d="'+d+'V230H-5Z"/>';
 if(j<3)ridges+='<ellipse cx="'+(430-j*180)+'" cy="'+(127+j*10)+'" rx="210" ry="16" fill="var(--haze)" opacity=".45" filter="url(#soft)"/>';
 }
 for(let i=0;i<46;i++){
 let x=rnd()*530,y=118+14*Math.sin(x*.043)+rnd()*13-Math.max(0,x-402)*.32;
 mist+='<ellipse cx="'+x.toFixed()+'" cy="'+y.toFixed()+'" rx="'+(rnd()*47+15).toFixed()+'" ry="'+(rnd()*18+5).toFixed()+'"/>'
 }
 return `<svg class="flight" viewBox="0 0 520 210" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
 <defs>
 <linearGradient id="air" x2="1" y2=".32"><stop stop-color="var(--sky1)"/><stop offset="1" stop-color="var(--sky2)"/></linearGradient>
 <linearGradient id="veil" x2="0" y2="1"><stop offset=".47" stop-color="var(--panel)" stop-opacity="0"/><stop offset="1" stop-color="var(--panel)"/></linearGradient>
 <linearGradient id="wing" x2=".66" y2="1"><stop stop-color="#b4e6ff"/><stop offset=".44" stop-color="#509afa"/><stop offset="1" stop-color="#1453dc"/></linearGradient>
 <linearGradient id="fold" x2="1" y2=".25"><stop stop-color="#f3faff"/><stop offset="1" stop-color="#78b7ff"/></linearGradient>
 <radialGradient id="halo"><stop stop-color="white" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
 <filter id="soft" x="-70%" y="-120%" width="240%" height="340%"><feGaussianBlur stdDeviation="6"/></filter>
 </defs>
 <rect width="520" height="210" fill="url(#air)"/>
 <g class="stars">${starry(520,190,119)}</g>
 <circle cx="467" cy="50" r="69" fill="url(#halo)" class="aura"/><circle cx="467" cy="50" r="20" fill="#fff" opacity=".95"/>
 <g fill="var(--haze)" filter="url(#soft)" opacity=".84">${mist}</g>
 ${ridges}
 <path d="M-8 127C99 177 189 93 240 88C291 83 264 133 235 113S263 63 310 88" stroke="var(--thread)" stroke-width="1.5" fill="none" stroke-dasharray="4 6" stroke-linecap="round" opacity=".8"/>
 <g transform="translate(6 -5)" fill="none" stroke="var(--thread)" stroke-width="1.45" stroke-linecap="round"><path d="M210 56q7 1 10 5q0-4 8-8m-40 19q4-1 8 2q1-4 5-5"/></g>
 <rect width="520" height="210" fill="url(#veil)"/>
 <g transform="translate(253 25) rotate(-6 87 66)" class="bird">
 <path d="M90 83 139 6 130 71Z" fill="url(#fold)"/>
 <path d="M90 83 139 6 111 85Z" fill="url(#wing)"/>
 <path d="M5 56 73 73 106 103Z" fill="url(#fold)"/>
 <path d="M5 56 86 85 106 103 63 84Z" fill="#2c6ce0"/>
 <path d="M106 103 153 49 178 59 156 60 137 86Z" fill="url(#wing)"/>
 <path d="M106 103 153 49 123 94Z" fill="#1243ae"/>
 <path d="M153 49 178 59 159 58Z" fill="#f2faff"/>
 <path d="M159 58 178 59 163 64Z" fill="#1741a6"/>
 <path d="M59 76 111 60 139 83 106 103Z" fill="url(#fold)"/>
 <path d="M59 76 100 87 106 103Z" fill="#1f4fb8"/>
 <path d="M106 103 100 87 139 83Z" fill="#407be3"/>
 <path d="M100 87 14 1 99 35 139 83Z" fill="url(#wing)"/>
 <path d="M14 1 99 35 139 83Z" fill="url(#fold)"/>
 <path d="M14 1 100 87 139 83Z" fill="url(#wing)"/>
 <path d="M14 1 82 81 100 87Z" fill="#1748b7"/>
 <path d="M14 1 139 83" stroke="#fff" stroke-width="1" opacity=".68"/>
 <path d="M100 87 139 83" stroke="#b3dfff" stroke-width=".9"/>
 </g></svg>`
}
const skyInk=illustration();
const journal=`<svg class="journal" aria-hidden="true" viewBox="0 0 128 102"><defs>
<linearGradient id="cover" x2=".82" y2="1"><stop stop-color="#a8cfff"/><stop offset=".48" stop-color="#5486fa"/><stop offset="1" stop-color="#2652c5"/></linearGradient>
<linearGradient id="pages"><stop stop-color="#c6deff"/><stop offset=".3" stop-color="#f9fcff"/><stop offset="1" stop-color="#cadafa"/></linearGradient></defs>
<g transform="rotate(-13 64 51)">
<path d="M27 24Q27 17 34 17H87V92H35Q27 91 27 84" fill="#2043a4"/>
<rect x="29" y="73" width="56" height="16" rx="6" fill="url(#pages)"/>
<path d="M29 83H84M32 86H84" stroke="#acc4ed"/>
<path d="M27 82V20Q27 12 35 12H85Q88 12 88 15V76H35Q27 76 27 82" fill="url(#cover)"/>
<path d="M36 12V76" stroke="#224cbe"/><path d="M37 12V76" stroke="#bfdfff"/>
<path d="M48 32H76M48 39H65" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path d="M62 83V99L68 95L74 99V83" fill="#ffa655"/>
</g>
<g transform="rotate(34 88 46)"><rect x="83" y="6" width="11" height="61" rx="4" fill="#91b9ff"/><path fill="#f7fbff" d="M83 15H94V67H83Z"/><path d="M83 15H87V67H83Z" fill="#c1d6fc"/><path d="M83 67H94L88.5 80Z" fill="#8caffb"/><path d="M86 74H91L88.5 80Z" fill="#142e86"/><path d="M83 17H94" stroke="#3066c8" stroke-width="3"/></g></svg>`;
export {mark,brand,skyInk,journal,ic}