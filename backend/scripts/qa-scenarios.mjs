// End-to-end lifecycle scenarios against a real server on a separate local database (reserva_qa).
// Run from backend/ with: npm run qa
import 'dotenv/config';
import { execSync, spawn } from 'node:child_process';
import fs from 'node:fs';
const u = new URL(process.env.DATABASE_URL.replace(/\$\{(\w+)\}/g, (_, k) => process.env[k]));
if (!['localhost','127.0.0.1'].includes(u.hostname)) throw new Error('not local');
u.pathname = '/reserva_qa';
process.env.DATABASE_URL = u.href; process.env.PGDATABASE='reserva_qa';
Object.assign(process.env,{PORT:'5055',DAILY_CUTOFF_MINUTES:'1439',NODE_ENV:'development'});
execSync('npx prisma db push --skip-generate',{stdio:'pipe',env:process.env});
const { default: prisma } = await import('../src/prisma.js');
const { signToken } = await import('../src/middleware/authGuard.js');
const { signBayToken } = await import('../src/utils/bayToken.js');
const { runReservationSweep } = await import('../src/services/cronService.js');
const { syncBayPositions } = await import('../src/services/bayLayoutService.js');
const { BUSINESS_RULES } = await import('../src/config/constants.js');
{const [{db}]=await prisma.$queryRawUnsafe('select current_database() as db');if(db!=='reserva_qa')throw new Error('wrong db '+db);for(const m of ['auditLog','notification','preBooking','reservation','vehicle','slot','systemSetting'])await prisma[m].deleteMany();await prisma.user.deleteMany();await prisma.zone.deleteMany();}
const log = fs.openSync('qa-server.log','w');
const srv = spawn('node',['src/server.js'],{env:process.env,stdio:['ignore',log,log]});
let pass=0,fail=0; const ok=(c,n,x='')=>{c?pass++:fail++; if(!c) console.log('FAIL',n,typeof x==='string'?x:JSON.stringify(x).slice(0,300));};
const B='http://localhost:5055/api';
for(let i=0;i<40;i++){try{await fetch(B+'/zones');break}catch{await new Promise(r=>setTimeout(r,500))}}
const call=async(user,m,p,body)=>{const r=await fetch(B+p,{method:m,headers:{'Content-Type':'application/json',Authorization:'Bearer '+signToken(user)},...(body?{body:JSON.stringify(body)}:{})});return{s:r.status,...await r.json().catch(()=>({}))}};
try{
const mk=(email,role,x={})=>prisma.user.create({data:{fullName:email,email:email+'@wmsu.edu.ph',passwordHash:'x',role,memberType:'student',status:'active',...x}}).catch(e=>{console.log(e.message);throw e});
const zone=await prisma.zone.create({data:{name:'Campus A Parking',location:'x',capacity:10,latitude:6.912794,longitude:122.060675,operatingHours:'00:00 - 23:59'}});
const zoneB=await prisma.zone.create({data:{name:'Campus B Parking',location:'x',capacity:10,latitude:6.912679,longitude:122.063213,operatingHours:'00:00 - 23:59'}});
const slots=[];for(let i=1;i<=4;i++)slots.push(await prisma.slot.create({data:{zoneId:zone.id,slotNumber:'A1-0'+i,vehicleType:'car',layoutRow:1,layoutCol:i}}));
const sb=await prisma.slot.create({data:{zoneId:zoneB.id,slotNumber:'B1-01',vehicleType:'car'}});
await syncBayPositions(); const S=async i=>prisma.slot.findFirst({where:{id:slots[i].id}});
const admin=await mk('adm','admin'),staff=await mk('stf','staff',{assignedZoneId:zone.id}),staffB=await mk('stfb','staff',{assignedZoneId:zoneB.id});
const d=[],v=[];for(let i=0;i<6;i++){d.push(await mk('drv'+i,'user'));v.push(await prisma.vehicle.create({data:{userId:d[i].id,plateNumber:'QA'+i+'123',type:'car',verificationStatus:'verified',orCrDocument:'x.pdf'}}))}
const T=m=>new Date(Date.now()+m*60000); let n=0;
const R=(i,si,st,a,b,x={})=>prisma.reservation.create({data:{userId:d[i].id,vehicleId:v[i].id,slotId:slots[si].id,startTime:T(a),endTime:T(b),status:st,referenceCode:'WMSU-RES-QA'+(++n),...x}});
const get=id=>prisma.reservation.findUnique({where:{id}});
const clear=async()=>{await prisma.reservation.deleteMany();await prisma.preBooking.deleteMany();await prisma.notification.deleteMany();await prisma.slot.updateMany({data:{status:'available'}})};
const at=(s,m=0,acc=8)=>({lat:s.latitude+m/111320,lng:s.longitude,accuracy:acc});
let r,x; const s0=await S(0);
// --- check in
r=await R(0,0,'reserved',-5,60); const ci=(b,u=d[0],id=r.id)=>call(u,'POST',`/reservations/${id}/check-in`,b);
x=await ci();ok(x.code==='LOCATION_REQUIRED','no location',x);
x=await ci({position:at(s0,500)});ok(x.code==='TOO_FAR_FROM_BAY','far',x);
x=await ci({position:at(s0,500,1e9)});ok(x.code==='LOCATION_INACCURATE','fake accuracy',x);
x=await ci({position:at(s0)});ok(x.code==='BAY_QR_REQUIRED','no qr',x);
x=await ci({position:at(s0),bayToken:signBayToken(slots[1].id)});ok(x.code==='WRONG_BAY','wrong bay',x);
x=await ci({position:at(s0),bayToken:'RVBAY1.1.aaaaaaaaaaaaaaaa'});ok(x.code==='BAY_QR_INVALID','forged',x);
x=await ci({position:{lat:'x'}});ok(x.s===400,'bad body',x);
x=await ci({position:at(s0),bayToken:signBayToken(s0.id)},d[1]);ok(x.s===404,'other driver',x);
const two=await Promise.all([1,2].map(()=>ci({position:at(s0),bayToken:signBayToken(s0.id)})));ok(two.filter(t=>t.s===200).length===1,'double tap check-in',two);
ok((await S(0)).status==='occupied','slot occupied');
// next driver early
let r2=await R(1,0,'reserved',10,70);x=await call(d[1],'POST',`/reservations/${r2.id}/check-in`,{position:at(s0),bayToken:signBayToken(s0.id)});ok(x.code==='BAY_STILL_OCCUPIED','bay shared',x);
// bay blocked
x=await call(d[1],'POST',`/reservations/${r2.id}/bay-blocked`);ok(x.s===200&&(await get(r2.id)).slotId!==s0.id,'bay blocked moves',x);
ok((await S(0)).status==='occupied','still occupied after move');
ok(await prisma.notification.count({where:{type:'bay_blocked',userId:staff.id}})===1,'staff told');
x=await call(d[0],'POST',`/reservations/${r2.id}/bay-blocked`);ok(x.s===404,'bay-blocked idor',x);
// --- check out
x=await call(d[1],'POST',`/reservations/${r.id}/check-out`);ok(x.s===404,'checkout idor',x);
x=await call(d[1],'POST',`/reservations/${r2.id}/check-out`);ok(x.s===400,'checkout before in',x);
x=await call(d[0],'POST',`/reservations/${r.id}/check-out`);let g=await get(r.id);ok(x.s===200&&g.status==='expired'&&g.checkOutMethod==='self'&&g.checkedOutAt&&g.bookedEndTime,'checkout',x);
ok((await S(0)).status==='available','slot freed');
x=await call(d[0],'POST',`/reservations/${r.id}/check-out`);ok(x.s===400,'double checkout',x);
x=await call(staff,'GET','/staff/reservations/leaving');ok(x.count===1,'leaving list',x);
x=await call(staffB,'POST',`/staff/reservations/${r.id}/exit`);ok(x.s===404,'exit other zone',x);
x=await call(d[0],'POST',`/staff/reservations/${r.id}/exit`);ok(x.s===403,'driver exit',x);
x=await call(staff,'POST',`/staff/reservations/${r.id}/exit`);ok(x.s===200&&(await get(r.id)).exitedAt,'exit',x);
x=await call(staff,'POST',`/staff/reservations/${r.id}/exit`);ok(x.s===409,'exit twice',x);
x=await call(staff,'GET','/staff/reservations/leaving');ok(x.count===0,'leaving empty',x);
x=await call(staff,'POST',`/staff/reservations/${r2.id}/exit`);ok(x.s===400,'exit not in',x);
x=await call(staff,'POST',`/staff/reservations/abc/exit`);ok(x.s===400,'exit bad id',x);
// forgot checkout at gate
await clear(); r=await R(0,0,'occupied',-60,30);await prisma.slot.update({where:{id:s0.id},data:{status:'occupied'}});
x=await call(staff,'POST',`/staff/reservations/${r.id}/exit`);g=await get(r.id);ok(x.s===200&&g.checkOutMethod==='gate'&&g.status==='expired'&&g.exitedAt,'gate checkout',x);ok((await S(0)).status==='available','gate frees');
ok(await prisma.notification.count({where:{userId:d[0].id,type:'reservation_expired'}})===1,'receipt');
// overstay
await clear(); r=await R(0,0,'occupied',-60,-20);await prisma.slot.update({where:{id:s0.id},data:{status:'occupied'}}); r2=await R(1,0,'reserved',5,60);
await runReservationSweep();g=await get(r.id);ok(['overstay','expired'].includes(g.status),'overstay',g.status);
if(g.status==='overstay'){ok((await S(0)).status==='occupied','overstay holds bay');ok((await get(r2.id)).slotId!==s0.id,'next moved');ok(await prisma.notification.count({where:{userId:staff.id,type:'reservation_overstay'}})===1,'staff alerted');
x=await call(d[0],'POST',`/reservations/${r.id}/extend`,{extendMinutes:15});ok(x.s===400,'no extend overstay',x);
x=await call(staff,'GET',`/staff/reservations/lookup?q=QA0`);ok(x.reservations[0].status==='overstay','lookup first',x);}
await runReservationSweep();
const cc=await Promise.all([call(d[0],'POST',`/reservations/${r.id}/check-out`),runReservationSweep()]);ok((await get(r.id)).status==='expired','overstay checkout',cc[0]);
await runReservationSweep();ok((await get(r.id)).status==='expired','not resurrected');
// race checkout vs overstay many times
for(let k=0;k<6;k++){await clear();r=await R(0,0,'occupied',-60,-0.01);await Promise.all([call(d[0],'POST',`/reservations/${r.id}/check-out`),runReservationSweep(),call(staff,'POST',`/staff/reservations/${r.id}/exit`)]);g=await get(r.id);
 const a=await prisma.slot.findFirst({where:{id:s0.id}});ok((g.status==='expired'&&a.status==='available')||(g.status==='overstay'&&a.status==='occupied'),'race '+k,[g.status,a.status]);}
// waitlist on future cancel
await clear(); await prisma.slot.updateMany({where:{id:{in:[slots[1].id,slots[2].id,slots[3].id]}},data:{status:'maintenance'}});
r=await R(0,0,'reserved',120,180); await prisma.preBooking.create({data:{userId:d[2].id,vehicleId:v[2].id,zoneId:zone.id,startTime:T(120),endTime:T(180)}});
x=await call(d[0],'PATCH',`/reservations/${r.id}/cancel`);const pb=await prisma.preBooking.findFirst({where:{userId:d[2].id}});ok(pb.status==='notified','waitlist offered on future cancel',pb);
x=await call(d[3],'POST','/reservations',{vehicleId:v[3].id,slotId:s0.id,startTime:T(120).toISOString(),endTime:T(180).toISOString()});ok(x.s===409||/day|Overnight|cannot/.test(x.message),'hold blocks other',x);
x=await call(d[2],'POST','/reservations',{vehicleId:v[2].id,slotId:s0.id,startTime:pb.startTime.toISOString(),endTime:pb.endTime.toISOString()});ok(x.s===201||/day|Overnight|cut|cannot start/.test(x.message),'holder books',x);
// cancel future keeps parked car
await clear(); await R(0,0,'occupied',-30,30);await prisma.slot.update({where:{id:s0.id},data:{status:'occupied'}});r2=await R(1,0,'reserved',60,120);await call(d[1],'PATCH',`/reservations/${r2.id}/cancel`);ok((await S(0)).status==='occupied','cancel keeps parked');
// concurrent booking same slot
await clear(); const st=T(2).toISOString(),en=T(32).toISOString();
const cb=await Promise.all([0,1,2,3].map(i=>call(d[i],'POST','/reservations',{vehicleId:v[i].id,slotId:s0.id,startTime:st,endTime:en})));ok(cb.filter(c=>c.s===201).length<=1&&cb.every(c=>c.s<500),'double book',cb);if(!cb.some(c=>c.s===201))console.log('NOTE book',cb[0].message);
// someone else's vehicle
x=await call(d[4],'POST','/reservations',{vehicleId:v[5].id,slotId:slots[1].id,startTime:st,endTime:en});ok(x.s===404,'others vehicle',x);
// strikes
for(const h of [1,2,3])await R(4,1,'no_show',-60*24*h,-60*24*h+60);x=await call(d[4],'POST','/reservations',{vehicleId:v[4].id,slotId:slots[1].id,startTime:st,endTime:en});ok(x.code==='NO_SHOW_COOLDOWN','strikes',x);
// zone closing relocates
await clear(); r=await R(0,0,'reserved',60,120); x=await call(admin,'PUT',`/zones/${zone.id}`,{status:'closed'});g=await get(r.id);ok(g.slotId===sb.id||g.status==='cancelled','zone close',[x,g]);await call(admin,'PUT',`/zones/${zone.id}`,{status:'open'});
// maintenance w/ parked
await clear(); await R(0,0,'occupied',-10,30);await prisma.slot.update({where:{id:s0.id},data:{status:'occupied'}});x=await call(admin,'PUT',`/slots/${s0.id}`,{status:'maintenance'});ok(x.s===409,'maint parked',x);
// suspend with parked car
x=await call(admin,'PATCH',`/admin/users/${d[0].id}/status`,{status:'suspended',reason:'qa'});ok(x.s===200,'suspend',x);x=await call(d[0],'GET','/auth/me');ok(x.s===403,'suspended 403',x);
x=await call(staff,'POST',`/staff/reservations/${(await prisma.reservation.findFirst({where:{userId:d[0].id}})).id}/exit`);ok(x.s===200,'guard exits suspended driver',x);
// rbac sweep
for(const p of ['/admin/dashboard','/admin/settings','/admin/audit-logs',`/admin/zones/${zone.id}/bay-tokens`]){x=await call(d[1],'GET',p);ok(x.s===403,'driver '+p,x);x=await call(staff,'GET',p);ok(x.s===403,'staff '+p,x);x=await call(admin,'GET',p);ok(x.s===200,'admin '+p,x);}
x=await call(staffB,'POST','/staff/bays/scan',{token:signBayToken(s0.id)});ok(x.s===403,'bay scan other zone',x);
x=await call(staff,'POST','/staff/bays/scan',{});ok(x.s===400,'bay scan empty',x);
for(const p of ['/reservations/999999','/reservations/abc','/slots?search[]=1','/zones/abc']){x=await call(d[1],'GET',p);ok(x.s<500,'5xx '+p,x)}
x=await call(d[1],'POST','/reservations',{});ok(x.s===400,'empty',x);
x=await call(admin,'PATCH','/admin/settings',{REQUIRE_BAY_QR:0});ok(x.s===200,'setting 0',x);await clear();r=await R(1,0,'reserved',-5,60);x=await ci({position:at(s0)},d[1],r.id);ok(x.s===200,'no-QR mode',x);
// rate limit last
let last;for(let i=0;i<45;i++)last=await call(d[5],'PATCH','/reservations/1/cancel');ok(last.s===429,'rate limit',last);x=await call(d[2],'PATCH','/reservations/1/cancel');ok(x.s===404,'per-user',x);
}catch(e){fail++;console.log('CRASH',e.stack)}
console.log({pass,fail});
srv.kill();await prisma.$disconnect();process.exit(fail ? 1 : 0);
