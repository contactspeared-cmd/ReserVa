// End-to-end lifecycle scenarios against a real server on a separate local database (reserva_qa).
// Run from backend/ with: npm run qa
import 'dotenv/config';
import { execSync, spawn } from 'node:child_process';
import fs from 'node:fs';
const u = new URL(process.env.DATABASE_URL.replace(/\$\{(\w+)\}/g, (_, k) => process.env[k]));
if (!['localhost','127.0.0.1'].includes(u.hostname)) throw new Error('not local');
u.pathname = '/reserva_qa';
process.env.DATABASE_URL = u.href; process.env.PGDATABASE='reserva_qa';
Object.assign(process.env,{PORT:'5055',DAILY_CUTOFF_MINUTES:'1439',EXTENSION_CUTOFF_MINUTES:'1439',CAMPUS_CLOSE_MINUTES:'1439',NODE_ENV:'development'});
execSync('npx prisma db push --skip-generate',{stdio:'pipe',env:process.env});
const { default: prisma } = await import('../src/prisma.js');
const { signToken } = await import('../src/middleware/authGuard.js');
const { signBayToken } = await import('../src/utils/bayToken.js');
const { runReservationSweep } = await import('../src/services/cronService.js');
const { syncBayPositions } = await import('../src/services/bayLayoutService.js');
const { BUSINESS_RULES } = await import('../src/config/constants.js');
{const [{db}]=await prisma.$queryRawUnsafe('select current_database() as db');if(db!=='reserva_qa')throw new Error('wrong db '+db);for(const m of ['accessRequest','auditLog','notification','preBooking','reservation','vehicle','slot','systemSetting'])await prisma[m].deleteMany();await prisma.user.deleteMany();await prisma.zone.deleteMany();}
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
x=await ci({position:{lat:'x'}});ok(x.s===400,'bad body',x);
x=await ci({position:at(s0)},d[1]);ok(x.s===404,'other driver',x);
const two=await Promise.all([1,2].map(()=>ci({position:at(s0)})));ok(two.filter(t=>t.s===200).length===1,'double tap check-in',two);
ok((await S(0)).status==='occupied','slot occupied');
// next driver early
let r2=await R(1,0,'reserved',10,70);x=await call(d[1],'POST',`/reservations/${r2.id}/check-in`,{position:at(s0)});ok(x.code==='BAY_STILL_OCCUPIED','bay shared',x);
// bay blocked
x=await call(d[1],'POST',`/reservations/${r2.id}/bay-blocked`);ok(x.s===200&&(await get(r2.id)).slotId!==s0.id,'bay blocked moves',x);
ok((await S(0)).status==='occupied','still occupied after move');
ok(await prisma.notification.count({where:{type:'staff_bay_blocked',userId:staff.id}})===1,'staff told');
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
if(g.status==='overstay'){ok((await S(0)).status==='occupied','overstay holds bay');ok((await get(r2.id)).slotId!==s0.id,'next moved');ok(await prisma.notification.count({where:{userId:staff.id,type:'staff_overstay'}})===1,'staff alerted');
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
x=await call(admin,'PATCH','/admin/settings',{CHECKIN_RADIUS_M:40});ok(x.s===200,'settings',x);
// ===== leaving: forgotten, mistaken and early check-outs
const park=(i,a,b,st='occupied',o={})=>R(i,0,st,a,b,{checkedInAt:T(a),...o});
const taken=()=>prisma.slot.update({where:{id:s0.id},data:{status:'occupied'}});
await prisma.user.updateMany({data:{status:'active'}});
const full=()=>prisma.slot.updateMany({where:{id:{not:s0.id}},data:{status:'maintenance'}});
const be=(u,id,m=0)=>call(u,'POST',`/reservations/${id}/bay-empty`,{position:at(s0,m)});
// blocked driver, nowhere else to go: never a no-show, never cancelled
await clear();await full();let o1=await park(0,-120,-40,'overstay');await taken();let w=await R(1,0,'reserved',-30,60);
await runReservationSweep();await runReservationSweep();g=await get(w.id);ok(g.status==='reserved'&&g.graceFrom,'blocked stays reserved',g.status);
x=await ci({position:at(s0)},d[1],w.id);ok(x.code==='BAY_STILL_OCCUPIED','blocked told why',x);
x=await be(d[1],w.id,500);ok(x.code==='TOO_FAR_FROM_BAY'&&(await get(o1.id)).status==='overstay','bay-empty from far',x);
x=await be(d[2],w.id);ok(x.s===404,'bay-empty idor',x);
x=await be(d[1],w.id);ok(x.s===200,'bay-empty',x);g=await get(o1.id);ok(g.status==='expired'&&g.checkOutMethod==='next_driver','old closed',g);ok((await get(w.id)).status==='occupied'&&(await S(0)).status==='occupied','new parked');
x=(await prisma.notification.findMany({where:{userId:d[0].id,type:'reservation_expired'}}))[0];ok(/next driver/.test(x?.message),'previous told',x);
// previous leaves late by itself: waiting driver still has time
await clear();await full();o1=await park(0,-120,-40,'overstay');await taken();w=await R(1,0,'reserved',-30,60);await runReservationSweep();await call(d[0],'POST',`/reservations/${o1.id}/check-out`);await runReservationSweep();x=await ci({position:at(s0)},d[1],w.id);ok(x.s===200,'late check-in after blocked',x);
// bay never frees
await clear();await full();await park(0,-120,-61,'overstay');await taken();w=await R(1,0,'reserved',-60,-1);await runReservationSweep();ok((await get(w.id)).status==='cancelled','never free is not a no-show',(await get(w.id)).status);
// real no-show still counts
await clear();w=await R(1,0,'reserved',-30,60);await runReservationSweep();ok((await get(w.id)).status==='no_show','real no-show');
// still within the previous booking
await clear();await park(0,-60,5);await taken();w=await R(1,0,'reserved',5,60);x=await be(d[1],w.id);ok(x.code==='BAY_STILL_BOOKED','not before they end',x);x=await call(staff,'POST',`/staff/reservations/${w.id}/bay-empty`);ok(x.s===200,'staff may',x);x=await call(staffB,'POST',`/staff/reservations/${w.id}/bay-empty`);ok(x.s===404,'other staff may not',x);
// too early must not close anyone
await clear();o1=await park(0,-60,-1,'overstay');await taken();w=await R(1,0,'reserved',90,120);x=await be(d[1],w.id);ok(x.code==='CHECKIN_TOO_EARLY'&&(await get(o1.id)).status==='overstay','early bay-empty harmless',x);
// grace before others are moved
await clear();await prisma.slot.updateMany({data:{status:'available'}});await park(0,-60,-1,'overstay');await taken();w=await R(1,0,'reserved',10,60);await runReservationSweep();ok((await get(w.id)).slotId===s0.id,'grace before moving');
// undo
await clear();o1=await park(0,-30,30);await taken();const undo=(u=d[0],id=o1.id)=>call(u,'POST',`/reservations/${id}/undo-check-out`);
await prisma.preBooking.create({data:{userId:d[2].id,vehicleId:v[2].id,zoneId:zone.id,slotId:s0.id,startTime:T(-5),endTime:T(60)}});
x=await call(d[0],'POST',`/reservations/${o1.id}/check-out`);ok((await prisma.preBooking.findFirst()).status==='waiting','offer waits for undo');
x=await undo(d[1]);ok(x.s===404,'undo idor',x);x=await undo();g=await get(o1.id);ok(x.s===200&&g.status==='occupied'&&!g.checkedOutAt&&g.endTime.getTime()===o1.endTime.getTime()&&!g.waitlistOfferAt&&(await S(0)).status==='occupied','undo',x);
x=await undo();ok(x.s===400,'undo twice',x);
await call(d[0],'POST',`/reservations/${o1.id}/check-out`);await prisma.reservation.update({where:{id:o1.id},data:{checkedOutAt:T(-3),waitlistOfferAt:T(-1),endTime:T(-3)}});await runReservationSweep();
x=await prisma.preBooking.findFirst();ok(x.status==='notified','mid-window waitlist offer',x);ok(new Date(JSON.parse((await prisma.notification.findFirst({where:{type:'waitlist_slot_available'}})).data).startTime)>=T(-2),'offer starts now');
x=await undo();ok(x.code==='UNDO_EXPIRED','undo too late',x);
await clear();o1=await park(0,-30,30);await taken();await call(d[0],'POST',`/reservations/${o1.id}/check-out`);await R(1,0,'reserved',-1,30);x=await undo();ok(x.code==='BAY_TAKEN','undo when taken',x);
// undo vs new booking race
for(let k=0;k<4;k++){await clear();o1=await park(0,-30,60);await taken();await call(d[0],'POST',`/reservations/${o1.id}/check-out`);const z=await Promise.all([undo(),call(d[3],'POST','/reservations',{vehicleId:v[3].id,slotId:s0.id,startTime:T(1).toISOString(),endTime:T(31).toISOString()})]);ok(z.filter(q=>q.s<300).length===1,'undo/book race',z.map(q=>q.s+q.message));}
// leave before start
await clear();o1=await R(0,0,'occupied',10,60,{checkedInAt:T(-2)});await taken();await call(d[0],'POST',`/reservations/${o1.id}/check-out`);g=await get(o1.id);ok(g.endTime>=g.startTime,'end not before start',g);
// extending
await clear();o1=await park(0,-30,10);await taken();await runReservationSweep();await call(d[0],'POST',`/reservations/${o1.id}/extend`,{extendMinutes:30});ok(!(await get(o1.id)).reminderSentAt,'reminder re-armed');
await clear();o1=await park(0,-60,-5,'overstay');await taken();x=await call(d[0],'POST',`/reservations/${o1.id}/extend`,{extendMinutes:30});ok(x.s===200&&(await get(o1.id)).status==='occupied','extend overstay',x);
await clear();o1=await park(0,-60,-5,'overstay');await taken();await R(1,0,'reserved',5,60);x=await call(d[0],'POST',`/reservations/${o1.id}/extend`,{extendMinutes:30});ok(x.s===409,'no extend when needed',x);
// blocked report names the last car
await clear();await R(0,0,'expired',-60,-10,{checkedOutAt:T(-10),checkOutMethod:'self'});w=await R(1,0,'reserved',-5,60);await call(d[1],'POST',`/reservations/${w.id}/bay-blocked`);x=await prisma.notification.findFirst({where:{type:'staff_bay_blocked'}});ok(/QA0123/.test(x?.message),'names last car',x);
// gate + misuse
await clear();o1=await R(0,0,'expired',-900,-800,{checkedOutAt:T(-800),checkOutMethod:'self'});x=await call(staff,'POST',`/staff/reservations/${o1.id}/exit`);ok(x.s===400,'old exit',x);
w=await R(1,0,'reserved',-30,60);x=await call(staff,'PATCH',`/staff/reservations/${w.id}/status`,{status:'expired'});ok(x.s===400,'cannot complete unarrived',x);
// reports in campus time
await clear();await prisma.reservation.create({data:{userId:d[0].id,vehicleId:v[0].id,slotId:s0.id,startTime:new Date('2026-12-09T23:30:00Z'),endTime:new Date('2026-12-10T03:30:00Z'),checkedInAt:new Date('2026-12-09T23:30:00Z'),checkedOutAt:new Date('2026-12-10T00:30:00Z'),status:'expired',checkOutMethod:'self',referenceCode:'WMSU-RES-RPT'}});x=await call(admin,'GET','/admin/reports?from=2026-12-10&to=2026-12-10');ok(x.hours?.[7]?.n===1&&x.totals.total===1&&x.averageMinutes===60,'report',[x.hours?.filter(h=>h.n),x.totals,x.averageMinutes,x.message]);
await clear();
// ===== staff running several zones
const setZones=(ids,role='staff')=>call(admin,'PATCH',`/admin/users/${staffB.id}/role`,{role,zoneIds:ids});
r=await R(0,0,'reserved',-1,60);
x=await call(staffB,'GET','/staff/reservations/lookup?q='+r.referenceCode);ok(x.count===0&&x.elsewhere?.name===zone.name,'other zone named',x);
x=await call(staffB,'GET','/staff/reservations?zoneId='+zone.id);ok(x.s===403,'unassigned zone refused',x);
x=await setZones([]);ok(x.s===400,'staff needs a zone',x);x=await setZones([zoneB.id,999999]);ok(x.s===404,'unknown zone',x);
x=await setZones([zoneB.id,zone.id,zone.id]);ok(x.s===200&&x.user.zones.length===2,'two zones',x);
x=await call(staffB,'GET','/auth/me');ok(x.user?.zones?.length===2,'me zones',x);
x=await call(staffB,'GET','/staff/reservations?status=active&zoneId='+zone.id);ok(x.s===200&&x.reservations[0]?.user?.fullName,'sees drivers in second zone',x);
x=await call(staffB,'GET','/staff/reservations?zoneId='+zoneB.id);ok(x.s===200&&x.count===0,'scoped to one zone',x);
x=await call(staffB,'GET','/staff/reservations/lookup?q='+r.referenceCode+'&zoneId='+zoneB.id);ok(x.count===1,'scan finds any own zone',x);
x=await call(staffB,'PATCH',`/staff/reservations/${r.id}/status?zoneId=${zoneB.id}`,{status:'occupied'});ok(x.s===200,'check in across own zones',x);
x=await call(staffB,'POST','/staff/bays/scan',{token:signBayToken(s0.id)});ok(x.s===200,'bay sticker second zone',x);
x=await call(admin,'GET','/admin/users?role=staff');ok(x.users.find(q=>q.id===staffB.id)?.zones.length===2,'admin list zones',x);
x=await setZones([zoneB.id]);x=await call(staffB,'GET','/staff/reservations?zoneId='+zone.id);ok(x.s===403,'zone removed',x);
x=await call(staffB,'POST',`/staff/reservations/${r.id}/exit`);ok(x.s===404,'no longer theirs',x);
x=await call(staff,'GET','/staff/reservations');ok(x.s===200&&x.count===1,'older single-zone staff still work',x);
x=await call(admin,'POST','/admin/users',{firstName:'Q',lastName:'A',email:'qa.multi@wmsu.edu.ph',role:'staff',zoneIds:[zone.id,zoneB.id]});ok(x.s===201&&(await prisma.user.findFirst({where:{email:'qa.multi@wmsu.edu.ph'},include:{staffZones:true}})).staffZones.length===2,'create with zones',x);
x=await setZones([zoneB.id],'user');ok(x.s===200&&x.user.zones.length===0,'demoted loses zones',x);
await clear();
// ===== one extension, then staff decide
await prisma.user.update({where:{id:staffB.id},data:{role:'staff',assignedZoneId:zoneB.id}});
// fresh drivers: the booking rate limit is per account
for(const i of [0,1]){d[i]=await mk('fresh'+i,'user');v[i]=await prisma.vehicle.create({data:{userId:d[i].id,plateNumber:'FR'+i+'123',type:'car',verificationStatus:'verified',orCrDocument:'x.pdf'}})}
const ext=(u,id,m)=>call(u,'POST',`/reservations/${id}/extend`,{extendMinutes:m});
await clear();o1=await park(0,-60,10);await taken();x=await ext(d[0],o1.id,180);ok(x.s===400,'over 2h refused',x);
x=await ext(d[0],o1.id,30);g=await get(o1.id);ok(x.s===200&&g.extendedAt&&g.originalEndTime.getTime()===o1.endTime.getTime(),'extends once',x);
x=await ext(d[0],o1.id,15);ok(x.code==='ALREADY_EXTENDED','not twice',x);
await clear();o1=await park(0,-60,10);await taken();x=await Promise.all([ext(d[0],o1.id,15),ext(d[0],o1.id,15)]);ok(x.filter(q=>q.s===200).length===1,'double tap extends once',x.map(q=>q.s));
// running late: the extension holds the bay
await clear();w=await R(1,0,'reserved',-10,60);x=await ext(d[1],w.id,30);g=await get(w.id);ok(x.s===200&&g.graceFrom>T(15),'late extend',x);
await prisma.reservation.update({where:{id:w.id},data:{startTime:T(-35),graceFrom:T(-5)}});await runReservationSweep();ok((await get(w.id)).status==='reserved','held while late');x=await ci({position:at(s0)},d[1],w.id);ok(x.s===200,'late check-in',x);
// long stay (2 hours past the booked end)
const stay=(u,b)=>call(u,'POST',`/staff/reservations/${o1.id}/stay`,b);const iso=m=>T(m).toISOString();
const ls=async()=>(await call(staff,'GET','/staff/reservations/long-stays')).count;
await clear();o1=await park(0,-200,-60,'overstay');await taken();await runReservationSweep();ok(await ls()===0&&!(await get(o1.id)).longStayAlertedAt,'1h past: not yet');
const md=t=>new Date(t).toLocaleDateString('en-CA',{timeZone:'Asia/Manila'});
if(md(T(-125))===md(T(60))){await clear();o1=await park(0,-240,-125,'overstay');await taken();await runReservationSweep();await runReservationSweep();ok(await ls()===1,'2h past: staff asked',await ls());
ok(await prisma.notification.count({where:{type:'staff_long_stay',userId:staff.id}})===1&&await prisma.notification.count({where:{type:'reservation_long_stay',userId:d[0].id}})===1,'warned once each');
x=await stay(staffB,{decision:'leave'});ok(x.s===404,'other zone staff refused',x);
x=await stay(d[0],{decision:'allow',until:iso(30),note:'self'});ok(x.s===403,'driver cannot approve self',x);
x=await stay(staff,{decision:'allow',until:iso(30)});ok(x.s===400,'allow needs a reason',x);
x=await stay(staff,{decision:'allow',until:iso(24*60),note:'overnight'});ok(x.code==='AFTER_CLOSING','never past closing',x);
x=await stay(staff,{decision:'allow',until:iso(-5),note:'past'});ok(x.code==='INVALID_UNTIL','not in the past',x);
w=await R(1,0,'reserved',20,50);x=await stay(staff,{decision:'allow',until:iso(30),note:'Faculty meeting ran over'});g=await get(o1.id);ok(x.s===200&&g.status==='occupied'&&g.endTime>T(25),'let stay',x);ok((await get(w.id)).slotId!==s0.id&&/moved/.test(x.message),'next booking moved',x);
await runReservationSweep();ok(await ls()===0&&(await get(o1.id)).status==='occupied','no alert while allowed');
await prisma.reservation.update({where:{id:o1.id},data:{endTime:T(-1)}});await runReservationSweep();ok(await ls()===1,'asked again after the allowed time');
x=await stay(staff,{decision:'leave',note:'Event parking needed'});ok(x.s===200&&(await prisma.notification.findFirst({where:{userId:d[0].id,title:'Please move your car now'}})),'ask to leave',x);
x=await ext(d[0],o1.id,60);ok(x.s>=400,'no extend after that',x);x=await call(d[0],'POST',`/reservations/${o1.id}/request-stay`,{reason:'please'});ok(x.code==='ASKED_TO_LEAVE','no request after that',x);
x=await call(d[0],'POST',`/reservations/${o1.id}/check-out`);ok(x.s===200&&await ls()===0,'then leaves',x);
x=await stay(staff,{decision:'allow',until:iso(30),note:'gone'});ok(x.code==='NOT_PARKED','nothing to decide once gone',x);}
// asking staff
await clear();o1=await park(0,-60,10);await taken();const ask=(u,reason)=>call(u,'POST',`/reservations/${o1.id}/request-stay`,{reason});
x=await ask(d[1],'class');ok(x.s===404,'ask idor',x);x=await ask(d[0],'');ok(x.s===400,'ask needs reason',x);x=await ask(d[0],'Class until 7 PM');ok(x.s===200&&await ls()===1,'asks',x);x=await ask(d[0],'again');ok(x.s===409,'asks once',x);
// campus closing
{const {BUSINESS_RULES:BR}=await import('../src/config/constants.js');const {campusTimeOn}=await import('../src/utils/time.js');const mins=Math.floor((Date.now()-campusTimeOn(new Date(),0))/60000);
if(mins>10&&mins<1400){await clear();o1=await park(0,-30,5);await taken();BR.CAMPUS_CLOSE_MINUTES=mins+20;await runReservationSweep();await runReservationSweep();ok(await prisma.notification.count({where:{userId:d[0].id,type:'reservation_closing'}})===1&&await ls()===0,'closing warning once');
BR.CAMPUS_CLOSE_MINUTES=mins-1;await runReservationSweep();await runReservationSweep();ok(await ls()===1&&(await prisma.notification.findMany({where:{userId:staff.id,title:'Car still here after closing'}})).length===1,'after closing: staff told at once');BR.CAMPUS_CLOSE_MINUTES=1439;}}
// faculty
const fac=(u,ids,isFaculty)=>call(u,'PATCH','/admin/users/faculty',{ids,isFaculty});
x=await fac(staff,[d[0].id],true);ok(x.s===403,'staff cannot grant faculty',x);x=await fac(d[0],[d[0].id],true);ok(x.s===403,'driver cannot grant faculty',x);
x=await fac(admin,[],true);ok(x.s===400,'faculty needs accounts',x);x=await fac(admin,[d[0].id,d[1].id],true);ok(x.updated===2,'grant faculty to several',x);x=await fac(admin,[d[0].id],true);ok(x.updated===0,'grant twice is harmless',x);await fac(admin,[d[1].id],false);
x=await call(d[0],'GET','/auth/me');ok(x.user.isFaculty===true,'me faculty',x);x=await call(d[0],'PATCH','/auth/me',{isFaculty:true,role:'admin'});ok((await prisma.user.findUnique({where:{id:d[0].id}})).role==='user','no self-promotion');
const {campusTimeOn:cto}=await import('../src/utils/time.js');const closeAt=cto(new Date(),1439);
if(md(T(-240))===md(T(60))){await clear();o1=await park(0,-240,-1);await taken();await runReservationSweep();await runReservationSweep();g=await get(o1.id);ok(g.status==='occupied'&&g.endTime.getTime()===closeAt.getTime(),'faculty stay parked',g);ok(await prisma.notification.count({where:{userId:d[0].id}})===0&&await ls()===0,'no warnings for faculty');
await prisma.reservation.update({where:{id:o1.id},data:{originalEndTime:T(-200)}});await runReservationSweep();ok(await ls()===0,'no long-stay call for faculty');
x=await call(d[0],'POST',`/reservations/${o1.id}/check-out`);ok(x.s===200,'faculty checks out',x);
await clear();o1=await park(0,-60,-1);await taken();w=await R(1,0,'reserved',30,60);await runReservationSweep();ok((await get(o1.id)).endTime.getTime()===w.startTime.getTime(),'faculty yield to the next booking');
await clear();o1=await park(1,-60,-1);await taken();await runReservationSweep();ok((await get(o1.id)).status==='overstay','others still overstay');
await clear();o1=await park(0,-60,-1,'occupied',{stayDecision:'leave'});await taken();await runReservationSweep();ok((await get(o1.id)).status==='overstay','faculty told to leave is not kept');}
x=await call(admin,'PATCH','/admin/settings',{EXTENSION_CUTOFF_MINUTES:600});ok(x.s===400,'times stay in order',x);
await clear();
// ===== accounts by approval
const pub=async(path,body)=>{const r=await fetch(B+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});return{s:r.status,...await r.json().catch(()=>({}))}};
const form=(o={})=>({firstName:'Ana',lastName:'Reyes',email:'ana.reyes@wmsu.edu.ph',idNumber:'2022-00001',phone:'09171234567',applicantType:'student',permittedBy:'Dean Cruz',reason:'I live two hours away',...o});
x=await pub('/auth/register',form({password:'Aa1!aaaa'}));ok(x.s===404,'open sign-up is gone',x);
x=await pub('/auth/request-access',form({email:'ana@gmail.com'}));ok(x.s===400,'not wmsu',x);
x=await pub('/auth/request-access',form({permittedBy:''}));ok(x.s===400,'student needs who permitted',x);
x=await pub('/auth/request-access',form({role:'admin',status:'approved',isFaculty:true,userId:admin.id}));ok(x.s===202,'request',x);const reply=x.message;
x=await pub('/auth/request-access',form({reason:'someone else overwriting',phone:'09999999999'}));let q1=await prisma.accessRequest.findMany({where:{email:'ana.reyes@wmsu.edu.ph'}});ok(x.s===202&&x.message===reply&&q1.length===1&&q1[0].phone==='09171234567'&&q1[0].status==='pending'&&!q1[0].userId,'duplicate ignored, nothing extra accepted',q1);
x=await pub('/auth/request-access',form({email:d[0].email}));ok(x.message===reply&&await prisma.accessRequest.count({where:{email:d[0].email}})===0,'existing account not revealed',x);
x=await pub('/auth/request-access',form({email:'ANA.REYES@WMSU.EDU.PH'}));ok(await prisma.accessRequest.count()===1,'case ignored');
ok(await prisma.user.count({where:{email:'ana.reyes@wmsu.edu.ph'}})===0,'no account before approval');x=await pub('/auth/login',{email:'ana.reyes@wmsu.edu.ph',password:'Aa1!aaaa'});ok(x.s===401,'no sign-in before approval',x);
x=await pub('/auth/forgot-password',{email:'ana.reyes@wmsu.edu.ph'});ok(x.s===200,'no reset before approval',x);
ok(await prisma.notification.count({where:{userId:admin.id,type:'admin_access_request'}})===1,'admin told once');
const id1=q1[0].id;for(const u of [staff,d[0]]){x=await call(u,'GET','/admin/access-requests');ok(x.s===403,'only admins see',x);x=await call(u,'POST',`/admin/access-requests/${id1}/approve`,{permitUntil:'2099-01-01'});ok(x.s===403,'only admins approve',x);}
x=await call(admin,'GET','/admin/access-requests');ok(x.requests?.length===1&&x.counts.pending===1&&!('pendingEmail' in x.requests[0]),'admin list',x);
const ap=(i,b)=>call(admin,'POST',`/admin/access-requests/${i}/approve`,b);
x=await ap(id1,{});ok(x.code==='PERMIT_REQUIRED','student needs end date',x);x=await ap(id1,{permitUntil:'2020-01-01'});ok(x.code==='INVALID_DATE','past date',x);x=await ap(id1,{permitUntil:'garbage'});ok(x.code==='INVALID_DATE','bad date',x);x=await ap(id1,{permitUntil:'2099-01-01',isFaculty:true});ok(x.s===400,'student is not faculty',x);x=await ap(999999,{});ok(x.s===404,'unknown request',x);
ok((await prisma.accessRequest.findUnique({where:{id:id1}})).status==='pending','still pending after refusals');
const day=n=>new Date(Date.now()+n*86400000).toLocaleDateString('en-CA',{timeZone:'Asia/Manila'});
x=await Promise.all([1,2,3].map(()=>ap(id1,{permitUntil:day(30)})));const okd=x.filter(q=>q.s===200);ok(okd.length===1&&await prisma.user.count({where:{email:'ana.reyes@wmsu.edu.ph'}})===1,'approve at once makes one account',x.map(q=>q.s));
const ana=await prisma.user.findUnique({where:{email:'ana.reyes@wmsu.edu.ph'}});ok(ana.role==='user'&&ana.memberType==='student'&&!ana.isFaculty&&ana.permitUntil>new Date(),'account details',ana);
x=await call(admin,'POST',`/admin/access-requests/${id1}/decline`,{reason:'changed my mind'});ok(x.code==='ALREADY_DECIDED','cannot decline after approving',x);
const tok=l=>new URL(l).searchParams.get('token');const old=tok(okd[0].setupLink);x=await call(admin,'POST',`/admin/access-requests/${id1}/resend`);const fresh=tok(x.setupLink);
const pw={password:'Str0ng!pass',confirmPassword:'Str0ng!pass'};x=await pub('/auth/reset-password',{token:old,...pw});ok(x.s===400,'old link dies after resend',x);x=await pub('/auth/reset-password',{token:fresh,...pw});ok(x.s===200,'link sets password',x);x=await pub('/auth/reset-password',{token:fresh,...pw});ok(x.s===400,'link works once',x);
x=await pub('/auth/login',{email:'ana.reyes@wmsu.edu.ph',password:'Str0ng!pass'});ok(x.s===200&&x.user.permitUntil,'signs in',x);x=await call(admin,'POST',`/admin/access-requests/${id1}/resend`);ok(x.code==='ALREADY_SET_UP','no resend once set up',x);
// declined, then asks again
await pub('/auth/request-access',form({email:'ben@wmsu.edu.ph'}));const rb=await prisma.accessRequest.findFirst({where:{email:'ben@wmsu.edu.ph'}});x=await call(admin,'POST',`/admin/access-requests/${rb.id}/decline`,{reason:''});ok(x.s===400,'decline needs reason',x);x=await call(admin,'POST',`/admin/access-requests/${rb.id}/decline`,{reason:'Dean did not confirm'});ok(x.s===200&&await prisma.user.count({where:{email:'ben@wmsu.edu.ph'}})===0,'declined makes no account',x);x=await ap(rb.id,{permitUntil:day(5)});ok(x.code==='ALREADY_DECIDED','no approve after decline',x);
await pub('/auth/request-access',form({email:'ben@wmsu.edu.ph'}));ok(await prisma.accessRequest.count({where:{email:'ben@wmsu.edu.ph',status:'pending'}})===1,'can ask again');
await prisma.accessRequest.update({where:{id:rb.id},data:{decidedAt:T(-60*24*31)}});await runReservationSweep();ok(!await prisma.accessRequest.findUnique({where:{id:rb.id}}),'old declined deleted');
// approved while an admin already made the account by hand
await prisma.user.create({data:{fullName:'Ben',email:'ben@wmsu.edu.ph',passwordHash:'x',role:'user',memberType:'user',status:'active'}});const rb2=await prisma.accessRequest.findFirst({where:{email:'ben@wmsu.edu.ph'}});x=await ap(rb2.id,{permitUntil:day(5)});ok(x.code==='ACCOUNT_EXISTS'&&(await prisma.accessRequest.findUnique({where:{id:rb2.id}})).status==='pending','existing account left alone',x);
// faculty
await pub('/auth/request-access',form({email:'prof@wmsu.edu.ph',applicantType:'faculty',permittedBy:''}));const rf=await prisma.accessRequest.findFirst({where:{email:'prof@wmsu.edu.ph'}});x=await ap(rf.id,{isFaculty:true});const prof=await prisma.user.findUnique({where:{email:'prof@wmsu.edu.ph'}});ok(x.s===200&&prof.isFaculty&&!prof.permitUntil,'faculty approved, no end date',x);
// permission end date
await clear();const av=await prisma.vehicle.create({data:{userId:ana.id,plateNumber:'ANA123',type:'car',verificationStatus:'verified',orCrDocument:'x.pdf'}});const bk=(m=2)=>call(ana,'POST','/reservations',{vehicleId:av.id,slotId:s0.id,startTime:T(m).toISOString(),endTime:T(m+30).toISOString()});
await prisma.user.update({where:{id:ana.id},data:{permitUntil:T(-1)}});x=await bk();ok(x.code==='PERMIT_ENDED','no booking after permission ends',x);x=await call(ana,'GET','/auth/me');ok(x.s===200,'can still sign in',x);x=await call(staff,'POST','/staff/walk-ins',{vehicleId:av.id,durationMinutes:30});ok(x.code==='PERMIT_ENDED','no walk-in either',x);
r=await prisma.reservation.create({data:{userId:ana.id,vehicleId:av.id,slotId:s0.id,startTime:T(-60),endTime:T(30),status:'occupied',referenceCode:'WMSU-RES-ANA'}});await taken();x=await call(ana,'POST',`/reservations/${r.id}/check-out`);ok(x.s===200,'can still check out',x);
await clear();x=await call(d[0],'PATCH',`/admin/users/${ana.id}/permit`,{permitUntil:day(99)});ok(x.s===403,'drivers cannot renew',x);x=await call(admin,'PATCH',`/admin/users/${ana.id}/permit`,{permitUntil:day(60)});ok(x.s===200,'renew',x);x=await bk();ok(x.s===201,'books after renewal',x);
x=await call(admin,'PATCH',`/admin/users/${ana.id}/permit`,{permitUntil:day(0)});ok((await get((await prisma.reservation.findFirst({where:{userId:ana.id}})).id)).status==='reserved','today is included',x);
await prisma.reservation.updateMany({where:{userId:ana.id},data:{startTime:T(60*24*3),endTime:T(60*24*3+30)}});x=await call(admin,'PATCH',`/admin/users/${ana.id}/permit`,{permitUntil:day(1)});ok((await prisma.reservation.findFirst({where:{userId:ana.id}})).status==='cancelled','later bookings cancelled',x);
await runReservationSweep();await runReservationSweep();ok(await prisma.notification.count({where:{userId:ana.id,title:'Your parking permission ends soon'}})===1,'ending-soon reminder once');
x=await call(admin,'PATCH',`/admin/users/${ana.id}/permit`,{permitUntil:null});ok(x.s===200&&!(await prisma.user.findUnique({where:{id:ana.id}})).permitUntil,'no end date',x);
x=await call(d[1],'POST','/reservations',{vehicleId:v[1].id,slotId:slots[1].id,startTime:T(2).toISOString(),endTime:T(32).toISOString()});ok(x.s===201,'existing accounts unaffected',x);
await clear();
// rate limit last
let last;for(let i=0;i<45;i++)last=await call(d[5],'PATCH','/reservations/1/cancel');ok(last.s===429,'rate limit',last);x=await call(d[2],'PATCH','/reservations/1/cancel');ok(x.s===404,'per-user',x);
}catch(e){fail++;console.log('CRASH',e.stack)}
console.log({pass,fail});
srv.kill();await prisma.$disconnect();process.exit(fail ? 1 : 0);
