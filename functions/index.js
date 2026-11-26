 const functions = require('firebase-functions');
const admin = require('firebase-admin');
admin.initializeApp();
const db = admin.firestore();

// When a REPORT is created -> update library + karma + usersPublic
exports.onReportCreated = functions.firestore
  .document('reports/{reportId}')
  .onCreate(async (snap) => {
    const r = snap.data();
    if (r.type !== 'REPORT') return null;

    // 1. Update library - server is the ONLY writer now
    const libRef = db.doc(`libraries/${r.libraryId}`);
    await libRef.set({
      availableSeats: r.consensusSeats ?? r.availableSeats,
      confirmedStatus: r.status,
      lastVerified: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    }, { merge: true });

    // 2. Update derived karma in usersPublic (single source of truth)
    const pubRef = db.doc(`usersPublic/${r.userId}`);
    await db.runTransaction(async (tx) => {
      const doc = await tx.get(pubRef);
      const cur = doc.exists ? doc.data() : { karma: 100, reportsCount: 0, leavesCount: 0, displayName: 'Student' };
      const newReports = (cur.reportsCount || 0) + 1;
      const newKarma = 100 + newReports * 10 + (cur.leavesCount || 0) * 5;
      tx.set(pubRef, { ...cur, reportsCount: newReports, karma: newKarma }, { merge: true });
    });
    return null;
  });

// When a LEAVE is created -> update library + assign next in queue + karma
exports.onLeaveCreated = functions.firestore
  .document('leavingReports/{leaveId}')
  .onCreate(async (snap) => {
    const l = snap.data();
    const libRef = db.doc(`libraries/${l.libraryId}`);
    await libRef.update({
      availableSeats: admin.firestore.FieldValue.increment(1),
      lastVerified: admin.firestore.FieldValue.serverTimestamp(),
    }).catch(() => {});

    // Update karma
    const pubRef = db.doc(`usersPublic/${l.userId}`);
    await db.runTransaction(async (tx) => {
      const doc = await tx.get(pubRef);
      const cur = doc.exists ? doc.data() : { karma: 100, reportsCount: 0, leavesCount: 0 };
      const newLeaves = (cur.leavesCount || 0) + 1;
      const newKarma = 100 + (cur.reportsCount || 0) * 10 + newLeaves * 5;
      tx.set(pubRef, { ...cur, leavesCount: newLeaves, karma: newKarma }, { merge: true });
    });

    // Assign to next in queue - SERVER does this, not client
    const qSnap = await db.collection('queue')
      .where('libraryId', '==', l.libraryId)
      .where('status', '==', 'WAITING')
      .orderBy('createdAt', 'asc').limit(1).get();

    if (!qSnap.empty) {
      const next = qSnap.docs[0].data();
      await db.collection('leavingAssignments').add({
        libraryId: l.libraryId,
        libraryName: l.libraryName,
        assignedTo: next.userId,
        assignedFrom: l.userId,
        block: l.block, row: l.row,
        status: 'PENDING', type: 'QUEUE',
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        expiresAt: admin.firestore.Timestamp.fromDate(new Date(Date.now() + 15 * 60 * 1000)),
      });
      // Recalc positions for remaining queue
      const allQ = await db.collection('queue')
        .where('libraryId', '==', l.libraryId)
        .where('status', '==', 'WAITING')
        .orderBy('createdAt', 'asc').get();
      let idx = 0;
      for (const d of allQ.docs) {
        idx++;
        await d.ref.update({ position: idx, estMins: Math.max(2, (idx - 1) * 10) });
      }
    }
    return null;
  });

// When a user signs up -> create public profile (no email/phone)
exports.onUserCreated = functions.auth.user().onCreate(async (user) => {
  await db.doc(`usersPublic/${user.uid}`).set({
    displayName: user.email?.split('@')[0] || 'Student',
    karma: 100, reportsCount: 0, leavesCount: 0,
    isPremium: false, createdAt: admin.firestore.FieldValue.serverTimestamp(),
  });
  return null;
});