// firebase.js - inicializa Firebase y gestiona autenticación
import { initializeApp, setLogLevel } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

export async function initFirebase({ firebaseConfig, appId, initialAuthToken, onAuthReady }) {
    try {
        const app = initializeApp(firebaseConfig);
        setLogLevel('Debug');
        const auth = getAuth(app);
        const db = getFirestore(app);

        // Autenticación (usa token inicial si existe, si no anonima)
        try {
            if (initialAuthToken) {
                await signInWithCustomToken(auth, initialAuthToken);
            } else {
                await signInAnonymously(auth);
            }
        } catch (e) {
            console.error('Error iniciando sesión:', e);
        }

        onAuthStateChanged(auth, (user) => {
            if (user) {
                const userId = user.uid;
                console.log('Usuario autenticado:', userId);
                if (typeof onAuthReady === 'function') onAuthReady({ app, db, auth, userId, appId });
            } else {
                console.log('Usuario no autenticado.');
            }
        });

        return { app, db, auth };
    } catch (e) {
        console.error('Error al inicializar Firebase:', e);
        throw e;
    }
}

export function booksCollectionPath(appId) {
    return `/artifacts/${appId}/public/data/books`;
}
