 const {onCall, HttpsError} = require("firebase-functions/v2/https");
const {initializeApp} = require("firebase-admin/app");
const {getFirestore, FieldValue, Timestamp} = require("firebase-admin/firestore");
const {getAuth} = require("firebase-admin/auth");
initializeApp();
const db = getFirestore();
const auth = getAuth();

const LIB_COORDS = {
  prempeh: [6.67493,-1.57123], engineering: [6.67455,-1.56985],
  science: [6.67715,-1.57015], architecture: [6.67685,-1.57255],
  art: [6.67620,-1.57310], law: [6.67405,-1.57305],
  business: [6.67380,-1.57220], pharmacy: [6.67490,-1.56850],
  agriculture: [6.67580,-1.56890], health: [6.67510,-1.56780],
  humanities: [6.67320,-1.57280], idl: [6.67290,-1.57150],
  forestry: [6.67590,-1.56810], grinds: [6.67420,-1.57180],
};
function distM(lat1,lon1,lat2,lon2){
  const R=6371000; const dLat=(lat2-lat1)*Math.PI/180; const dLon=(lon2-lon1)*Math.PI/180;
  const a=Math.sin(dLat/2)**2+Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*Math.sin(dLon/2)**2;
  return R*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));
}
function validateLocation(lat, lng, accuracy) {
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 ||
      !Number.isFinite(lng) || lng < -180 || lng > 180 ||
      !Number.isFinite(accuracy) || accuracy < 0 || accuracy > 100) {
    throw new HttpsError("invalid-argument", "A valid, accurate location is required");
  }
}
function statusFromSeats(s,t){ if(s<=0) return 'full'; if(s<t*0.3) return 'half'; return 'empty'; }
async function bumpKarma(uid, reportsDelta, leavesDelta){
  const ref=db.doc(`usersPublic/${uid}`);
  await db.runTransaction(async(t)=>{
    const snap=await t.get(ref);
    const cur=snap.exists? snap.data(): {karma:100,reportsCount:0,leavesCount:0};
    const r=(cur.reportsCount||0)+reportsDelta;
    const l=(cur.leavesCount||0)+leavesDelta;
    t.set(ref,{...cur,reportsCount:r,leavesCount:l,karma:100+r*10+l*5},{merge:true});
  });
}
async function recalculateQueuePositions(libraryId){
  const waiting=await db.collection('queue').where('libraryId','==',libraryId).where('status','==','WAITING').orderBy('createdAt','asc').get();
  let position=0;
  for(const item of waiting.docs){
    position+=1;
    await item.ref.update({position,estMins:Math.max(2,(position-1)*10)});
  }
  return position;
}

// 1. REGISTER - Checks phone uniqueness SERVER-SIDE + KNUST email
exports.registerUser = onCall(async(req)=>{
  const {email, phone} = req.data;
  const uid = req.auth?.uid;
  if(!uid) throw new HttpsError('unauthenticated','Login first');
  const cleanEmail = String(email || '').trim().toLowerCase();
  const authUser = await auth.getUser(uid);
  if(authUser.email?.toLowerCase() !== cleanEmail) throw new HttpsError('permission-denied','Email must match your signed-in account');
  if(!cleanEmail.endsWith('@st.knust.edu.gh') && !cleanEmail.endsWith('@knust.edu.gh')) throw new HttpsError('invalid-argument','KNUST email only');
  const cleanPhone = String(phone||'').replace(/\s/g,'');
  if(cleanPhone.length<10) throw new HttpsError('invalid-argument','Phone required');
  const crypto=require('crypto');
  const phoneHash=crypto.createHash('sha256').update(cleanPhone).digest('hex');
  const phoneRef=db.doc(`phones/${phoneHash}`);
  const userRef=db.doc(`users/${uid}`);
  const publicRef=db.doc(`usersPublic/${uid}`);
  await db.runTransaction(async(t)=>{
    const [phoneSnap,userSnap,publicSnap]=await Promise.all([t.get(phoneRef),t.get(userRef),t.get(publicRef)]);
    if(phoneSnap.exists && phoneSnap.data().uid!==uid) throw new HttpsError('already-exists','Phone already used - use Forgot Password');
    const savedPhone=userSnap.data()?.phone;
    if(savedPhone && savedPhone!==cleanPhone) throw new HttpsError('failed-precondition','Use the phone number already linked to this account');
    if(!phoneSnap.exists) t.set(phoneRef,{uid,createdAt:FieldValue.serverTimestamp()});
    const userData={email:cleanEmail,phone:cleanPhone,isPremium:false,presence:'online'};
    if(!userSnap.exists) userData.createdAt=FieldValue.serverTimestamp();
    t.set(userRef,userData,{merge:true});
    if(!publicSnap.exists) t.set(publicRef,{displayName:cleanEmail.split('@')[0],karma:100,reportsCount:0,leavesCount:0,isPremium:false,createdAt:FieldValue.serverTimestamp()});
  });
  return {ok:true};
});

// 2. SUBMIT REPORT - Server verifies GPS, photo location, rate limit, consensus
exports.submitReport = onCall(async(req)=>{
  const uid=req.auth?.uid; if(!uid) throw new HttpsError('unauthenticated','Login');
  const {libraryId, seats, userLat, userLng, accuracy, photoLat, photoLng, photoAccuracy, photoTakenAt, photoUrl} = req.data;
  if(!Number.isInteger(seats) || seats<0 || seats>1000) throw new HttpsError('invalid-argument','Invalid seats');
  if(!LIB_COORDS[libraryId]) throw new HttpsError('invalid-argument','Bad library');
  validateLocation(userLat,userLng,accuracy);
  validateLocation(photoLat,photoLng,photoAccuracy);
  if(typeof photoUrl!=='string' || !photoUrl.startsWith('https://')) throw new HttpsError('invalid-argument','A valid photo upload is required');
  const [libLat,libLng]=LIB_COORDS[libraryId];
  if(distM(userLat,userLng,libLat,libLng)>500) throw new HttpsError('failed-precondition',`You are ${Math.round(distM(userLat,userLng,libLat,libLng))}m away`);
  if(distM(photoLat,photoLng,libLat,libLng)>40) throw new HttpsError('failed-precondition','Photo taken too far');
  if(!Number.isFinite(photoTakenAt) || photoTakenAt>Date.now() || Date.now()-photoTakenAt>60000) throw new HttpsError('failed-precondition','Photo too old');
  // Rate limit: 5 min per library per user
  const lastSnap=await db.collection('reports').where('userId','==',uid).where('libraryId','==',libraryId).orderBy('createdAt','desc').limit(1).get();
  if(!lastSnap.empty){
    const diff=(Date.now()/1000-lastSnap.docs[0].data().createdAt._seconds)/60;
    if(diff<5) throw new HttpsError('resource-exhausted',`Wait ${Math.ceil(5-diff)}m`);
  }
  const libSnap=await db.doc(`libraries/${libraryId}`).get();
  if(!libSnap.exists) throw new HttpsError('not-found','Library is not available');
  const total=libSnap.data().totalSeats||200;
  if(seats>total) throw new HttpsError('invalid-argument','Reported seats exceed library capacity');
  // Consensus: median of last 10 min
  const tenAgo=Timestamp.fromMillis(Date.now()-10*60*1000);
  const recent=await db.collection('reports').where('libraryId','==',libraryId).where('createdAt','>',tenAgo).orderBy('createdAt','desc').limit(20).get();
  const vals=[]; recent.forEach(d=>{ const v=d.data().availableSeats; if(typeof v==='number' && v>=0) vals.push(v); });
  vals.push(seats); vals.sort((a,b)=>a-b);
  const mid=Math.floor(vals.length/2);
  const consensus = vals.length%2!==0 ? vals[mid] : Math.round((vals[mid-1]+vals[mid])/2);
  await db.collection('reports').add({libraryId, libraryName: libSnap.data().name||libraryId, availableSeats: seats, consensusSeats: consensus, status: statusFromSeats(consensus,total), userId: uid, createdAt: FieldValue.serverTimestamp(), hasPhoto:true, photoUrl, type:'REPORT'});
  await db.doc(`libraries/${libraryId}`).update({availableSeats: consensus, confirmedStatus: statusFromSeats(consensus,total), lastVerified: FieldValue.serverTimestamp()});
  await bumpKarma(uid,1,0);
  return {consensus, karmaGain:10};
});

// 3. ENTER / LEAVE - Server checks GPS, updates seats, assigns queue
exports.enterLibrary = onCall(async(req)=>{
  const uid=req.auth?.uid; if(!uid) throw new HttpsError('unauthenticated','Login');
  const {libraryId, userLat, userLng, accuracy} = req.data;
  if(!LIB_COORDS[libraryId]) throw new HttpsError('invalid-argument','Bad library');
  validateLocation(userLat,userLng,accuracy);
  const [libLat,libLng]=LIB_COORDS[libraryId];
  if(distM(userLat,userLng,libLat,libLng)>500) throw new HttpsError('failed-precondition','Not inside library');
  const libRef=db.doc(`libraries/${libraryId}`);
  const seatRef=db.doc(`activeSeats/${uid}_${libraryId}`);
  const reportRef=db.collection('reports').doc();
  return db.runTransaction(async(tx)=>{
    const [snap,seatSnap]=await Promise.all([tx.get(libRef),tx.get(seatRef)]);
    if(!snap.exists) throw new HttpsError('not-found','Library is not available');
    const seat=seatSnap.data();
    if(seat?.status==='ACTIVE' && seat.expiresAt?.toMillis()>Date.now()) throw new HttpsError('already-exists','You already have an active seat here');
    const data=snap.data();
    const cur=data.availableSeats||0;
    if(cur<=0) throw new HttpsError('failed-precondition','Library FULL - join queue');
    const newSeats=cur-1;
    tx.update(libRef,{availableSeats:newSeats,lastVerified:FieldValue.serverTimestamp()});
    tx.set(seatRef,{userId:uid,libraryId,libraryName:data.name||libraryId,enteredAt:FieldValue.serverTimestamp(),expiresAt:Timestamp.fromMillis(Date.now()+3*3600*1000),status:'ACTIVE'});
    tx.set(reportRef,{libraryId,libraryName:data.name||libraryId,availableSeats:-1,status:statusFromSeats(newSeats,data.totalSeats||200),userId:uid,distance:Math.round(distM(userLat,userLng,libLat,libLng)),accuracy,type:'ENTER',createdAt:FieldValue.serverTimestamp(),hasPhoto:false});
    return {ok:true,newSeats};
  });
});
exports.leaveLibrary = onCall(async(req)=>{
  const uid=req.auth?.uid; if(!uid) throw new HttpsError('unauthenticated','Login');
  const {libraryId, block, row, userLat, userLng, accuracy} = req.data;
  if(!LIB_COORDS[libraryId]) throw new HttpsError('invalid-argument','Bad library');
  validateLocation(userLat,userLng,accuracy);
  const [libLat,libLng]=LIB_COORDS[libraryId];
  if(distM(userLat,userLng,libLat,libLng)>500) throw new HttpsError('failed-precondition','Not inside library');
  const libRef=db.doc(`libraries/${libraryId}`);
  const snap=await libRef.get();
  if(!snap.exists) throw new HttpsError('not-found','Library is not available');
  const total=snap.data().totalSeats||200;
  const cur=snap.data().availableSeats||0;
  const newSeats=Math.min(total,cur+1);
  await Promise.all([
    db.collection('leavingReports').add({libraryId,block,row,userId:uid,createdAt:FieldValue.serverTimestamp()}),
    libRef.update({availableSeats:newSeats,lastVerified:FieldValue.serverTimestamp()}),
  ]);
  await bumpKarma(uid,0,1);
  const activeSeatRef=db.doc(`activeSeats/${uid}_${libraryId}`);
  const activeSeat=await activeSeatRef.get();
  if(activeSeat.exists) await activeSeatRef.update({status:'LEFT'});
  // Assign to next in queue
  const qSnap=await db.collection('queue').where('libraryId','==',libraryId).where('status','==','WAITING').orderBy('createdAt','asc').limit(1).get();
  if(!qSnap.empty){
    const next=qSnap.docs[0].data();
    if(next.userId!==uid){
      await db.collection('leavingAssignments').add({libraryId, libraryName: snap.data()?.name||libraryId, assignedTo: next.userId, assignedFrom: uid, block, row, status:'PENDING', type:'QUEUE', createdAt: FieldValue.serverTimestamp(), expiresAt: Timestamp.fromMillis(Date.now()+15*60*1000)});
    }
  }
  await recalculateQueuePositions(libraryId);
  return {ok:true,newSeats};
});

// 4. HOLD / CLAIM / DECLINE - Server only
exports.holdSeat = onCall(async(req)=>{
  const uid=req.auth?.uid; if(!uid) throw new HttpsError('unauthenticated','Login');
  const {libraryId} = req.data;
  if(!LIB_COORDS[libraryId]) throw new HttpsError('invalid-argument','Bad library');
  const existing=await db.collection('leavingAssignments').where('assignedTo','==',uid).where('status','==','PENDING').limit(1).get();
  if(!existing.empty) throw new HttpsError('already-exists','You already have a hold/assignment');
  const leaving=await db.collection('leavingReports').where('libraryId','==',libraryId).orderBy('createdAt','desc').limit(1).get();
  if(leaving.empty) throw new HttpsError('not-found','No one leaving right now');
  const real=leaving.docs[0].data();
  // Only if leaving report <15 min old
  if(Date.now()/1000 - real.createdAt._seconds > 15*60) throw new HttpsError('not-found','No one leaving right now');
  const libSnap=await db.doc(`libraries/${libraryId}`).get();
  await db.collection('leavingAssignments').add({libraryId, libraryName: libSnap.data()?.name||libraryId, assignedTo: uid, assignedFrom: real.userId, block: real.block, row: real.row, status:'PENDING', type:'HOLD', createdAt: FieldValue.serverTimestamp(), expiresAt: Timestamp.fromMillis(Date.now()+10*60*1000)});
  return {ok:true, block: real.block, row: real.row};
});
exports.claimAssignment = onCall(async(req)=>{
  const uid=req.auth?.uid; if(!uid) throw new HttpsError('unauthenticated','Login');
  const {assignmentId, userLat, userLng, accuracy} = req.data;
  validateLocation(userLat,userLng,accuracy);
  const ref=db.doc(`leavingAssignments/${assignmentId}`);
  const snap=await ref.get(); if(!snap.exists) throw new HttpsError('not-found','Assignment gone');
  const d=snap.data(); if(d.assignedTo!==uid) throw new HttpsError('permission-denied','Not yours');
  if(d.status!=='PENDING') throw new HttpsError('failed-precondition','Already claimed/expired');
  if(d.expiresAt._seconds < Date.now()/1000) { await ref.update({status:'EXPIRED'}); throw new HttpsError('deadline-exceeded','Expired'); }
  if(!LIB_COORDS[d.libraryId]) throw new HttpsError('invalid-argument','Bad library');
  const [libLat,libLng]=LIB_COORDS[d.libraryId];
  if(distM(userLat,userLng,libLat,libLng)>500) throw new HttpsError('failed-precondition','Go inside first');
  await ref.update({status:'CLAIMED', claimedAt: FieldValue.serverTimestamp()});
  // Remove from queue
  const q=await db.collection('queue').where('libraryId','==',d.libraryId).where('userId','==',uid).where('status','==','WAITING').get();
  for(const doc of q.docs) await doc.ref.update({status:'LEFT'});
  await recalculateQueuePositions(d.libraryId);
  await db.doc(`activeSeats/${uid}_${d.libraryId}`).set({userId:uid, libraryId:d.libraryId, libraryName:d.libraryName, enteredAt: FieldValue.serverTimestamp(), expiresAt: Timestamp.fromMillis(Date.now()+3*3600*1000), status:'ACTIVE'});
  return {ok:true};
});
exports.declineAssignment = onCall(async(req)=>{
  const uid=req.auth?.uid; if(!uid) throw new HttpsError('unauthenticated','Login');
  const ref=db.doc(`leavingAssignments/${req.data.assignmentId}`);
  const snap=await ref.get();
  if(!snap.exists) throw new HttpsError('not-found','Assignment not found');
  if(snap.data().assignedTo!==uid) throw new HttpsError('permission-denied','Not yours');
  if(snap.data().status!=='PENDING') throw new HttpsError('failed-precondition','Assignment is no longer pending');
  await ref.update({status:'DECLINED', declinedAt: FieldValue.serverTimestamp()});
  return {ok:true};
});
exports.recalculateQueue = onCall(async(req)=>{
  const uid=req.auth?.uid; if(!uid) throw new HttpsError('unauthenticated','Login');
  const {libraryId}=req.data;
  if(typeof libraryId!=='string' || !libraryId) throw new HttpsError('invalid-argument','Library is required');
  const count=await recalculateQueuePositions(libraryId);
  return {ok:true,count};
});