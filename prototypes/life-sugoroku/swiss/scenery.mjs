// Landmarks are illustrations beside their surveyed locations.
const art={
 oldTown:'<path fill="#dfc9a7" d="M-34 6v-21h19V6zm22 0v-26H5V6zm20 0v-23h23V6z"/><path fill="#976851" d="m-37-15 12-11 12 11zm21-5 12-13 12 13zm20 3 15-13 15 13z"/><path fill="#69705f" d="M-29-10h4v6h-4zm8 0h4v6h-4zm15-2h4v6h-4zm16 1h4v6h-4zm10 0h4v6h-4z"/><path fill="#e6dbc3" d="M-5-15v-26h10v26z"/><path fill="#51766b" d="m-8-41 8-19 8 19z"/><circle cy="-33" r="3" fill="#f7edbd"/>',
 palms:'<path d="M-8 9q7-15 5-31m14 31q-4-14-2-23" stroke="#926e4a" stroke-width="4" fill="none"/><g fill="#508065"><path d="M-3-22q-16-12-25 5 12-7 25-5zm0 0q2-19 16-11-10 1-16 11zm0 0q16-7 22 8-12-8-22-8zm0 0q-9-19-18-13 10 5 18 13zM9-14q7-12 17-5-9-1-17 5zm0 0q-10-11-15-3 7-2 15 3z"/></g>',
 waterfall:'<path fill="#a6a99c" d="m-23 9 7-39 16-13 13 8 12 44Z"/><path fill="#e8f2ee" d="M-2-35 7-37 3-5l4 14h-12l5-17Z"/><path fill="#a1c8cf" d="M2-33h2L0-4l2 11h-4Z"/>',
 castle:'<path fill="#d5b993" d="M-39 8V-25h9v6h8v-6h9v17h24v-25h8v6h9v-6h8v42Z"/><path fill="#efd9ae" d="M-16 8v-34h23V8Z"/><path fill="#995241" d="m-21-26 17-19 17 19Z"/><path fill="#645956" d="M-8 8v-12q4-9 9 0V8Z"/>',
 chalet:'<path fill="#a2724c" d="M-28 9v-29h54V9Z"/><path fill="#7b4a39" d="m-37-19 36-23 35 23-3 5-31-17-34 17Z"/><path fill="#ffe5a4" d="M-21-11h9v9h-9Zm30 0h9v9H9Z"/><path fill="#523f37" d="M-5 9v-15h10V9Z"/>',
 train:'<rect x="-36" y="-22" width="72" height="29" rx="6" fill="#b64337"/><path fill="#dce9df" d="M-30-16h13v11h-13zm18 0h13v11h-13zm18 0h13v11H6zm18 0h7v11h-7z"/><path stroke="#f5d19b" d="M-35 0h69"/><g fill="#43463f"><circle cx="-23" cy="8" r="5"/><circle cx="23" cy="8" r="5"/></g>',
 gondola:'<path d="m-46-38 84-14M0-45v17" fill="none" stroke="#515a58" stroke-width="3"/><rect x="-19" y="-29" width="38" height="31" rx="8" fill="#bc4e3c"/><path fill="#d5eaf0" d="M-15-24h12v13h-12zm17 0h12v13H2Z"/>',
 bridge:'<path fill="#9e8a77" fill-rule="evenodd" d="M-46-23 45-31V9h-91Zm7 31h15V-6q-7-17-15 0Zm24 0H0V-9q-7-17-15 0ZM9 8h15v-20q-7-17-15 0Z"/>',
 vines:'<g stroke="#706244" stroke-width="3"><path d="m-32-9 65-17m-65 28 65-17M-27 8v-29M0 1v-29M27-6v-29"/></g><path fill="#6b8b4c" d="m-35-17 12-8 7 5-11 10zm23-7 12-8 7 5-11 10zm23-6 12-8 7 5-11 10z"/>'
};
export function scenery(board){
 const sites=[[0,'oldTown'],[14,'oldTown'],[31,'palms'],[4,'gondola'],[8,'waterfall'],[12,'chalet'],[10,'train'],[16,'vines'],[18,'castle'],[24,'train'],[29,'castle'],[38,'bridge'],[42,'train']];
 return sites.map(([i,key])=>`<g transform="translate(${board[i].x+44} ${board[i].y-23})" stroke="#64584b" stroke-width="1.2" stroke-linejoin="round">${art[key]}</g>`).join('');
}
