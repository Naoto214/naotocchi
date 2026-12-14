// Landmarks are illustrations beside their surveyed locations.
const art={
 castle:'<path fill="#d5b993" d="M-39 8V-25h9v6h8v-6h9v17h24v-25h8v6h9v-6h8v42Z"/><path fill="#efd9ae" d="M-16 8v-34h23V8Z"/><path fill="#995241" d="m-21-26 17-19 17 19Z"/><path fill="#645956" d="M-8 8v-12q4-9 9 0V8Z"/>',
 chalet:'<path fill="#a2724c" d="M-28 9v-29h54V9Z"/><path fill="#7b4a39" d="m-37-19 36-23 35 23-3 5-31-17-34 17Z"/><path fill="#ffe5a4" d="M-21-11h9v9h-9Zm30 0h9v9H9Z"/><path fill="#523f37" d="M-5 9v-15h10V9Z"/>',
 train:'<rect x="-36" y="-22" width="72" height="29" rx="6" fill="#b64337"/><path fill="#dce9df" d="M-30-16h13v11h-13zm18 0h13v11h-13zm18 0h13v11H6zm18 0h7v11h-7z"/><path stroke="#f5d19b" d="M-35 0h69"/><g fill="#43463f"><circle cx="-23" cy="8" r="5"/><circle cx="23" cy="8" r="5"/></g>',
 gondola:'<path d="m-46-38 84-14M0-45v17" fill="none" stroke="#515a58" stroke-width="3"/><rect x="-19" y="-29" width="38" height="31" rx="8" fill="#bc4e3c"/><path fill="#d5eaf0" d="M-15-24h12v13h-12zm17 0h12v13H2Z"/>',
 bridge:'<path fill="#9e8a77" fill-rule="evenodd" d="M-46-23 45-31V9h-91Zm7 31h15V-6q-7-17-15 0Zm24 0H0V-9q-7-17-15 0ZM9 8h15v-20q-7-17-15 0Z"/>',
 vines:'<g stroke="#706244" stroke-width="3"><path d="m-32-9 65-17m-65 28 65-17M-27 8v-29M0 1v-29M27-6v-29"/></g><path fill="#6b8b4c" d="m-35-17 12-8 7 5-11 10zm23-7 12-8 7 5-11 10zm23-6 12-8 7 5-11 10z"/>'
};
export function scenery(board){
 const sites=[[4,'gondola'],[8,'chalet'],[10,'train'],[16,'vines'],[18,'castle'],[24,'train'],[29,'castle'],[38,'bridge'],[42,'train']];
 return sites.map(([i,key])=>`<g transform="translate(${board[i].x+44} ${board[i].y-23})" stroke="#64584b" stroke-width="1.2" stroke-linejoin="round">${art[key]}</g>`).join('');
}
