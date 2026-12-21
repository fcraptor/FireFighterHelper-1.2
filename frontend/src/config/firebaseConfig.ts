// Wklej tutaj konfigurację aplikacji Web pobraną z Firebase Console:
// Firebase Console -> Ustawienia projektu -> Twoje aplikacje -> aplikacja Web -> Konfiguracja SDK
export const firebaseConfig = {
apiKey: "AIzaSyBYCXDxKy1Q3sXf4CW5rlNtu2xFmjIUA1M",
  authDomain: "firefighterhelper-52bae.firebaseapp.com",
  databaseURL: "https://firefighterhelper-52bae-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "firefighterhelper-52bae",
  storageBucket: "firefighterhelper-52bae.firebasestorage.app",
  messagingSenderId: "357395872260",
  appId: "1:357395872260:web:4f32953e902980832e1351",
};

export const firebaseConfigIsComplete =
  !Object.values(firebaseConfig).some((value) => value.includes('TU_WKLEJ'));
