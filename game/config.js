// Public web settings of the Firebase project (Project settings > Your apps). They are not secret: access is decided by firebase/database.rules.json.
// Never put a service account or any private key here.
export const FIREBASE = {
  apiKey: 'AIzaSyCq3tM5xH_H_PPlnihM-NB9xxVHN5X3Rtc', authDomain: 'atyrau-drive.firebaseapp.com', projectId: 'atyrau-drive',
  databaseURL: 'https://atyrau-drive-default-rtdb.europe-west1.firebasedatabase.app', messagingSenderId: '665275303115', appId: '1:665275303115:web:19a36ade5902cb9aaac74e',
};
// STUN finds a direct path between two players. For strict mobile networks add a TURN server that issues short-lived credentials.
export const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
