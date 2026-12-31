// Public web settings of the Firebase project (Project settings > Your apps). They are not secret: access is decided by firebase/database.rules.json.
// Never put a service account or any private key here.
export const FIREBASE = null;
// STUN finds a direct path between two players. For strict mobile networks add a TURN server that issues short-lived credentials.
export const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
