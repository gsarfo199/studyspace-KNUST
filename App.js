 // ===== V30 FINAL - LOGIN CLEAN, NO YELLOW BOXES, GUIDE ONLY INSIDE =====
import { useEffect, useState, useRef, useMemo } from 'react';
import { View, Text, TextInput, FlatList, StyleSheet, Alert, Modal, Platform, ScrollView, TouchableOpacity, Switch, AppState, Image, Share, KeyboardAvoidingView } from 'react-native';
import { collection, onSnapshot, addDoc, doc, setDoc, query, where, serverTimestamp, deleteDoc, getDocs, updateDoc, getDoc, orderBy, limit, Timestamp, increment } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, auth, functions } from './firebaseConfig';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, onAuthStateChanged, signOut, sendPasswordResetEmail, deleteUser } from 'firebase/auth';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { getStorage, ref, uploadString, getDownloadURL } from 'firebase/storage';
import { WebView } from 'react-native-webview';
import { LinearGradient } from 'expo-linear-gradient';
const storage = getStorage();
async function callCloudFunction(name, data) {
  const result = await httpsCallable(functions, name)(data);
  return result.data;
}
Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowAlert: true, shouldPlaySound: true, shouldSetBadge: true }) });
let Location = null;
if (Platform.OS !== 'web') { try { Location = require('expo-location'); } catch (e) { } }
const PAYSTACK_SHOP_URL = "https://paystack.shop/pay/fkb0o0unff";
const PHOTO_MAX_AGE_MS = 60000; const PHOTO_MAX_DISTANCE_M = 40; const MAX_PHOTO_SIZE_KB = 5000;
const HOLD_MINS = 10;
let lastPosCache = null;
async function velocityCheck(newPos) { if (!lastPosCache) { lastPosCache = { lat: newPos.coords.latitude, lng: newPos.coords.longitude, time: Date.now() }; return false; } const dist = getDistanceMeters(lastPosCache.lat, lastPosCache.lng, newPos.coords.latitude, newPos.coords.longitude); const timeSec = (Date.now() - lastPosCache.time) / 1000; const speedMs = dist / Math.max(1, timeSec); lastPosCache = { lat: newPos.coords.latitude, lng: newPos.coords.longitude, time: Date.now() }; return speedMs > 20 && dist > 500; }
const LIBRARY_COORDINATES = { "prempeh": { latitude: 6.67493, longitude: -1.57123 }, "engineering": { latitude: 6.67455, longitude: -1.56985 }, "science": { latitude: 6.67715, longitude: -1.57015 }, "architecture": { latitude: 6.67685, longitude: -1.57255 }, "art": { latitude: 6.67620, longitude: -1.57310 }, "law": { latitude: 6.67405, longitude: -1.57305 }, "business": { latitude: 6.67380, longitude: -1.57220 }, "pharmacy": { latitude: 6.67490, longitude: -1.56850 }, "agriculture": { latitude: 6.67580, longitude: -1.56890 }, "health": { latitude: 6.67510, longitude: -1.56780 }, "humanities": { latitude: 6.67320, longitude: -1.57280 }, "idl": { latitude: 6.67290, longitude: -1.57150 }, "forestry": { latitude: 6.67590, longitude: -1.56810 }, "grinds": { latitude: 6.67420, longitude: -1.57180 } };
const DEMO_LIBRARY_DATA = [
  { id: "prempeh", name: "Prempeh II Library", totalSeats: 450, availableSeats: 82, block: "Main Hall", ageMinutes: 2 },
  { id: "engineering", name: "Engineering Library", totalSeats: 320, availableSeats: 24, block: "Block A", ageMinutes: 4 },
  { id: "science", name: "Science Library", totalSeats: 280, availableSeats: 0, block: "Main Hall", ageMinutes: 6 },
  { id: "architecture", name: "Architecture Library", totalSeats: 240, availableSeats: 36, block: "Studio Wing", ageMinutes: 3 },
  { id: "art", name: "Art Library", totalSeats: 180, availableSeats: 68, block: "Main Hall", ageMinutes: 5 },
  { id: "law", name: "Law Library", totalSeats: 160, availableSeats: 14, block: "Reading Room", ageMinutes: 8 },
  { id: "business", name: "Business Library", totalSeats: 260, availableSeats: 95, block: "Main Hall", ageMinutes: 3 },
  { id: "pharmacy", name: "Pharmacy Library", totalSeats: 180, availableSeats: 51, block: "Study Wing", ageMinutes: 7 },
].map(({ ageMinutes, ...library }) => ({
  ...library,
  latitude: LIBRARY_COORDINATES[library.id].latitude,
  longitude: LIBRARY_COORDINATES[library.id].longitude,
  isRealData: false,
  demoData: true,
  lastVerified: Timestamp.fromDate(new Date(Date.now() - ageMinutes * 60 * 1000)),
}));
function getLibCoords(lib) { if (lib?.latitude && lib?.longitude) return { latitude: lib.latitude, longitude: lib.longitude }; return LIBRARY_COORDINATES[lib?.id] || { latitude: 6.67493, longitude: -1.57123 }; }
const KNUST_WALK_GRAPH = { "prempeh": { neighbors: { "grinds": 85, "engineering": 220, "science": 310, "business": 180, "humanities": 350 } }, "engineering": { neighbors: { "prempeh": 220, "pharmacy": 90, "agriculture": 150, "forestry": 180, "health": 280 } }, "science": { neighbors: { "prempeh": 310, "architecture": 120, "pharmacy": 280 } }, "architecture": { neighbors: { "science": 120, "art": 80, "prempeh": 250 } }, "art": { neighbors: { "architecture": 80, "law": 180, "business": 150 } }, "law": { neighbors: { "art": 180, "business": 110, "humanities": 180 } }, "business": { neighbors: { "law": 110, "art": 150, "prempeh": 180, "humanities": 150, "idl": 140 } }, "pharmacy": { neighbors: { "engineering": 90, "health": 120, "agriculture": 80 } }, "agriculture": { neighbors: { "pharmacy": 80, "forestry": 60, "engineering": 150 } }, "health": { neighbors: { "pharmacy": 120, "engineering": 280 } }, "humanities": { neighbors: { "business": 150, "law": 180, "idl": 100, "prempeh": 350 } }, "idl": { neighbors: { "humanities": 100, "business": 140 } }, "forestry": { neighbors: { "agriculture": 60, "engineering": 180 } }, "grinds": { neighbors: { "prempeh": 85 } } };
function getWalkingDistanceMeters(fromId, toId) { if (fromId === toId) return 30; const graph = KNUST_WALK_GRAPH; if (!graph[fromId] || !graph[toId]) return 500; const dist = {}; Object.keys(graph).forEach(k => dist[k] = Infinity); dist[fromId] = 0; const visited = {}; for (let i = 0; i < Object.keys(graph).length; i++) { let min = Infinity, node = null; Object.keys(dist).forEach(n => { if (!visited[n] && dist[n] < min) { min = dist[n]; node = n; } }); if (!node) break; visited[node] = true; Object.entries(graph[node].neighbors || {}).forEach(([nbr, w]) => { if (dist[node] + w < dist[nbr]) dist[nbr] = dist[node] + w; }); } return dist[toId] || 500; }
function getWalkingTimeMins(m) { return Math.max(1, Math.ceil(m / 80)); }
function getDistanceMeters(lat1, lon1, lat2, lon2) { const R = 6371000; const dLat = (lat2 - lat1) * Math.PI / 180; const dLon = (lon2 - lon1) * Math.PI / 180; const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2; return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)); }
function validateSeats(input, lib) { if (input === '' || input == null) return { ok: false, msg: "Enter seats" }; const n = Number(String(input).trim()); if (isNaN(n)) return { ok: false, msg: `Enter 0 to ${lib.totalSeats}` }; if (!Number.isInteger(n)) return { ok: false, msg: "Whole number only" }; if (n < 0) return { ok: false, msg: "Can't be negative" }; if (n > lib.totalSeats) return { ok: false, msg: `Max ${lib.totalSeats}` }; return { ok: true, value: n }; }
function toSeconds(ts) { try { if (!ts) return 0; if (typeof ts.seconds === 'number') return ts.seconds; if (typeof ts.toMillis === 'function') return Math.floor(ts.toMillis() / 1000); if (ts instanceof Timestamp) return ts.seconds; if (ts._seconds) return ts._seconds; if (ts instanceof Date) return Math.floor(ts.getTime() / 1000); if (typeof ts === 'number') return Math.floor(ts / 1000); return 0; } catch { return 0; } }
function formatTimeAgo(ts) { const sec = toSeconds(ts); if (!sec) return "Just now"; const diff = Date.now() / 1000 - sec; if (diff < 60) return "Just now"; if (diff < 3600) return `${Math.floor(diff / 60)}m ago`; if (diff < 86400) { const h = Math.floor(diff / 3600); return h === 1 ? "1h ago" : `${h}h ago`; } const d = Math.floor(diff / 86400); return d === 1 ? "1d ago" : `${d}d ago`; }
function getRealTimeSeats(lib) { const sec = toSeconds(lib.lastVerified); if (!sec) return { state: "FRESH" }; const m = (Date.now() / 1000 - sec) / 60; if (m > 120) return { state: "GHOST" }; if (m > 60) return { state: "EXPIRED" }; if (m > 15) return { state: "STALE" }; return { state: "FRESH" }; }
function getStatusFromSeats(seats, total) { if (seats <= 0) return 'full'; if (seats < total * 0.3) return 'half'; return 'empty'; }
function getLibEmoji(id) { if (id === 'prempeh') return '🏛️'; if (id === 'engineering') return '⚙️'; if (id === 'science') return '🔬'; if (id === 'law') return '⚖️'; if (id === 'business') return '💼'; if (id === 'pharmacy') return '💊'; if (id === 'art') return '🎨'; if (id === 'architecture') return '🏗️'; if (id === 'health') return '🩺'; if (id === 'agriculture') return '🌾'; if (id === 'forestry') return '🌲'; if (id === 'humanities') return '📖'; if (id === 'idl') return '💻'; return '📚'; }
async function checkAndroidMockNative(pos) { try { return pos?.mocked === true || pos?.coords?.mocked === true; } catch { return false; } }
async function registerPushToken(uid) { try { if (Platform.OS === 'web' || !Device.isDevice) return null; const { status: ex } = await Notifications.getPermissionsAsync(); let final = ex; if (ex !== 'granted') { const { status } = await Notifications.requestPermissionsAsync(); final = status; } if (final !== 'granted') return null; const token = (await Notifications.getExpoPushTokenAsync({ projectId: Constants.expoConfig?.extra?.eas?.projectId })).data; if (token && uid) await setDoc(doc(db, "users", uid), { expoPushToken: token, pushUpdatedAt: serverTimestamp() }, { merge: true }); return token; } catch { return null; } }
function AdminPanel({ onClose, user }) {
  const [isResetting, setIsResetting] = useState(false);
  const [seedLib, setSeedLib] = useState("prempeh"); const [seedSeats, setSeedSeats] = useState(""); const [seedTotal, setSeedTotal] = useState("450"); const [seedName, setSeedName] = useState("Prempeh II Library"); const [seedLat, setSeedLat] = useState(""); const [seedLng, setSeedLng] = useState("");
  const wipeCollection = async (name) => { const snap = await getDocs(collection(db, name)); await Promise.all(snap.docs.map(d => deleteDoc(doc(db, name, d.id)))); };
  const doResetAll = async () => { if (isResetting) return; setIsResetting(true); try { for (const c of ["reports", "queue", "watchlist", "leavingAssignments", "leavingReports", "payments", "activeSeats"]) await wipeCollection(c); Alert.alert("Cleared!"); } catch (e) { Alert.alert(e.message); } setIsResetting(false); };
  const doSeed = async () => { const n = Number(seedSeats); if (isNaN(n)) return Alert.alert("Enter number"); const total = Number(seedTotal) || 200; const lat = Number(seedLat) || LIBRARY_COORDINATES[seedLib]?.latitude || 6.67493; const lng = Number(seedLng) || LIBRARY_COORDINATES[seedLib]?.longitude || -1.57123; const libName = seedName || seedLib; const status = getStatusFromSeats(n, total); await setDoc(doc(db, "libraries", seedLib), { name: libName, totalSeats: total, availableSeats: n, confirmedStatus: status, lastVerified: serverTimestamp(), updatedAt: serverTimestamp(), isRealData: true, latitude: lat, longitude: lng, block: "Block A Row 1-5" }, { merge: true }); Alert.alert("Seeded REAL", `${libName} = ${n} seats`); };
  const inp = { backgroundColor: '#F8FAFC', padding: 14, borderRadius: 14, marginTop: 10, borderWidth: 1, borderColor: '#E2E8F0' };
  return (<ScrollView style={{ flex: 1, paddingTop: 60, padding: 20, backgroundColor: '#F6F7FB' }}><Text style={{ fontWeight: '900', fontSize: 22 }}>Admin Panel</Text><Text style={{ color: '#64748B', marginTop: 4 }}>{user.uid}</Text><View style={{ backgroundColor: 'white', padding: 18, borderRadius: 22, marginTop: 16 }}><Text style={{ fontWeight: '900' }}>Seed REAL Count</Text><TextInput placeholder="prempeh" value={seedLib} onChangeText={setSeedLib} style={inp} /><TextInput placeholder="Library Name" value={seedName} onChangeText={setSeedName} style={inp} /><TextInput placeholder="Total Seats" value={seedTotal} onChangeText={setSeedTotal} keyboardType="numeric" style={inp} /><TextInput placeholder="Free seats" value={seedSeats} onChangeText={setSeedSeats} keyboardType="numeric" style={inp} /><TextInput placeholder="Latitude" value={seedLat} onChangeText={setSeedLat} keyboardType="decimal-pad" style={[inp, { backgroundColor: '#F0FDF4' }]} /><TextInput placeholder="Longitude" value={seedLng} onChangeText={setSeedLng} keyboardType="decimal-pad" style={[inp, { backgroundColor: '#F0FDF4' }]} /><TouchableOpacity onPress={doSeed} style={{ backgroundColor: '#22C55E', padding: 15, borderRadius: 14, marginTop: 12 }}><Text style={{ color: 'white', textAlign: 'center', fontWeight: '900' }}>Seed REAL Count</Text></TouchableOpacity><TouchableOpacity onPress={doResetAll} style={{ backgroundColor: '#EF4444', padding: 15, borderRadius: 14, marginTop: 10 }}><Text style={{ color: 'white', textAlign: 'center', fontWeight: '900' }}>CLEAR ALL DATA</Text></TouchableOpacity></View><TouchableOpacity onPress={onClose} style={{ backgroundColor: '#0F172A', padding: 14, borderRadius: 14, marginTop: 20, marginBottom: 40 }}><Text style={{ color: 'white', textAlign: 'center' }}>Back</Text></TouchableOpacity></ScrollView>);
}
function GuideContent() {
  const H = ({ children }) => <Text style={{ fontWeight: '900', fontSize: 16, color: '#0F172A', marginTop: 22 }}>{children}</Text>;
  const P = ({ children }) => <Text style={{ color: '#475569', fontSize: 13, lineHeight: 20, marginTop: 6 }}>{children}</Text>;
  const B = ({ children }) => <Text style={{ color: '#475569', fontSize: 13, lineHeight: 20, marginTop: 3 }}>• {children}</Text>;
  return (<View><Text style={{ fontSize: 30, textAlign: 'center' }}>📚</Text><Text style={{ fontSize: 21, fontWeight: '900', textAlign: 'center', marginTop: 8 }}>StudySpace Guide - V30</Text><P>StudySpace shows LIVE free seats in all KNUST libraries from REAL students inside.</P><H>🔐 ONE ACCOUNT PER STUDENT</H><B>Only KNUST email: @st.knust.edu.gh or @knust.edu.gh - No Gmail</B><B>One phone = One account. If phone already used, cannot create second account.</B><B>Forgot password? Tap Forgot Password? - Do NOT create new account.</B><H>🏠 HOME</H><B>Green = FREE, Red = FULL, Grey NO DATA = no report in 2+ hours</B><H>📝 REPORT</H><B>Go INSIDE library (less than 500m), count empty chairs, take LIVE photo, Submit. +10 Karma</B><H>➡️ ENTER -1 / ⬆️ LEAVE +1</H><B>Enter takes 1 seat, Leave frees 1 seat. GPS checked. Leave = +5 Karma</B><H>🔔 JOIN QUEUE</H><B>Join from hostel. FREE max 3, PREMIUM max 5.</B><H>🟡 HOLD</H><B>Locks a REAL leaving seat for 10 mins. Rush - someone without app may take it.</B><H>🎉 YOUR TURN</H><B>Claim inside library in 15 mins or it goes to next person.</B><H>🔑 FORGOT PASSWORD</H><B>On Login, tap Forgot Password? Enter KNUST email, click link in email, set new password.</B><H>🔒 Privacy</H><B>Email/phone NEVER shown to others. Leaderboard shows name + karma only.</B><View style={{ height: 20 }} /></View>);
}
export default function App() {
  const [libraries, setLibraries] = useState([]);
  const [detailLib, setDetailLib] = useState(null);
  const [selectedLib, setSelectedLib] = useState(null);
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [isAuthBusy, setIsAuthBusy] = useState(false);
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [phone, setPhone] = useState('');
  const [showForgot, setShowForgot] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [isSendingReset, setIsSendingReset] = useState(false);
  const [showPay, setShowPay] = useState(false); const [isPremium, setIsPremium] = useState(false);
  const [search, setSearch] = useState(''); const [watchlist, setWatchlist] = useState([]);
  const [myAssignments, setMyAssignments] = useState([]); const [isLeavingAction, setIsLeavingAction] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false); const [isOffline, setIsOffline] = useState(false);
  const [watchCounts, setWatchCounts] = useState({}); const [consentGiven, setConsentGiven] = useState(false);
  const [showReportInput, setShowReportInput] = useState(false); const [reportSeats, setReportSeats] = useState('');
  const [pendingPayLib, setPendingPayLib] = useState(null); const [isSubmittingReport, setIsSubmittingReport] = useState(false); const [isWatching, setIsWatching] = useState(false);
  const [reportPhoto, setReportPhoto] = useState(null); const [latestReports, setLatestReports] = useState({});
  const [photoLocation, setPhotoLocation] = useState(null); const [photoTakenAt, setPhotoTakenAt] = useState(null);
  const [extraWatches, setExtraWatches] = useState(0); const [totalReportsCount, setTotalReportsCount] = useState(0); const [totalLeavesCount, setTotalLeavesCount] = useState(0);
  const [showImpactPop, setShowImpactPop] = useState(false); const [impactText, setImpactText] = useState('');
  const [userNearestLib, setUserNearestLib] = useState("prempeh"); const [queueMap, setQueueMap] = useState({});
  const [favLibId, setFavLibId] = useState(null); const [onlineCount, setOnlineCount] = useState(0);
  const [mySeatTimer, setMySeatTimer] = useState(null); const mySeatTimerRef = useRef(null);
  const [showStillThere, setShowStillThere] = useState(false);
  const [stillThereCountdown, setStillThereCountdown] = useState(15 * 60);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [leaderboard, setLeaderboard] = useState([]);
  const [myRank, setMyRank] = useState(null);
  const [showActivity, setShowActivity] = useState(false);
  const [activityTab, setActivityTab] = useState('queue');
  const [myReportsList, setMyReportsList] = useState([]);
  const [myLeavesList, setMyLeavesList] = useState([]);
  const [myPurchasesList, setMyPurchasesList] = useState([]);
  const [viewingPhoto, setViewingPhoto] = useState(null);
  const [showGuide, setShowGuide] = useState(false);
  const [leavingSoonMap, setLeavingSoonMap] = useState({});
  const [isHolding, setIsHolding] = useState(false);
  const [holdCountdown, setHoldCountdown] = useState(0);
  const [showTodayReport, setShowTodayReport] = useState(false);
  const tapRef = useRef({ count: 0, last: 0 });
  const appStateRef = useRef('active');
  const [myPublicProfile, setMyPublicProfile] = useState({ karma: 100, reportsCount: 0, leavesCount: 0 });
  const karma = myPublicProfile.karma ?? 100;
  const myHolds = useMemo(() => myAssignments.filter(a => a.type === 'HOLD'), [myAssignments]);
  const myQueueAssignments = useMemo(() => myAssignments.filter(a => a.type !== 'HOLD'), [myAssignments]);
  const setSeatTimer = (v) => { mySeatTimerRef.current = v; setMySeatTimer(v); };
  const handleTitlePress = async () => { const now = Date.now(); if (now - tapRef.current.last > 2000) tapRef.current.count = 1; else tapRef.current.count += 1; tapRef.current.last = now; if (tapRef.current.count >= 3) { tapRef.current.count = 0; if (!user) return; try { const s = await getDoc(doc(db, "admins", user.uid)); if (s.exists() && s.data().active === true) setShowAdmin(true); } catch { } } };
  useEffect(() => { const unsub = NetInfo.addEventListener(s => setIsOffline(!s.isConnected)); return () => unsub(); }, []);
  useEffect(() => { if (!mySeatTimer) return; const check = setInterval(() => { if (Date.now() >= mySeatTimer.expiresAt) { setShowStillThere(true); clearInterval(check); } }, 30000); return () => clearInterval(check); }, [mySeatTimer]);
  useEffect(() => { if (!showStillThere) return; setStillThereCountdown(15 * 60); const countdown = setInterval(() => setStillThereCountdown(p => p <= 1 ? 0 : p - 1), 1000); const autoFree = setTimeout(async () => { const cur = mySeatTimerRef.current; if (!cur || !user) return; try { await updateDoc(doc(db, "activeSeats", `${user.uid}_${cur.libraryId}`), { status: "AUTO_RELEASED" }).catch(() => { }); setSeatTimer(null); setShowStillThere(false); Alert.alert("Seat Freed", "You didn't respond in 15 mins, so your seat was freed."); } catch { } }, 15 * 60 * 1000); return () => { clearInterval(countdown); clearTimeout(autoFree); }; }, [showStillThere, user]);
  useEffect(() => { if (!user) return; (async () => { try { const q = query(collection(db, "activeSeats"), where("userId", "==", user.uid), where("status", "==", "ACTIVE")); const snap = await getDocs(q); if (!snap.empty) { const data = snap.docs[0].data(); const exp = toSeconds(data.expiresAt) * 1000; setSeatTimer({ libraryId: data.libraryId, libraryName: data.libraryName, expiresAt: exp }); if (exp <= Date.now()) setShowStillThere(true); } } catch { } })(); }, [user]);
  useEffect(() => { if (!user) return; const t = setInterval(async () => { try { const q = query(collection(db, "leavingAssignments"), where("assignedTo", "==", user.uid), where("status", "==", "PENDING")); const snap = await getDocs(q); const nowSec = Date.now() / 1000; for (const d of snap.docs) { if (toSeconds(d.data().expiresAt) < nowSec) await updateDoc(doc(db, "leavingAssignments", d.id), { status: "EXPIRED", expiredAt: serverTimestamp() }).catch(() => { }); } } catch { } }, 30000); return () => clearInterval(t); }, [user]);
  useEffect(() => { if (myHolds.length === 0) { setHoldCountdown(0); return; } const t = setInterval(() => { const sec = toSeconds(myHolds[0].expiresAt); setHoldCountdown(Math.max(0, sec - Math.floor(Date.now() / 1000))); }, 1000); return () => clearInterval(t); }, [myHolds]);
  useEffect(() => { (async () => { try { const c = await AsyncStorage.getItem('cached_libraries'); if (c) { const p = JSON.parse(c); if (p.length > 0) setLibraries(p); } const fav = await AsyncStorage.getItem('favLibId'); if (fav) setFavLibId(fav); const consent = await AsyncStorage.getItem('consentGiven'); if (consent === '1') setConsentGiven(true); const cr = await AsyncStorage.getItem('cached_latestReports'); if (cr) setLatestReports(JSON.parse(cr)); } catch { } })(); }, []);
  useEffect(() => { AsyncStorage.setItem('cached_libraries', JSON.stringify(libraries)).catch(() => { }); }, [libraries]);
  useEffect(() => { if (Object.keys(latestReports).length > 0) AsyncStorage.setItem('cached_latestReports', JSON.stringify(latestReports)).catch(() => { }); }, [latestReports]);
  useEffect(() => { const unsub = onSnapshot(collection(db, "libraries"), (s) => { if (s.empty) { setLibraries(DEMO_LIBRARY_DATA); return; } setLibraries(s.docs.map(d => { const data = d.data(); const coord = LIBRARY_COORDINATES[d.id] || {}; return { id: d.id, name: data.name || d.id, totalSeats: data.totalSeats ?? 200, availableSeats: data.availableSeats ?? 0, block: data.block || "Block A Row 1-5", latitude: data.latitude ?? coord.latitude ?? 6.67493, longitude: data.longitude ?? coord.longitude ?? -1.57123, isRealData: data.isRealData || false, demoData: data.demoData || false, lastVerified: data.lastVerified || data.updatedAt || null, confirmedStatus: data.confirmedStatus }; })); }, (e) => console.log(e.message)); return () => unsub(); }, []);
  useEffect(() => { if (!user) return; const setOnline = () => setDoc(doc(db, "users", user.uid), { presence: 'online', lastSeen: serverTimestamp() }, { merge: true }).catch(() => { }); const setOffline = () => setDoc(doc(db, "users", user.uid), { presence: 'offline', lastSeen: serverTimestamp() }, { merge: true }).catch(() => { }); setOnline(); registerPushToken(user.uid); const sub = AppState.addEventListener('change', (state) => { appStateRef.current = state; if (state === 'active') setOnline(); else if (state === 'background' || state === 'inactive') setOffline(); }); return () => { setOffline(); sub.remove(); }; }, [user]);
  useEffect(() => { if (!user) { setOnlineCount(0); return; } const unsub = onSnapshot(query(collection(db, "users"), where("presence", "==", "online")), s => { const now = Date.now() / 1000; let count = 0; s.forEach(d => { if (now - toSeconds(d.data().lastSeen) < 180) count++; }); setOnlineCount(count); }, () => { }); return () => unsub(); }, [user]);
  useEffect(() => { if (!user) return; const beat = setInterval(() => { if (appStateRef.current !== 'active') return; setDoc(doc(db, "users", user.uid), { presence: 'online', lastSeen: serverTimestamp() }, { merge: true }).catch(() => { }); }, 60000); return () => clearInterval(beat); }, [user]);
  useEffect(() => { if (!user) return; const unsub = onSnapshot(query(collection(db, "usersPublic"), orderBy("karma", "desc"), limit(10)), s => { const list = s.docs.map((d, i) => ({ id: d.id, rank: i + 1, ...d.data() })); setLeaderboard(list); const idx = list.findIndex(u => u.id === user.uid); setMyRank(idx !== -1 ? idx + 1 : null); }, () => { }); return () => unsub(); }, [user]);
  useEffect(() => { if (!user) return; const un1 = onSnapshot(query(collection(db, "reports"), where("userId", "==", user.uid), orderBy("createdAt", "desc"), limit(20)), s => setMyReportsList(s.docs.map(d => ({ id: d.id, ...d.data() }))), () => { }); const un2 = onSnapshot(query(collection(db, "leavingReports"), where("userId", "==", user.uid), orderBy("createdAt", "desc"), limit(20)), s => setMyLeavesList(s.docs.map(d => ({ id: d.id, ...d.data() }))), () => { }); const un3 = onSnapshot(query(collection(db, "payments"), where("userId", "==", user.uid), orderBy("createdAt", "desc"), limit(20)), s => setMyPurchasesList(s.docs.map(d => ({ id: d.id, ...d.data() }))), () => { }); const un4 = onSnapshot(collection(db, "watchlist"), s => { const counts = {}; s.forEach(d => { const lid = d.data().libraryId; counts[lid] = (counts[lid] || 0) + 1; }); setWatchCounts(counts); }, () => { }); return () => { un1(); un2(); un3(); un4(); }; }, [user]);
  useEffect(() => { let unsubs = []; const unsubAuth = onAuthStateChanged(auth, async u => { unsubs.forEach(fn => { try { fn(); } catch { } }); unsubs = []; setUser(u); setAuthLoading(false); if (u) { unsubs.push(onSnapshot(query(collection(db, "reports"), orderBy("createdAt", "desc"), limit(20)), s => { const map = {}; s.docs.forEach(d => { const data = { id: d.id, ...d.data() }; if (!map[data.libraryId]) map[data.libraryId] = data; }); setLatestReports(map); }, () => { })); unsubs.push(onSnapshot(query(collection(db, "watchlist"), where("userId", "==", u.uid)), s => setWatchlist(s.docs.map(d => d.data().libraryId)), () => { })); unsubs.push(onSnapshot(doc(db, "users", u.uid), d => { if (d.exists()) { const data = d.data(); setExtraWatches(data.extraWatches || 0); setIsPremium(data.isPremium || false); if (data.favLibId) setFavLibId(data.favLibId); } }, () => { })); unsubs.push(onSnapshot(doc(db, "usersPublic", u.uid), d => { if (d.exists()) setMyPublicProfile(d.data()); }, () => { })); unsubs.push(onSnapshot(query(collection(db, "leavingAssignments"), where("assignedTo", "==", u.uid), where("status", "==", "PENDING")), s => setMyAssignments(s.docs.map(d => ({ id: d.id, ...d.data() }))), () => { })); unsubs.push(onSnapshot(query(collection(db, "queue"), where("userId", "==", u.uid), where("status", "==", "WAITING")), s => { const map = {}; s.docs.forEach(d => { const data = d.data(); map[data.libraryId] = { pos: data.position || 99, est: data.estMins || 15, id: d.id }; }); setQueueMap(map); }, () => { })); unsubs.push(onSnapshot(query(collection(db, "reports"), where("userId", "==", u.uid), where("type", "==", "REPORT")), s => setTotalReportsCount(s.size), () => { })); unsubs.push(onSnapshot(query(collection(db, "leavingReports"), where("userId", "==", u.uid)), s => setTotalLeavesCount(s.size), () => { })); unsubs.push(onSnapshot(query(collection(db, "leavingReports"), orderBy("createdAt", "desc"), limit(50)), s => { const m = {}; const now = Date.now() / 1000; s.docs.forEach(d => { const dd = d.data(); if (now - toSeconds(dd.createdAt) > 15 * 60) return; if (!m[dd.libraryId]) m[dd.libraryId] = []; m[dd.libraryId].push({ id: d.id, ...dd }); }); setLeavingSoonMap(m); }, () => { })); } }); return () => { unsubs.forEach(fn => { try { fn(); } catch { } }); unsubAuth(); }; }, []);
  const setFavourite = async (libId) => { setFavLibId(libId); await AsyncStorage.setItem('favLibId', libId); if (user) await setDoc(doc(db, "users", user.uid), { favLibId: libId }, { merge: true }).catch(() => { }); Alert.alert("My Library set", "App will open here next time"); };
  const verifyInsideLibrary = async (reportedLib) => {
    try {
      let pos;
      if (Platform.OS === 'web') {
        const geolocation = globalThis.navigator?.geolocation;
        if (!geolocation) throw new Error("Location is unavailable in this browser");
        pos = await new Promise((resolve, reject) => geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }));
      } else {
        if (!Location) throw new Error("Location services are unavailable");
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert("Allow location");
          return { allowed: false, distance: 999, accuracy: 999 };
        }
        pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      }
      if (await checkAndroidMockNative(pos)) {
        Alert.alert("Fake GPS detected");
        return { allowed: false, distance: 999, accuracy: 999 };
      }
      if (await velocityCheck(pos)) {
        Alert.alert("Teleport detected");
        return { allowed: false, distance: 999, accuracy: 999 };
      }
      const coords = getLibCoords(reportedLib);
      const latitude = pos.coords.latitude;
      const longitude = pos.coords.longitude;
      const dist = getDistanceMeters(latitude, longitude, coords.latitude, coords.longitude);
      const accuracy = pos.coords.accuracy || 999;
      if (accuracy > 100) {
        Alert.alert(`Bad GPS ${Math.round(accuracy)}m`);
        return { allowed: false, distance: Math.round(dist), accuracy: Math.round(accuracy) };
      }
      if (dist > 500) {
        Alert.alert(`You are ${Math.round(dist)}m away`);
        return { allowed: false, distance: Math.round(dist), accuracy: Math.round(accuracy) };
      }
      return { allowed: true, distance: Math.round(dist), accuracy: Math.round(accuracy), latitude, longitude };
    } catch (e) {
      Alert.alert("Location check failed", e.message || "Enable location services and try again.");
      return { allowed: false, distance: 999, accuracy: 999 };
    }
  };
  const checkRateLimit = async (libraryId) => { try { const q = query(collection(db, "reports"), where("userId", "==", user.uid), where("libraryId", "==", libraryId), orderBy("createdAt", "desc"), limit(1)); const snap = await getDocs(q); if (!snap.empty) { const diffMins = (Date.now() / 1000 - toSeconds(snap.docs[0].data().createdAt)) / 60; if (diffMins < 5) { Alert.alert(`Wait ${Math.ceil(5 - diffMins)}m`); return false; } } return true; } catch { return true; } };
  const takePhoto = async () => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert("Camera permission needed");
        return;
      }
      const result = await ImagePicker.launchCameraAsync({ quality: 0.3, allowsEditing: false, exif: true, base64: true });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (asset.fileSize && asset.fileSize > MAX_PHOTO_SIZE_KB * 1024) {
        Alert.alert("Photo too large");
        return;
      }
      setReportPhoto(asset);
      setPhotoTakenAt(Date.now());
      try {
        let pos;
        if (Platform.OS === 'web') {
          const geolocation = globalThis.navigator?.geolocation;
          if (!geolocation) throw new Error("Location is unavailable in this browser");
          pos = await new Promise((resolve, reject) => geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }));
        } else {
          if (!Location) throw new Error("Location services are unavailable");
          const permission = await Location.requestForegroundPermissionsAsync();
          if (permission.status !== 'granted') throw new Error("Location permission is required for a report");
          pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Highest });
        }
        setPhotoLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy || 999 });
      } catch (e) {
        setPhotoLocation(null);
        Alert.alert("Photo location required", e.message || "Enable location and take the photo again.");
      }
    } catch (e) {
      Alert.alert("Camera error", e.message);
    }
  };
  const getEffectiveData = (lib) => { if (!lib) return { seats: 0, lastVerified: null }; const latest = latestReports[lib.id]; const libSeats = Math.max(0, Math.min(lib.totalSeats || 500, Number(lib.availableSeats) || 0)); const libTime = toSeconds(lib.lastVerified); if (latest) { const repTime = toSeconds(latest.createdAt); if (libTime > repTime) return { seats: libSeats, lastVerified: lib.lastVerified }; const eff = latest.consensusSeats ?? latest.availableSeats ?? 0; if (eff === -1) return { seats: libSeats, lastVerified: lib.lastVerified }; return { seats: Math.max(0, Math.min(lib.totalSeats || 500, Number(eff) || 0)), lastVerified: latest.createdAt }; } return { seats: libSeats, lastVerified: lib.lastVerified }; };
  const filteredLibraries = useMemo(() => libraries.filter(l => !search || l.name.toLowerCase().includes(search.toLowerCase())).sort((a, b) => { if (a.id === favLibId) return -1; if (b.id === favLibId) return 1; return getEffectiveData(b).seats - getEffectiveData(a).seats; }), [libraries, search, favLibId, latestReports]);
  const totalFree = useMemo(() => libraries.reduce((a, b) => a + getEffectiveData(b).seats, 0), [libraries, latestReports]);
  const favLib = favLibId ? libraries.find(l => l.id === favLibId) : null;
  const buildTodayReportText = () => { const lines = [`📚 StudySpace - Today's Report`, `📅 ${new Date().toDateString()} • KNUST`, ``, `🟢 ${totalFree} FREE SEATS NOW • 🟢 ${onlineCount} online`, ``]; libraries.forEach(lib => { const eff = getEffectiveData(lib); const occ = Math.min(100, Math.round(((lib.totalSeats - eff.seats) / lib.totalSeats) * 100)); const status = eff.seats <= 0 ? `🔴 FULL` : eff.seats < lib.totalSeats * 0.3 ? `🟡 ${eff.seats} FREE` : `🟢 ${eff.seats} FREE`; lines.push(`${status} • ${lib.name} • ${occ}% full • 👀 ${watchCounts[lib.id] || 0} watching • Updated ${formatTimeAgo(eff.lastVerified)}`); }); const fullLibs = libraries.filter(l => getEffectiveData(l).seats <= 0); const freeLibs = libraries.filter(l => getEffectiveData(l).seats > 0).sort((a, b) => getEffectiveData(b).seats - getEffectiveData(a).seats); lines.push(``, `💡 Librarian Insight:`); if (fullLibs.length === 0) lines.push(`All libraries have space. No crowding.`); else if (freeLibs.length === 0) lines.push(`All libraries FULL. Consider opening extra study rooms.`); else lines.push(`${fullLibs.map(l => l.name).join(', ')} FULL. Send students to ${freeLibs[0]?.name} - ${getEffectiveData(freeLibs[0]).seats} FREE seats.`); lines.push(``, `Data: Real student reports via StudySpace. Porter is final authority.`, `Download StudySpace to see live seats.`); return lines.join('\n'); };
  const shareTodayReport = async () => { try { await Share.share({ message: buildTodayReportText(), title: "StudySpace Today's Report" }); } catch (e) { Alert.alert(e.message); } };
  const handleHoldSeat = async (lib) => {
    if (isHolding) return;
    setIsHolding(true);
    try {
      if (myHolds.length > 0) {
        Alert.alert("You already have a Hold", "Finish or release your current hold first.");
        return;
      }
      if (myAssignments.length > 0) {
        Alert.alert("You already have a seat assigned", "Claim or decline it first.");
        return;
      }
      if ((leavingSoonMap[lib.id] || []).length === 0) {
        Alert.alert("No Seat To Hold", "No one is leaving " + lib.name + " right now.\n\nJoin Queue instead.");
        return;
      }
      const result = await callCloudFunction("holdSeat", { libraryId: lib.id });
      Alert.alert(`Seat Held for ${HOLD_MINS} mins!`, `Block ${result.block} Row ${result.row} locked for you.\n\nRUSH! Claim inside library within ${HOLD_MINS} mins.`);
    } catch (e) {
      Alert.alert(e.message);
    } finally {
      setIsHolding(false);
    }
  };
  const handleReleaseHold = async (hold) => {
    try {
      await callCloudFunction("declineAssignment", { assignmentId: hold.id });
      Alert.alert("Hold Released", "Seat passed to next person.");
    } catch (e) {
      Alert.alert(e.message);
    }
  };
  const handleClaimAssignment = async (assignment) => {
    try {
      if (toSeconds(assignment.expiresAt) < Date.now() / 1000) {
        Alert.alert("Expired", "Your hold expired.");
        return;
      }
      const libForCheck = libraries.find(l => l.id === assignment.libraryId) || { id: assignment.libraryId, name: assignment.libraryName };
      const check = await verifyInsideLibrary(libForCheck);
      if (!check.allowed) {
        Alert.alert("You are not inside yet", "Go to the library first, then tap Claim.");
        return;
      }
      await callCloudFunction("claimAssignment", {
        assignmentId: assignment.id,
        userLat: check.latitude,
        userLng: check.longitude,
        accuracy: check.accuracy,
      });
      const expiresAt = Timestamp.fromDate(new Date(Date.now() + 3 * 60 * 60 * 1000));
      setSeatTimer({ libraryId: assignment.libraryId, libraryName: assignment.libraryName, expiresAt: expiresAt.toMillis() });
      Alert.alert("Seat Claimed!", `Go to ${assignment.libraryName} Block ${assignment.block} Row ${assignment.row} now.`);
    } catch (e) {
      Alert.alert(e.message);
    }
  };
  const handleDeclineAssignment = async (assignment) => {
    try {
      await callCloudFunction("declineAssignment", { assignmentId: assignment.id });
      Alert.alert("Declined", "Seat passed to next person.");
    } catch (e) {
      Alert.alert(e.message);
    }
  };
  const handleLeaveSeat = async (lib) => {
    if (isLeavingAction) return;
    setIsLeavingAction(true);
    try {
      if (isOffline) {
        Alert.alert("You are offline");
        return;
      }
      const check = await verifyInsideLibrary(lib);
      if (!check.allowed) return;
      const freeBlock = String.fromCharCode(65 + Math.floor(Math.random() * 3));
      const freeRow = Math.floor(Math.random() * 8) + 1;
      await callCloudFunction("leaveLibrary", {
        libraryId: lib.id,
        block: freeBlock,
        row: freeRow,
        userLat: check.latitude,
        userLng: check.longitude,
        accuracy: check.accuracy,
      });
      if (mySeatTimerRef.current?.libraryId === lib.id) {
        setSeatTimer(null);
        setShowStillThere(false);
      }
      Alert.alert(`You left! Block ${freeBlock} Row ${freeRow} now FREE • +5 Karma`, "Your update was shared with the queue.");
      setDetailLib(null);
    } catch (e) {
      Alert.alert(e.message);
    } finally {
      setIsLeavingAction(false);
    }
  };
  const doEnter = async (lib) => {
    if (isLeavingAction) return;
    setIsLeavingAction(true);
    try {
      if (isOffline) {
        Alert.alert("You are offline");
        return;
      }
      if (getEffectiveData(lib).seats <= 0) {
        Alert.alert("Library is FULL", lib.name + " has 0 FREE seats.\n\nJoin Queue instead.");
        return;
      }
      const check = await verifyInsideLibrary(lib);
      if (!check.allowed) return;
      const result = await callCloudFunction("enterLibrary", {
        libraryId: lib.id,
        userLat: check.latitude,
        userLng: check.longitude,
        accuracy: check.accuracy,
      });
      const expiresAt = Timestamp.fromDate(new Date(Date.now() + 3 * 60 * 60 * 1000));
      setSeatTimer({ libraryId: lib.id, libraryName: lib.name, expiresAt: expiresAt.toMillis() });
      Alert.alert("Entered -1 seat", `${result.newSeats} seats remain at ${lib.name}. Your seat is reserved for 3 hours.`);
      setDetailLib(null);
    } catch (e) {
      Alert.alert(e.message);
    } finally {
      setIsLeavingAction(false);
    }
  };
  const handlePaidConfirm = async () => { try { if (isOffline) { Alert.alert("You are offline"); return; } await addDoc(collection(db, "payments"), { userId: user.uid, libraryId: pendingPayLib?.id || null, libraryName: pendingPayLib?.name || null, amount: 1, currency: "GHS", provider: "paystack", status: "PENDING_VERIFICATION", createdAt: serverTimestamp(), paystackReference: `PSK_${Date.now()}_${user.uid.slice(0, 6)}` }); setShowPay(false); Alert.alert("Payment Received!", "Admin will verify with Paystack reference and turn on Premium."); if (pendingPayLib) setTimeout(() => toggleWatchlist(pendingPayLib), 500); } catch (e) { Alert.alert(e.message); } };
  const toggleWatchlist = async (lib) => {
    if (isWatching) return;
    setIsWatching(true);
    try {
      if (isOffline) {
        Alert.alert("You are offline");
        return;
      }
      const q = query(collection(db, "queue"), where("libraryId", "==", lib.id), where("userId", "==", user.uid), where("status", "==", "WAITING"));
      const snap = await getDocs(q);
      if (!snap.empty) {
        for (const item of snap.docs) await updateDoc(doc(db, "queue", item.id), { status: "LEFT", leftAt: serverTimestamp() });
        const wq = query(collection(db, "watchlist"), where("libraryId", "==", lib.id), where("userId", "==", user.uid));
        const wsnap = await getDocs(wq);
        for (const item of wsnap.docs) await deleteDoc(doc(db, "watchlist", item.id));
        await callCloudFunction("recalculateQueue", { libraryId: lib.id });
        return;
      }
      const maxAllowed = (isPremium ? 5 : 3) + (extraWatches || 0);
      if (watchlist.length >= maxAllowed) {
        setPendingPayLib(lib);
        setShowPay(true);
        return;
      }
      const isFull = getEffectiveData(lib).seats <= 0;
      await addDoc(collection(db, "queue"), { libraryId: lib.id, libraryName: lib.name, userId: user.uid, status: "WAITING", createdAt: serverTimestamp() });
      await addDoc(collection(db, "watchlist"), { libraryId: lib.id, libraryName: lib.name, userId: user.uid, createdAt: serverTimestamp() });
      await callCloudFunction("recalculateQueue", { libraryId: lib.id });
      Alert.alert(isFull ? "You're in queue!" : "Watching", isFull ? "We'll notify you when a seat frees up." : "We'll alert you when it gets full / free.");
    } catch (e) {
      Alert.alert(e.message);
    } finally {
      setIsWatching(false);
    }
  };
  const handleAuth = async (isRegister) => {
    if (isAuthBusy) return; setIsAuthBusy(true);
    try {
      const cleanEmail = email.trim().toLowerCase();
      const cleanPhone = phone.trim().replace(/\s/g, '');
      if (!consentGiven) { await AsyncStorage.setItem('consentGiven', '1'); setConsentGiven(true); }
      if (!cleanEmail.endsWith('@st.knust.edu.gh') && !cleanEmail.endsWith('@knust.edu.gh')) { Alert.alert("Use KNUST Email Only", "You must use your KNUST email\n\nExample: yourname@st.knust.edu.gh\n\nNo Gmail, No Yahoo."); return; }
      if (password.length < 6) { Alert.alert("Password must be 6+ characters"); return; }
      if (isRegister) {
        if (cleanPhone.length < 10) { Alert.alert("Enter your real phone number", "We use phone to stop one person creating many accounts."); return; }
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        try {
          await callCloudFunction("registerUser", { email: cleanEmail, phone: cleanPhone });
        } catch (error) {
          if (error.code === "functions/already-exists") {
            await deleteUser(cred.user);
            Alert.alert("Phone Already Used", "This phone number already has an account.\n\nTap 'Forgot Password?' to recover that account.\n\nOne phone = One account.");
            return;
          }
          throw error;
        }
        Alert.alert("Account created!", "Welcome to StudySpace\n\nOne account per student.");
      } else {
        const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
        const privateProfile = await getDoc(doc(db, "users", cred.user.uid));
        const publicProfile = await getDoc(doc(db, "usersPublic", cred.user.uid));
        if (!privateProfile.exists() || !publicProfile.exists()) {
          if (cleanPhone.length < 10) {
            Alert.alert("Profile setup required", "Enter the phone number linked to your account, then log in again.");
            return;
          }
          await callCloudFunction("registerUser", { email: cleanEmail, phone: cleanPhone });
        }
      }
    } catch (e) {
      if (e.code === 'auth/email-already-in-use') { Alert.alert("Account Already Exists", "This KNUST email already has an account.\n\nTap Login, or Forgot Password? to reset."); }
      else if (e.code === 'auth/invalid-credential' || e.code === 'auth/wrong-password' || e.code === 'auth/user-not-found') { Alert.alert("Wrong Email or Password", "Check your KNUST email and password.\n\nTap Forgot Password? if you forgot."); }
      else { Alert.alert("Login failed", e.message); }
    } finally { setIsAuthBusy(false); }
  };
  const handleForgotPassword = async () => { const clean = forgotEmail.trim().toLowerCase(); if (!clean.includes('@')) { Alert.alert("Enter a valid email"); return; } setIsSendingReset(true); try { await sendPasswordResetEmail(auth, clean); Alert.alert("Check your email!", `We sent a reset link to ${clean}\n\nCheck Inbox + Spam. Click link to set new password, then come back and Login.`); setShowForgot(false); } catch (e) { Alert.alert("Could not send", e.message); } setIsSendingReset(false); };
  const submitReport = async () => {
    const target = selectedLib || detailLib;
    if (!target) return;
    if (isOffline) {
      Alert.alert("You are offline");
      return;
    }
    const checkValid = validateSeats(reportSeats, target);
    if (!checkValid.ok) {
      Alert.alert(checkValid.msg);
      return;
    }
    if (!reportPhoto) {
      Alert.alert("Photo Required", "Take a LIVE photo of the seats to prove your report.");
      return;
    }
    if (isSubmittingReport) return;
    setIsSubmittingReport(true);
    try {
      if (!(await checkRateLimit(target.id))) return;
      const check = await verifyInsideLibrary(target);
      if (!check.allowed) return;
      if (!photoTakenAt || Date.now() - photoTakenAt > PHOTO_MAX_AGE_MS) {
        Alert.alert("Photo too old", "Retake the photo before submitting your report.");
        return;
      }
      if (!photoLocation) {
        Alert.alert("Photo location missing", "Turn on location for camera. Retake photo.");
        return;
      }
      if (target.latitude && target.longitude) {
        const photoDistance = getDistanceMeters(photoLocation.lat, photoLocation.lng, target.latitude, target.longitude);
        if (photoDistance > PHOTO_MAX_DISTANCE_M) {
          Alert.alert(`Photo taken ${Math.round(photoDistance)}m away`);
          return;
        }
      }
      if (photoLocation.accuracy > 100) {
        Alert.alert(`Photo GPS too weak ${Math.round(photoLocation.accuracy)}m`);
        return;
      }
      if (!reportPhoto.base64) throw new Error("The selected photo could not be uploaded. Retake it and try again.");
      const fileName = `reports/${target.id}/${user.uid}_${Date.now()}.jpg`;
      const storageRef = ref(storage, fileName);
      await uploadString(storageRef, reportPhoto.base64, 'base64', { contentType: 'image/jpeg' });
      const photoUrl = await getDownloadURL(storageRef);
      const result = await callCloudFunction("submitReport", {
        libraryId: target.id,
        seats: checkValid.value,
        userLat: check.latitude,
        userLng: check.longitude,
        accuracy: check.accuracy,
        photoLat: photoLocation.lat,
        photoLng: photoLocation.lng,
        photoAccuracy: photoLocation.accuracy,
        photoTakenAt,
        photoUrl,
      });
      const consensusSeats = result.consensus;
      setReportSeats('');
      setReportPhoto(null);
      setPhotoLocation(null);
      setPhotoTakenAt(null);
      setShowReportInput(false);
      setDetailLib(null);
      Alert.alert("✅ Photo Verified!", `${consensusSeats} seats saved for ${target.name}\n\n📸 LIVE photo ✓\n• Inside library ✓\n• GPS accurate ✓\n\n+10 Karma`, [{ text: "View My Photo", onPress: () => { setActivityTab('reports'); setShowActivity(true); } }, { text: "OK" }]);
      setImpactText(`✅ Photo Verified! ${consensusSeats} seats • +10 Karma`);
      setShowImpactPop(true);
      setTimeout(() => setShowImpactPop(false), 3000);
    } catch (e) {
      Alert.alert(e.message);
    } finally {
      setIsSubmittingReport(false);
    }
  };
  if (authLoading) return (<View style={{ flex: 1, backgroundColor: '#0F172A', justifyContent: 'center', alignItems: 'center' }}><View style={{ width: 72, height: 72, borderRadius: 22, backgroundColor: 'white', alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 36 }}>📚</Text></View><Text style={{ color: 'white', fontWeight: '900', fontSize: 28, marginTop: 14 }}>StudySpace</Text><Text style={{ color: '#94A3B8', marginTop: 8 }}>Loading your seats...</Text></View>);
  if (!user) return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}>
    <LinearGradient colors={['#103D2D', '#176B48', '#0F2F24']} style={styles.containerAuth}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 60 }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets={true}>
      <View style={{ alignItems: 'center' }}>
        <View style={{ width: 78, height: 78, borderRadius: 24, backgroundColor: 'white', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 14, elevation: 8 }}><Text style={{ fontSize: 38 }}>📚</Text></View>
        <Text style={styles.titleAuth}>StudySpace</Text>
        <Text style={styles.subAuth}>KNUST Live • Find a seat in seconds{"\n"}No more walking library to library</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 16 }}>
          <View style={styles.authPill}><Text style={{ fontWeight: '800', fontSize: 12, color: 'white' }}>🟢 {onlineCount} online</Text></View>
          <View style={styles.authPill}><Text style={{ fontWeight: '800', fontSize: 12, color: 'white' }}>✅ Real reports only</Text></View>
          <View style={styles.authPill}><Text style={{ fontWeight: '800', fontSize: 12, color: 'white' }}>⭐ Free</Text></View>
        </View>
      </View>
      <View style={styles.authCard}>
        <Text style={{ fontWeight: '900', fontSize: 19, color: '#0F172A' }}>Welcome back 👋</Text>
        <Text style={{ color: '#64748B', fontSize: 13, marginTop: 5, lineHeight: 18 }}>Login to see live seats, join queue & hold a seat before you walk. One account per student.</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 16, backgroundColor: '#F8FAFC', padding: 10, borderRadius: 12 }}><Switch value={consentGiven} onValueChange={async (v) => { setConsentGiven(v); if (v) await AsyncStorage.setItem('consentGiven', '1'); }} trackColor={{ false: '#E2E8F0', true: '#22C55E' }} /><Text style={{ fontSize: 12, marginLeft: 8, color: '#475569', flex: 1 }}>I accept privacy & anti-fake rules</Text></View>
        <TextInput placeholder="KNUST Email - e.g. you@st.knust.edu.gh" value={email} onChangeText={setEmail} style={styles.inputModern} autoCapitalize='none' placeholderTextColor="#94A3B8" returnKeyType="next" />
        <TextInput placeholder="Phone (unique - 1 phone = 1 account)" value={phone} onChangeText={setPhone} style={styles.inputModern} keyboardType="phone-pad" placeholderTextColor="#94A3B8" returnKeyType="next" />
        <TextInput placeholder="Password • 6+ characters" value={password} onChangeText={setPassword} secureTextEntry style={styles.inputModern} placeholderTextColor="#94A3B8" returnKeyType="done" />
        <TouchableOpacity onPress={() => { setForgotEmail(email); setShowForgot(true); }} style={{ marginTop: 12, alignSelf: 'flex-end' }}><Text style={{ color: '#2563EB', fontWeight: '800', fontSize: 13 }}>Forgot Password?</Text></TouchableOpacity>
        <TouchableOpacity disabled={isAuthBusy} onPress={() => handleAuth(false)} style={[styles.primaryBtn, { opacity: isAuthBusy ? 0.6 : 1 }]}><Text style={styles.primaryBtnText}>{isAuthBusy ? 'Please wait...' : 'Login →'}</Text></TouchableOpacity>
        <TouchableOpacity disabled={isAuthBusy} onPress={() => handleAuth(true)} style={[styles.secondaryBtn, { opacity: isAuthBusy ? 0.6 : 1 }]}><Text style={styles.secondaryBtnText}>Create account • 1 phone = 1 account</Text></TouchableOpacity>
        {isOffline && <Text style={{ textAlign: 'center', color: '#EF4444', fontSize: 11, marginTop: 10 }}>You are offline - showing cached</Text>}
      </View>
      <Text style={{ textAlign: 'center', color: 'rgba(255,255,255,0.5)', fontSize: 11, marginTop: 16 }}>Made for KNUST students • Not official KNUST data</Text>
      </ScrollView>
    </LinearGradient>
    <Modal visible={showForgot} transparent animationType="slide" onRequestClose={() => setShowForgot(false)}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 20 }}>
        <View style={{ backgroundColor: 'white', padding: 22, borderRadius: 24 }}>
          <Text style={{ fontSize: 32, textAlign: 'center' }}>🔑</Text>
          <Text style={{ fontWeight: '900', fontSize: 19, textAlign: 'center', marginTop: 8 }}>Reset Password</Text>
          <Text style={{ textAlign: 'center', color: '#64748B', fontSize: 13, marginTop: 6, lineHeight: 18 }}>Enter your KNUST email. We will send you a link to set a new password.</Text>
          <TextInput placeholder="Email - e.g. you@st.knust.edu.gh" value={forgotEmail} onChangeText={setForgotEmail} style={styles.inputModern} autoCapitalize='none' placeholderTextColor="#94A3B8" />
          <TouchableOpacity disabled={isSendingReset} onPress={handleForgotPassword} style={[styles.primaryBtn, { opacity: isSendingReset ? 0.6 : 1 }]}><Text style={styles.primaryBtnText}>{isSendingReset ? 'Sending...' : 'Send Reset Link →'}</Text></TouchableOpacity>
          <TouchableOpacity onPress={() => setShowForgot(false)} style={[styles.secondaryBtn, { marginTop: 10 }]}><Text style={styles.secondaryBtnText}>Cancel</Text></TouchableOpacity>
        </View>
      </View>
    </Modal>
    </KeyboardAvoidingView>
  );
  if (showAdmin) return <AdminPanel onClose={() => setShowAdmin(false)} user={user} />;
  return (
    <View style={styles.containerTable}>
      <LinearGradient colors={['#103D2D', '#176B48', '#1B8057']} style={styles.header}>
        <TouchableOpacity onPress={handleTitlePress} activeOpacity={0.9}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: 'white', alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 18 }}>📚</Text></View>
                <View><Text style={{ color: 'white', fontSize: 22, fontWeight: '900', letterSpacing: -0.4 }}>StudySpace</Text><Text style={{ color: '#CBD5E1', fontSize: 11, marginTop: 1 }}>KNUST • Find a seat in seconds</Text></View>
              </View>
            </View>
            <View style={{ backgroundColor: 'white', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 18, alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 10, elevation: 4 }}>
              <Text style={{ fontSize: 22, fontWeight: '900', color: '#0F172A', lineHeight: 22 }}>{totalFree}</Text>
              <Text style={{ fontSize: 9, fontWeight: '900', color: '#16A34A', letterSpacing: 0.5 }}>FREE SEATS</Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 16 }}>
            <View style={styles.headerPill}><Text style={styles.headerPillText}>🟢 {onlineCount} online now</Text></View>
            <View style={styles.headerPill}><Text style={styles.headerPillText}>⭐ Karma {karma}</Text></View>
            {myRank && <View style={[styles.headerPill, { backgroundColor: '#F59E0B', borderColor: '#F59E0B' }]}><Text style={styles.headerPillText}>🏆 #{myRank} on leaderboard</Text></View>}
          </View>
        </TouchableOpacity>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
          <TouchableOpacity onPress={() => setShowLeaderboard(true)} style={{ flex: 1, backgroundColor: '#F59E0B', padding: 14, borderRadius: 18 }}><Text style={{ fontSize: 20 }}>🏆</Text><Text style={{ color: 'white', fontWeight: '900', fontSize: 13, marginTop: 4 }}>Leaderboard</Text><Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 11 }}>Top reporters</Text><View style={{ alignSelf: 'flex-start', backgroundColor: 'rgba(0,0,0,0.18)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, marginTop: 8 }}><Text style={{ color: 'white', fontWeight: '900', fontSize: 11 }}>{myRank ? `#${myRank} • You` : `${karma} pts`}</Text></View></TouchableOpacity>
          <TouchableOpacity onPress={() => setShowActivity(true)} style={{ flex: 1, backgroundColor: 'white', padding: 14, borderRadius: 18 }}><Text style={{ fontSize: 20 }}>📋</Text><Text style={{ color: '#0F172A', fontWeight: '900', fontSize: 13, marginTop: 4 }}>My Activity</Text><Text style={{ color: '#64748B', fontSize: 11 }}>Queue • Reports • Leaves</Text><View style={{ alignSelf: 'flex-start', backgroundColor: '#F1F5F9', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, marginTop: 8 }}><Text style={{ color: '#0F172A', fontWeight: '900', fontSize: 11 }}>{watchlist.length} watching 👀</Text></View></TouchableOpacity>
          <TouchableOpacity onPress={() => setShowTodayReport(true)} style={{ flex: 1, backgroundColor: '#0EA5E9', padding: 14, borderRadius: 18 }}><Text style={{ fontSize: 20 }}>📊</Text><Text style={{ color: 'white', fontWeight: '900', fontSize: 13, marginTop: 4 }}>Today's Report</Text><Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 11 }}>For librarians</Text><View style={{ alignSelf: 'flex-start', backgroundColor: 'rgba(0,0,0,0.18)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, marginTop: 8 }}><Text style={{ color: 'white', fontWeight: '900', fontSize: 11 }}>{totalFree} FREE now</Text></View></TouchableOpacity>
        </View>
      </LinearGradient>
      {mySeatTimer && !showStillThere && (<View style={{ marginHorizontal: 16, marginTop: 14, backgroundColor: '#DBEAFE', padding: 14, borderRadius: 18, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderColor: '#BFDBFE' }}><View style={{ flex: 1 }}><Text style={{ fontWeight: '900', fontSize: 13 }}>⏳ Seated at {mySeatTimer.libraryName}</Text><Text style={{ color: '#1E40AF', fontSize: 11, marginTop: 2 }}>Expires in {Math.max(0, Math.ceil((mySeatTimer.expiresAt - Date.now()) / 60000))} mins</Text></View><TouchableOpacity onPress={() => { setSeatTimer(prev => prev ? { ...prev, expiresAt: Date.now() } : prev); setShowStillThere(true); }} style={{ backgroundColor: '#2563EB', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 }}><Text style={{ color: 'white', fontWeight: '900', fontSize: 11 }}>Check Now</Text></TouchableOpacity></View>)}
      {myHolds.length > 0 && (<View style={{ marginHorizontal: 16, marginTop: 14, backgroundColor: '#FEF3C7', padding: 15, borderRadius: 18, borderWidth: 1, borderColor: '#FDE68A' }}><Text style={{ fontWeight: '900', fontSize: 13 }}>🟡 HOLD ACTIVE: {myHolds[0].libraryName} • Block {myHolds[0].block} Row {myHolds[0].row}</Text><Text style={{ color: '#92400E', fontSize: 12, marginTop: 2 }}>Expires in {Math.floor(holdCountdown / 60)}:{String(holdCountdown % 60).padStart(2, '0')} • Rush & Claim inside!</Text><View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}><TouchableOpacity onPress={() => handleClaimAssignment(myHolds[0])} style={{ flex: 1, backgroundColor: '#22C55E', padding: 12, borderRadius: 12 }}><Text style={{ textAlign: 'center', fontWeight: '900', color: 'white' }}>Claim + Check-In</Text></TouchableOpacity><TouchableOpacity onPress={() => handleReleaseHold(myHolds[0])} style={{ flex: 1, backgroundColor: '#EF4444', padding: 12, borderRadius: 12 }}><Text style={{ textAlign: 'center', fontWeight: '900', color: 'white' }}>Release Hold</Text></TouchableOpacity></View></View>)}
      <View style={styles.searchTable}><Text style={{ fontSize: 17 }}>🔍</Text><TextInput placeholder="Search library, e.g. Prempeh..." value={search} onChangeText={setSearch} style={{ flex: 1, marginLeft: 10, fontSize: 14, fontWeight: '600' }} placeholderTextColor="#94A3B8" />{search ? <TouchableOpacity onPress={() => setSearch('')}><Text style={{ fontWeight: '900', color: '#94A3B8' }}>✕</Text></TouchableOpacity> : null}</View>
      <Text style={{ marginHorizontal: 16, marginTop: 14, fontWeight: '900', fontSize: 13, color: '#0F172A' }}>Libraries near you • {filteredLibraries.length} libraries • Tap a card to open</Text>
      {libraries.some(l => l.demoData) && <Text style={{ marginHorizontal: 16, marginTop: 8, color: '#92400E', fontSize: 12, fontWeight: '800' }}>🧪 Demo seat counts • Sample data shown because no libraries are in Firestore</Text>}
      {favLib && (<View style={{ marginHorizontal: 16, marginTop: 12, backgroundColor: '#DCFCE7', padding: 15, borderRadius: 18, borderWidth: 1, borderColor: '#BBF7D0' }}><Text style={{ fontWeight: '900' }}>⭐ My Library: {favLib.name}</Text><Text style={{ color: '#15803D', fontSize: 12, marginTop: 2 }}>{getEffectiveData(favLib).seats} FREE • {formatTimeAgo(getEffectiveData(favLib).lastVerified)}</Text><TouchableOpacity onPress={() => { setSelectedLib(favLib); setDetailLib(favLib); }} style={{ backgroundColor: '#0F172A', padding: 12, borderRadius: 12, marginTop: 10 }}><Text style={{ color: 'white', textAlign: 'center', fontWeight: '800' }}>Open My Library →</Text></TouchableOpacity></View>)}
      {myQueueAssignments.length > 0 && (<View style={{ marginHorizontal: 16, marginTop: 12, borderRadius: 18, overflow: 'hidden' }}><LinearGradient colors={['#22C55E', '#16A34A']} style={{ padding: 15 }}><Text style={{ color: 'white', fontWeight: '900', fontSize: 13 }}>🎉 YOUR TURN!</Text><Text style={{ color: 'white', fontSize: 12, marginTop: 4 }}>{myQueueAssignments[0].libraryName} • Block {myQueueAssignments[0].block} Row {myQueueAssignments[0].row} • Go in 15 min! • Must Claim INSIDE library</Text><View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}><TouchableOpacity onPress={() => handleClaimAssignment(myQueueAssignments[0])} style={{ flex: 1, backgroundColor: 'white', padding: 12, borderRadius: 12 }}><Text style={{ textAlign: 'center', fontWeight: '900', color: '#15803D' }}>Claim Seat</Text></TouchableOpacity><TouchableOpacity onPress={() => handleDeclineAssignment(myQueueAssignments[0])} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.25)', padding: 12, borderRadius: 12 }}><Text style={{ textAlign: 'center', fontWeight: '800', color: 'white' }}>Decline</Text></TouchableOpacity></View></LinearGradient></View>)}
      <FlatList data={filteredLibraries} keyExtractor={item => item.id} contentContainerStyle={{ paddingBottom: 190, paddingTop: 12 }} renderItem={({ item }) => { const eff = getEffectiveData(item); const isGhost = getRealTimeSeats({ lastVerified: eff.lastVerified }).state === "GHOST" && eff.seats === 0; const isFree = eff.seats > 0; const walkM = getWalkingDistanceMeters(userNearestLib, item.id); const walkT = getWalkingTimeMins(walkM); const occ = Math.min(100, Math.round(((item.totalSeats - eff.seats) / item.totalSeats) * 100)); const q = queueMap[item.id]; const leavingCount = (leavingSoonMap[item.id] || []).length; return (<TouchableOpacity activeOpacity={0.92} onPress={() => { setSelectedLib(item); setDetailLib(item); setShowReportInput(false); }} style={[styles.modernCard, item.id === favLibId && { borderColor: '#22C55E', borderWidth: 2, backgroundColor: '#F0FDF4' }]}><View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}><View style={{ flex: 1, paddingRight: 10 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: isGhost ? '#F1F5F9' : isFree ? '#DCFCE7' : '#FEE2E2', alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 18 }}>{getLibEmoji(item.id)}</Text></View><View style={{ flex: 1 }}><Text style={styles.cardTitle} numberOfLines={1}>{item.id === favLibId ? '⭐ ' : ''}{item.name}</Text><Text style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>{item.isRealData ? '✅ Verified • ' : '⚠️ Placeholder • '}{item.totalSeats} total • {item.block}</Text></View></View><Text style={{ fontSize: 11, color: '#94A3B8', marginTop: 8 }}>Updated {formatTimeAgo(eff.lastVerified)} • {item.id === favLibId ? 'Your favourite' : 'Tap to open'}</Text></View><View style={[styles.badgeModern, { backgroundColor: isGhost ? '#F1F5F9' : isFree ? '#DCFCE7' : '#FEE2E2' }]}><Text style={[styles.badgeText, { color: isGhost ? '#64748B' : isFree ? '#15803D' : '#B91C1C' }]}>{isGhost ? 'NO DATA' : isFree ? `${eff.seats} FREE` : 'FULL'}</Text><Text style={{ fontSize: 9, fontWeight: '700', color: isGhost ? '#94A3B8' : isFree ? '#16A34A' : '#EF4444', marginTop: 2 }}>{isGhost ? 'No report' : isFree ? 'Seats left' : 'Try queue'}</Text></View></View>{leavingCount > 0 && <View style={{ marginTop: 10, backgroundColor: '#FEF3C7', padding: 10, borderRadius: 12, borderWidth: 1, borderColor: '#FDE68A', flexDirection: 'row', alignItems: 'center', gap: 6 }}><Text style={{ fontSize: 13 }}>🟡</Text><Text style={{ fontSize: 11, fontWeight: '800', color: '#92400E', flex: 1 }}>{leavingCount} leaving soon - Tap to Hold!</Text><Text style={{ fontSize: 11, fontWeight: '900', color: '#92400E' }}>Hold →</Text></View>}<View style={styles.occupancyBarBg}><View style={[styles.occupancyBarFill, { width: `${occ}%`, backgroundColor: occ > 85 ? '#EF4444' : occ > 60 ? '#F59E0B' : '#22C55E' }]} /></View><View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 }}><Text style={styles.metaText}>{occ}% full • 👀 {watchCounts[item.id] || 0} watching</Text><View style={{ backgroundColor: '#F1F5F9', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12 }}><Text style={styles.walkText}>🚶 {walkT} min • {walkM}m away</Text></View></View>{q && <View style={styles.queueChip}><Text style={styles.queueText}>🎯 You #{q.pos} • ~{q.est} min • In Queue - Tap card to view</Text></View>}<View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}><TouchableOpacity onPress={() => setFavourite(item.id)}><Text style={{ fontSize: 12, fontWeight: '800', color: item.id === favLibId ? '#22C55E' : '#64748B' }}>{item.id === favLibId ? '⭐ My Library' : '☆ Set as My Library'}</Text></TouchableOpacity><Text style={{ fontSize: 12, fontWeight: '800', color: '#0F172A' }}>Open →</Text></View></TouchableOpacity>); }} />
      {showImpactPop && (<View style={styles.impactPop}><Text style={{ color: 'white', fontWeight: '900', textAlign: 'center' }}>🎉 {impactText}</Text></View>)}
      <Modal visible={!!detailLib} transparent animationType="slide" onRequestClose={() => setDetailLib(null)}><View style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'flex-end' }}><View style={styles.bottomSheet}><ScrollView showsVerticalScrollIndicator={false}>{detailLib && (<><View style={styles.handle} /><View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, justifyContent: 'center' }}><View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 22 }}>{getLibEmoji(detailLib.id)}</Text></View><View><Text style={{ fontSize: 20, fontWeight: '900', color: '#0F172A' }}>{detailLib.name}</Text><Text style={{ color: '#64748B', fontSize: 12, marginTop: 2 }}>{getEffectiveData(detailLib).seats} / {detailLib.totalSeats} free • {detailLib.block}</Text></View></View><View style={{ backgroundColor: '#F8FAFC', padding: 12, borderRadius: 14, marginTop: 14, flexDirection: 'row', justifyContent: 'space-between' }}><Text style={{ fontSize: 12, fontWeight: '700', color: '#475569' }}>👀 {watchCounts[detailLib.id] || 0} watching</Text><Text style={{ fontSize: 12, fontWeight: '700', color: '#475569' }}>Updated {formatTimeAgo(getEffectiveData(detailLib).lastVerified)}</Text></View>{(leavingSoonMap[detailLib.id] || []).length > 0 && <View style={{ marginTop: 10, backgroundColor: '#FEF3C7', padding: 12, borderRadius: 14 }}><Text style={{ fontWeight: '900', color: '#92400E', fontSize: 12 }}>🟡 {(leavingSoonMap[detailLib.id] || []).length} person(s) leaving soon</Text><Text style={{ color: '#92400E', fontSize: 11, marginTop: 2 }}>Tap Hold below to lock one for 10 mins.</Text></View>}{latestReports[detailLib.id]?.photoUrl && (<View style={{ marginTop: 12, backgroundColor: '#F0FDF4', padding: 12, borderRadius: 16, borderWidth: 1, borderColor: '#BBF7D0' }}><Text style={{ fontWeight: '900', fontSize: 13 }}>📸 Latest Report Photo</Text><TouchableOpacity onPress={() => setViewingPhoto(latestReports[detailLib.id].photoUrl)}><Image source={{ uri: latestReports[detailLib.id].photoUrl }} style={{ width: '100%', height: 180, borderRadius: 12, marginTop: 8, backgroundColor: '#E2E8F0' }} resizeMode="cover" /><Text style={{ position: 'absolute', bottom: 8, left: 8, color: 'white', backgroundColor: 'rgba(0,0,0,0.6)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, fontSize: 11, fontWeight: '800' }}>📸 Tap to view full • ✅ Verified</Text></TouchableOpacity><Text style={{ marginTop: 8, color: '#15803D', fontSize: 12, fontWeight: '700' }}>✅ Verified • {latestReports[detailLib.id].consensusSeats ?? latestReports[detailLib.id].availableSeats} seats • {formatTimeAgo(latestReports[detailLib.id].createdAt)}</Text></View>)}<View style={styles.actionRow}><TouchableOpacity onPress={() => { setShowReportInput(!showReportInput); setReportPhoto(null); }} style={[styles.actionPill, { backgroundColor: '#0F172A' }]}><Text style={styles.actionText}>📝 Report</Text></TouchableOpacity><TouchableOpacity disabled={isLeavingAction} onPress={() => doEnter(detailLib)} style={[styles.actionPill, { backgroundColor: '#2563EB' }]}><Text style={styles.actionText}>{isLeavingAction ? '...' : '➡️ Enter -1'}</Text></TouchableOpacity></View><View style={styles.actionRow}><TouchableOpacity disabled={isLeavingAction} onPress={() => handleLeaveSeat(detailLib)} style={[styles.actionPill, { backgroundColor: '#F97316' }]}><Text style={styles.actionText}>{isLeavingAction ? '...' : '⬆️ Leave +1'}</Text></TouchableOpacity><TouchableOpacity onPress={() => toggleWatchlist(detailLib)} style={[styles.actionPill, { backgroundColor: watchlist.includes(detailLib.id) ? '#22C55E' : '#7C3AED' }]}><Text style={styles.actionText}>{watchlist.includes(detailLib.id) ? '✓ In Queue' : '🔔 Join Queue'}</Text></TouchableOpacity></View><TouchableOpacity disabled={isHolding} onPress={() => handleHoldSeat(detailLib)} style={{ backgroundColor: '#EAB308', padding: 16, borderRadius: 16, marginTop: 12 }}><Text style={{ color: 'white', textAlign: 'center', fontWeight: '900' }}>{isHolding ? 'Holding...' : '🟡 Hold This Seat For 10 Mins'}</Text></TouchableOpacity><Text style={{ textAlign: 'center', color: '#B45309', fontSize: 11, marginTop: 6, fontWeight: '700' }}>⚠️ Not guaranteed - someone WITHOUT the app may take it. Rush!</Text>{showReportInput && (<View style={styles.reportBox}><Text style={{ fontWeight: '900', fontSize: 14 }}>How many free seats do you see? 👀</Text><TextInput autoFocus placeholder="e.g. 25" value={reportSeats} onChangeText={setReportSeats} keyboardType="numeric" style={[styles.inputModern, { fontSize: 18, fontWeight: '800', textAlign: 'center' }]} /><TouchableOpacity onPress={takePhoto} style={[styles.primaryBtn, { backgroundColor: reportPhoto ? '#22C55E' : '#F59E0B', marginTop: 10 }]}><Text style={styles.primaryBtnText}>{reportPhoto ? "Photo OK ✓ Tap Submit" : "📸 Take LIVE Photo - Required"}</Text></TouchableOpacity><View style={styles.actionRow}><TouchableOpacity onPress={() => setShowReportInput(false)} style={[styles.actionPill, { backgroundColor: '#F1F5F9' }]}><Text style={[styles.actionText, { color: '#0F172A' }]}>Cancel</Text></TouchableOpacity><TouchableOpacity disabled={isSubmittingReport} onPress={submitReport} style={[styles.actionPill, { backgroundColor: '#0F172A' }]}><Text style={styles.actionText}>{isSubmittingReport ? 'Uploading...' : 'Submit ✓'}</Text></TouchableOpacity></View></View>)}</>)}<TouchableOpacity onPress={() => setDetailLib(null)} style={styles.closeBtn}><Text style={{ textAlign: 'center', fontWeight: '700', color: '#475569' }}>Close</Text></TouchableOpacity></ScrollView></View></View></Modal>
      <Modal visible={showStillThere} transparent animationType="slide" onRequestClose={() => { }}><View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 20 }}><View style={{ backgroundColor: 'white', padding: 24, borderRadius: 26 }}><Text style={{ fontSize: 34, textAlign: 'center' }}>🪑</Text><Text style={{ fontWeight: '900', fontSize: 19, textAlign: 'center', marginTop: 10 }}>Are you still in the library?</Text><Text style={{ textAlign: 'center', color: '#64748B', marginTop: 8, lineHeight: 18 }}>Your 3 hours is up at {mySeatTimer?.libraryName || ''}. If you don't answer in 15 mins, your seat will be freed.</Text><Text style={{ textAlign: 'center', color: '#EF4444', fontWeight: '900', fontSize: 30, marginTop: 12 }}>{Math.floor(stillThereCountdown / 60)}:{String(stillThereCountdown % 60).padStart(2, '0')}</Text><TouchableOpacity onPress={async () => { const newExp = Timestamp.fromDate(new Date(Date.now() + 3 * 60 * 60 * 1000)); await updateDoc(doc(db, "activeSeats", `${user.uid}_${mySeatTimer.libraryId}`), { expiresAt: newExp }).catch(() => { }); setSeatTimer({ libraryId: mySeatTimer.libraryId, libraryName: mySeatTimer.libraryName, expiresAt: newExp.toMillis() }); setShowStillThere(false); }} style={{ backgroundColor: '#22C55E', padding: 15, borderRadius: 14, marginTop: 16 }}><Text style={{ color: 'white', textAlign: 'center', fontWeight: '900' }}>Yes, I'm Still Here +3hrs</Text></TouchableOpacity><TouchableOpacity onPress={async () => { await updateDoc(doc(db, "activeSeats", `${user.uid}_${mySeatTimer.libraryId}`), { status: "LEFT" }).catch(() => { }); setSeatTimer(null); setShowStillThere(false); }} style={{ backgroundColor: '#EF4444', padding: 15, borderRadius: 14, marginTop: 10 }}><Text style={{ color: 'white', textAlign: 'center', fontWeight: '900' }}>No, I'm Leaving - Free My Seat</Text></TouchableOpacity></View></View></Modal>
      <Modal visible={showPay} animationType="slide" onRequestClose={() => setShowPay(false)}><View style={{ flex: 1, paddingTop: 50, backgroundColor: 'white' }}><Text style={{ textAlign: 'center', fontWeight: '900', fontSize: 19 }}>⭐ Get Premium - GHS 1</Text><Text style={{ textAlign: 'center', color: '#64748B', marginTop: 6, paddingHorizontal: 20 }}>Pay with Paystack below, then tap I've Paid - Admin will verify.</Text><View style={{ flex: 1, marginTop: 12 }}><WebView source={{ uri: PAYSTACK_SHOP_URL }} style={{ flex: 1 }} /></View><TouchableOpacity onPress={handlePaidConfirm} style={{ backgroundColor: '#22C55E', padding: 16, margin: 12, borderRadius: 14 }}><Text style={{ color: 'white', textAlign: 'center', fontWeight: '900' }}>I've Paid - Request Verification</Text></TouchableOpacity><TouchableOpacity onPress={() => setShowPay(false)} style={{ backgroundColor: '#EF4444', padding: 14, marginHorizontal: 12, marginBottom: 16, borderRadius: 14 }}><Text style={{ color: 'white', textAlign: 'center', fontWeight: '800' }}>Close</Text></TouchableOpacity></View></Modal>
      <Modal visible={showLeaderboard} animationType="slide" onRequestClose={() => setShowLeaderboard(false)}><View style={{ flex: 1, backgroundColor: '#FFF7ED', paddingTop: 60, padding: 16 }}><Text style={{ fontSize: 28, textAlign: 'center' }}>🏆</Text><Text style={{ fontSize: 22, fontWeight: '900', textAlign: 'center', marginTop: 4 }}>KNUST Leaderboard</Text><Text style={{ textAlign: 'center', color: '#64748B', marginTop: 6 }}>Most helpful students - real reports only</Text><View style={{ backgroundColor: '#0F172A', padding: 16, borderRadius: 18, marginTop: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><View><Text style={{ color: 'white', fontWeight: '900' }}>{myRank ? `You are #${myRank} 🎉` : `You are not in Top 10 yet`}</Text><Text style={{ color: '#CBD5E1', fontSize: 12, marginTop: 2 }}>Keep reporting to climb</Text></View><View style={{ backgroundColor: '#F59E0B', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 12 }}><Text style={{ color: 'white', fontWeight: '900' }}>{karma} pts</Text></View></View><FlatList data={leaderboard} keyExtractor={item => item.id} contentContainerStyle={{ paddingTop: 16, paddingBottom: 40 }} renderItem={({ item }) => (<View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: 'white', padding: 14, borderRadius: 18, marginBottom: 10, borderWidth: item.id === user?.uid ? 2 : 1, borderColor: item.id === user?.uid ? '#F59E0B' : '#F1F2F7' }}><View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: item.rank === 1 ? '#FEF3C7' : item.rank === 2 ? '#F1F5F9' : item.rank === 3 ? '#FFEDD5' : '#F8FAFC', alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 17, fontWeight: '900' }}>{item.rank === 1 ? '🥇' : item.rank === 2 ? '🥈' : item.rank === 3 ? '🥉' : `#${item.rank}`}</Text></View><View style={{ flex: 1, marginLeft: 10 }}><Text style={{ fontWeight: '900', fontSize: 14 }}>{item.displayName || 'Student'}{item.id === user?.uid ? ' (You)' : ''}</Text><Text style={{ color: '#64748B', fontSize: 12 }}>{item.isPremium ? '⭐ Premium • ' : ''}{item.karma || 100} karma</Text></View><Text style={{ fontWeight: '900', color: '#F59E0B' }}>{item.karma || 100} pts</Text></View>)} /><TouchableOpacity onPress={() => setShowLeaderboard(false)} style={{ backgroundColor: '#0F172A', padding: 15, borderRadius: 14, marginBottom: 20 }}><Text style={{ color: 'white', textAlign: 'center', fontWeight: '900' }}>Close</Text></TouchableOpacity></View></Modal>
      <Modal visible={showActivity} animationType="slide" onRequestClose={() => setShowActivity(false)}><View style={{ flex: 1, backgroundColor: '#F8FAFC', paddingTop: 60, padding: 16 }}><Text style={{ fontSize: 28, textAlign: 'center' }}>📋</Text><Text style={{ fontSize: 22, fontWeight: '900', textAlign: 'center', marginTop: 4 }}>My Activity</Text><Text style={{ textAlign: 'center', color: '#64748B', marginTop: 6 }}>Your queue, reports, leaves & purchases</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 16 }}>{['queue', 'reports', 'leaves', 'purchases'].map(t => { const icons = { queue: '🔔', reports: '📝', leaves: '⬆️', purchases: '💳' }; const labels = { queue: 'My Queue', reports: 'My Reports', leaves: 'My Leaves', purchases: 'My Purchases' }; const counts = { queue: `${watchlist.length} watching`, reports: `${totalReportsCount} reports`, leaves: `${myLeavesList.length} leaves`, purchases: `${myPurchasesList.length} purchases` }; return (<TouchableOpacity key={t} onPress={() => setActivityTab(t)} style={{ flex: 1, minWidth: '45%', backgroundColor: activityTab === t ? '#0F172A' : 'white', padding: 16, borderRadius: 20, alignItems: 'center', borderWidth: 1, borderColor: activityTab === t ? '#0F172A' : '#EEF0F6' }}><Text style={{ fontSize: 22 }}>{icons[t]}</Text><Text style={{ fontWeight: '900', marginTop: 4, color: activityTab === t ? 'white' : '#0F172A' }}>{labels[t]}</Text><Text style={{ fontSize: 11, color: activityTab === t ? '#CBD5E1' : '#64748B' }}>{counts[t]}</Text></TouchableOpacity>); })}</View><ScrollView style={{ marginTop: 16 }} showsVerticalScrollIndicator={false}>{activityTab === 'queue' && (<View><Text style={{ fontWeight: '900', fontSize: 15 }}>VQ - Who is watching with you?</Text>{libraries.filter(l => watchlist.includes(l.id)).length === 0 && <View style={{ backgroundColor: 'white', padding: 18, borderRadius: 18, marginTop: 10, alignItems: 'center' }}><Text style={{ fontSize: 30 }}>👀</Text><Text style={{ color: '#64748B', marginTop: 6, textAlign: 'center' }}>You are not watching any library yet.{'\n'}Tap a library and Join Queue first.</Text></View>}{libraries.filter(l => watchlist.includes(l.id)).map(lib => (<View key={lib.id} style={{ backgroundColor: 'white', padding: 16, borderRadius: 20, marginTop: 12, borderWidth: 1, borderColor: '#DCFCE7' }}><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={{ fontWeight: '900', fontSize: 15 }}>{lib.name}</Text><View style={{ backgroundColor: '#DCFCE7', paddingHorizontal: 9, paddingVertical: 5, borderRadius: 10 }}><Text style={{ fontWeight: '900', color: '#15803D', fontSize: 12 }}>👀 {watchCounts[lib.id] || 1} watching</Text></View></View><Text style={{ color: '#64748B', fontSize: 12, marginTop: 8 }}>Your position: {queueMap[lib.id] ? `#${queueMap[lib.id].pos} • ~${queueMap[lib.id].est} min` : 'Watching'}</Text></View>))}<Text style={{ fontWeight: '900', fontSize: 15, marginTop: 18 }}>All Libraries - VQ Count</Text>{libraries.map(lib => (<View key={'vq-' + lib.id} style={{ backgroundColor: 'white', padding: 14, borderRadius: 14, marginTop: 8, flexDirection: 'row', justifyContent: 'space-between' }}><Text style={{ fontWeight: '700', fontSize: 13 }}>{lib.name}</Text><Text style={{ fontWeight: '900', color: '#7C3AED' }}>👀 {watchCounts[lib.id] || 0} watching</Text></View>))}</View>)}{activityTab === 'reports' && (<View>{myReportsList.length === 0 && <View style={{ backgroundColor: 'white', padding: 18, borderRadius: 18, alignItems: 'center' }}><Text style={{ fontSize: 30 }}>📝</Text><Text style={{ color: '#64748B', marginTop: 6 }}>No reports yet.</Text></View>}{myReportsList.map(r => (<View key={r.id} style={{ backgroundColor: 'white', padding: 14, borderRadius: 18, marginTop: 10 }}><Text style={{ fontWeight: '900' }}>{r.libraryName} • {r.availableSeats} seats • {r.type}</Text><Text style={{ color: '#64748B', fontSize: 12, marginTop: 4 }}>{formatTimeAgo(r.createdAt)} • {r.hasPhoto ? '📸 Photo' : 'No photo'}</Text>{r.photoUrl ? (<TouchableOpacity onPress={() => setViewingPhoto(r.photoUrl)} style={{ marginTop: 10 }}><Image source={{ uri: r.photoUrl }} style={{ width: '100%', height: 180, borderRadius: 14, backgroundColor: '#E2E8F0' }} resizeMode="cover" /></TouchableOpacity>) : (<View style={{ marginTop: 10, backgroundColor: '#FEF2F2', padding: 10, borderRadius: 10 }}><Text style={{ color: '#B91C1C', fontSize: 12, fontWeight: '700' }}>⚠️ No photo - Not verified</Text></View>)}<Text style={{ fontSize: 12, marginTop: 8, color: '#15803D', fontWeight: '700' }}>✅ Photo Verified • +10 Karma</Text></View>))}</View>)}{activityTab === 'leaves' && (<View>{myLeavesList.length === 0 && <View style={{ backgroundColor: 'white', padding: 18, borderRadius: 18, alignItems: 'center' }}><Text style={{ fontSize: 30 }}>⬆️</Text><Text style={{ color: '#64748B', marginTop: 6 }}>No leaves yet.</Text></View>}{myLeavesList.map(r => (<View key={r.id} style={{ backgroundColor: 'white', padding: 14, borderRadius: 18, marginTop: 10 }}><Text style={{ fontWeight: '900' }}>{r.libraryName} • Block {r.block} Row {r.row}</Text><Text style={{ color: '#64748B', fontSize: 12, marginTop: 4 }}>{formatTimeAgo(r.createdAt)} • You left +1 seat</Text></View>))}</View>)}{activityTab === 'purchases' && (<View>{myPurchasesList.length === 0 && <View style={{ backgroundColor: 'white', padding: 18, borderRadius: 18, alignItems: 'center' }}><Text style={{ fontSize: 30 }}>💳</Text><Text style={{ color: '#64748B', fontSize: 12, marginTop: 6 }}>No purchases yet. You are on FREE plan.</Text></View>}{myPurchasesList.map(p => (<View key={p.id} style={{ backgroundColor: 'white', padding: 14, borderRadius: 18, marginTop: 10 }}><Text style={{ fontWeight: '900' }}>GHS {p.amount} • {p.status}</Text><Text style={{ color: '#64748B', fontSize: 12, marginTop: 4 }}>{p.libraryName || 'Premium'} • {formatTimeAgo(p.createdAt)}</Text></View>))}</View>)}<View style={{ height: 20 }} /></ScrollView><TouchableOpacity onPress={() => setShowActivity(false)} style={{ backgroundColor: '#0F172A', padding: 15, borderRadius: 14, marginBottom: 20 }}><Text style={{ color: 'white', textAlign: 'center', fontWeight: '900' }}>Close</Text></TouchableOpacity></View></Modal>
      <Modal visible={showTodayReport} animationType="slide" onRequestClose={() => setShowTodayReport(false)}><View style={{ flex: 1, backgroundColor: '#F8FAFC', paddingTop: 60, padding: 16 }}><Text style={{ fontSize: 28, textAlign: 'center' }}>📊</Text><Text style={{ fontSize: 22, fontWeight: '900', textAlign: 'center', marginTop: 4 }}>Today's Report</Text><Text style={{ textAlign: 'center', color: '#64748B', marginTop: 6 }}>For KNUST Librarians & Lecturers • {new Date().toDateString()}</Text><View style={{ backgroundColor: '#0F172A', padding: 16, borderRadius: 18, marginTop: 16, flexDirection: 'row', justifyContent: 'space-between' }}><View><Text style={{ color: 'white', fontWeight: '900', fontSize: 20 }}>{totalFree}</Text><Text style={{ color: '#CBD5E1', fontSize: 11 }}>FREE SEATS NOW</Text></View><View><Text style={{ color: 'white', fontWeight: '900', fontSize: 20 }}>{libraries.length}</Text><Text style={{ color: '#CBD5E1', fontSize: 11 }}>LIBRARIES</Text></View><View><Text style={{ color: 'white', fontWeight: '900', fontSize: 20 }}>{totalReportsCount}</Text><Text style={{ color: '#CBD5E1', fontSize: 11 }}>MY REPORTS</Text></View><View><Text style={{ color: 'white', fontWeight: '900', fontSize: 20 }}>🟢 {onlineCount}</Text><Text style={{ color: '#CBD5E1', fontSize: 11 }}>ONLINE</Text></View></View><Text style={{ fontWeight: '900', fontSize: 15, marginTop: 18 }}>Library Breakdown - Right Now</Text><ScrollView style={{ marginTop: 10 }} showsVerticalScrollIndicator={false}>{libraries.map(lib => { const eff = getEffectiveData(lib); const occ = Math.min(100, Math.round(((lib.totalSeats - eff.seats) / lib.totalSeats) * 100)); const isFull = eff.seats <= 0; return (<View key={lib.id} style={{ backgroundColor: 'white', padding: 14, borderRadius: 18, marginBottom: 10, borderLeftWidth: 4, borderLeftColor: isFull ? '#EF4444' : occ > 70 ? '#F59E0B' : '#22C55E' }}><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={{ fontWeight: '900', fontSize: 14 }}>{lib.name}</Text><Text style={{ fontWeight: '900', color: isFull ? '#B91C1C' : '#15803D' }}>{isFull ? 'FULL' : `${eff.seats} FREE`}</Text></View><Text style={{ color: '#64748B', fontSize: 12, marginTop: 4 }}>{occ}% full • {lib.totalSeats} total • 👀 {watchCounts[lib.id] || 0} watching • Updated {formatTimeAgo(eff.lastVerified)}</Text><View style={{ height: 7, backgroundColor: '#F1F5F9', borderRadius: 7, marginTop: 8, overflow: 'hidden' }}><View style={{ height: 7, width: `${occ}%`, backgroundColor: isFull ? '#EF4444' : occ > 70 ? '#F59E0B' : '#22C55E' }} /></View><Text style={{ fontSize: 11, marginTop: 6, color: '#475569', fontWeight: '700' }}>{isFull ? '⚠️ Action: Open more rooms' : occ > 70 ? '⚠️ Getting full' : '✅ Has space - send students here'}</Text></View>); })}<View style={{ backgroundColor: '#FEF3C7', padding: 14, borderRadius: 18, marginTop: 6, marginBottom: 12 }}><Text style={{ fontWeight: '900', color: '#92400E' }}>💡 Librarian Insight</Text><Text style={{ color: '#92400E', fontSize: 12, lineHeight: 18, marginTop: 6 }}>{(() => { const fullLibs = libraries.filter(l => getEffectiveData(l).seats <= 0); const freeLibs = libraries.filter(l => getEffectiveData(l).seats > 0).sort((a, b) => getEffectiveData(b).seats - getEffectiveData(a).seats); if (fullLibs.length === 0) return "All libraries have space right now. No crowding."; if (freeLibs.length === 0) return "All libraries are FULL. Consider opening extra study rooms."; return `${fullLibs.map(l => l.name).join(', ')} ${fullLibs.length > 1 ? 'are' : 'is'} FULL. Send students to ${freeLibs[0]?.name} - it has ${getEffectiveData(freeLibs[0]).seats} FREE seats.`; })()}</Text><Text style={{ color: '#92400E', fontSize: 11, marginTop: 8 }}>Data: Real student reports, not official KNUST data. Porter is final authority.</Text></View></ScrollView><TouchableOpacity onPress={shareTodayReport} style={{ backgroundColor: '#25D366', padding: 15, borderRadius: 14, marginBottom: 10 }}><Text style={{ color: 'white', textAlign: 'center', fontWeight: '900' }}>💬 Share to WhatsApp / SRC Group</Text></TouchableOpacity><TouchableOpacity onPress={() => setShowTodayReport(false)} style={{ backgroundColor: '#0F172A', padding: 15, borderRadius: 14, marginBottom: 20 }}><Text style={{ color: 'white', textAlign: 'center', fontWeight: '900' }}>Close</Text></TouchableOpacity></View></Modal>
      <Modal visible={showGuide} animationType="slide" onRequestClose={() => setShowGuide(false)}><View style={{ flex: 1, backgroundColor: 'white', paddingTop: 60, paddingHorizontal: 16 }}><ScrollView showsVerticalScrollIndicator={false}><GuideContent /></ScrollView><TouchableOpacity onPress={() => setShowGuide(false)} style={{ backgroundColor: '#0F172A', padding: 15, borderRadius: 14, marginVertical: 16 }}><Text style={{ color: 'white', textAlign: 'center', fontWeight: '900' }}>Got it - Start Using StudySpace →</Text></TouchableOpacity></View></Modal>
      <Modal visible={!!viewingPhoto} transparent animationType="fade" onRequestClose={() => setViewingPhoto(null)}><View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', justifyContent: 'center', padding: 16 }}><TouchableOpacity onPress={() => setViewingPhoto(null)} style={{ position: 'absolute', top: 50, right: 20, zIndex: 10, backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 }}><Text style={{ color: 'white', fontSize: 14, fontWeight: '900' }}>✕ Close</Text></TouchableOpacity><Image source={{ uri: viewingPhoto }} style={{ width: '100%', height: '75%', borderRadius: 14 }} resizeMode="contain" /><Text style={{ color: 'white', textAlign: 'center', marginTop: 14, fontWeight: '800' }}>✅ Verified LIVE photo • Taken inside library</Text></View></Modal>
      <View style={{ position: 'absolute', bottom: 84, left: 16, right: 16, zIndex: 10 }}><TouchableOpacity onPress={() => setShowGuide(true)} style={{ backgroundColor: '#F59E0B', padding: 15, borderRadius: 18, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 }}><Text style={{ fontSize: 18 }}>📖</Text><Text style={{ color: 'white', fontWeight: '900', fontSize: 14 }}>How to Use - Read Guide</Text><View style={{ backgroundColor: 'white', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 }}><Text style={{ color: '#92400E', fontWeight: '900', fontSize: 11 }}>NEW</Text></View></TouchableOpacity></View>
      <View style={styles.bottomBar}><TouchableOpacity onPress={() => signOut(auth)} style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 6 }}><Text style={{ fontSize: 14 }}>👋</Text><Text style={{ color: 'white', fontWeight: '900', fontSize: 14 }}>Logout • {user.email?.split('@')[0]}</Text></TouchableOpacity></View>
    </View>
  );
}
const styles = StyleSheet.create({
  containerTable: { flex: 1, backgroundColor: '#F4F7F2' },
  header: { paddingTop: 54, paddingBottom: 24, paddingHorizontal: 20, borderBottomLeftRadius: 30, borderBottomRightRadius: 30, shadowColor: '#103D2D', shadowOpacity: 0.18, shadowRadius: 16, elevation: 5 },
  headerPill: { backgroundColor: 'rgba(255,255,255,0.14)', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.24)' },
  headerPillText: { color: 'white', fontSize: 11, fontWeight: '800' },
  searchTable: { marginHorizontal: 18, marginTop: 18, backgroundColor: 'white', borderRadius: 17, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, height: 56, borderWidth: 1, borderColor: '#E5EBE4', shadowColor: '#173B28', shadowOpacity: 0.05, shadowRadius: 10, elevation: 2 },
  modernCard: { backgroundColor: 'white', borderRadius: 22, padding: 18, marginBottom: 13, marginHorizontal: 18, borderWidth: 1, borderColor: '#E5EBE4', shadowColor: '#173B28', shadowOpacity: 0.06, shadowRadius: 12, elevation: 2 },
  cardTitle: { fontSize: 16, fontWeight: '900', color: '#17241D' },
  badgeModern: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: 15, minWidth: 78, alignItems: 'center' },
  badgeText: { fontSize: 11, fontWeight: '900' },
  occupancyBarBg: { height: 7, backgroundColor: '#EAF0E8', borderRadius: 8, marginTop: 15, overflow: 'hidden' },
  occupancyBarFill: { height: 7, borderRadius: 8 },
  metaText: { fontSize: 11, color: '#728077', fontWeight: '700' },
  walkText: { fontSize: 11, color: '#245B3E', fontWeight: '800' },
  queueChip: { marginTop: 12, backgroundColor: '#FFF8E8', paddingHorizontal: 12, paddingVertical: 9, borderRadius: 12, alignSelf: 'flex-start', borderWidth: 1, borderColor: '#F4D995' },
  queueText: { fontSize: 11, fontWeight: '800', color: '#805B12' },
  bottomSheet: { backgroundColor: 'white', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 22, paddingBottom: 28, maxHeight: '92%' },
  handle: { width: 44, height: 5, backgroundColor: '#DDE5DC', borderRadius: 3, alignSelf: 'center', marginBottom: 16 },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  actionPill: { flex: 1, minHeight: 50, paddingVertical: 14, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  actionText: { color: 'white', fontWeight: '900', fontSize: 13 },
  reportBox: { marginTop: 16, backgroundColor: '#F6F8F5', padding: 18, borderRadius: 18, borderWidth: 1, borderColor: '#E2E9E0' },
  closeBtn: { padding: 15, marginTop: 14, backgroundColor: '#EDF2EA', borderRadius: 15 },
  bottomBar: { position: 'absolute', bottom: 16, left: 16, right: 16, backgroundColor: '#104C36', padding: 15, borderRadius: 18, shadowColor: '#103D2D', shadowOpacity: 0.22, shadowRadius: 12, elevation: 5 },
  containerAuth: { flex: 1, paddingTop: 32, paddingHorizontal: 20 },
  titleAuth: { fontSize: 40, fontWeight: '900', color: 'white', textAlign: 'center', letterSpacing: -0.8 },
  subAuth: { color: '#D5E7DB', textAlign: 'center', marginTop: 8, fontWeight: '600', fontSize: 14, lineHeight: 21 },
  authCard: { backgroundColor: 'white', borderRadius: 26, padding: 22, marginTop: 26, borderWidth: 1, borderColor: 'rgba(255,255,255,0.72)', shadowColor: '#09291C', shadowOpacity: 0.2, shadowRadius: 22, elevation: 8 },
  authPill: { backgroundColor: 'rgba(255,255,255,0.16)', paddingHorizontal: 13, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  inputModern: { backgroundColor: '#F8FAF7', minHeight: 52, paddingHorizontal: 15, paddingVertical: 13, borderRadius: 14, borderWidth: 1, borderColor: '#DCE5DA', fontSize: 14, marginTop: 11, color: '#17241D', fontWeight: '600' },
  primaryBtn: { backgroundColor: '#176B48', minHeight: 52, justifyContent: 'center', padding: 15, borderRadius: 15, marginTop: 16, shadowColor: '#176B48', shadowOpacity: 0.18, shadowRadius: 8, elevation: 3 },
  primaryBtnText: { color: 'white', textAlign: 'center', fontWeight: '900', fontSize: 14 },
  secondaryBtn: { backgroundColor: '#EDF4EA', minHeight: 50, justifyContent: 'center', padding: 15, borderRadius: 15, marginTop: 10 },
  secondaryBtnText: { color: '#245B3E', textAlign: 'center', fontWeight: '800', fontSize: 13 },
  impactPop: { position: 'absolute', top: 120, alignSelf: 'center', left: 20, right: 20, backgroundColor: '#104C36', padding: 16, borderRadius: 18, zIndex: 99, shadowColor: '#103D2D', shadowOpacity: 0.22, shadowRadius: 12, elevation: 6 }
});