import { AuthService } from "../../domain/ports/AuthService.js";
import { AuthenticationError } from "../../domain/exceptions/DomainError.js";

/**
 * Adaptador que implementa AuthService usando Firebase Authentication.
 * signInWithGoogle también retorna el accessToken de OAuth para Drive.
 */
export class FirebaseAuthAdapter extends AuthService {
  #auth;

  constructor(firebaseConfig) {
    super();
    if (!firebase.apps.length) {
      firebase.initializeApp(firebaseConfig);
    }
    this.#auth = firebase.auth();
  }

  async signInWithEmail(email, password) {
    try {
      const result = await this.#auth.signInWithEmailAndPassword(email, password);
      return { user: result.user, accessToken: null };
    } catch (error) {
      throw new AuthenticationError(this.#translateFirebaseError(error.code));
    }
  }

  /**
   * Inicia sesión con Google y retorna { user, accessToken }.
   * El accessToken es el token OAuth para Google Drive API.
   */
  async signInWithGoogle() {
    try {
      const provider = new firebase.auth.GoogleAuthProvider();
      provider.addScope("https://www.googleapis.com/auth/drive.file");
      const result = await this.#auth.signInWithPopup(provider);
      const accessToken = result.credential?.accessToken || null;
      return { user: result.user, accessToken };
    } catch (error) {
      throw new AuthenticationError(this.#translateFirebaseError(error.code));
    }
  }

  async signOut() {
    await this.#auth.signOut();
  }

  getCurrentUser() {
    return this.#auth.currentUser;
  }

  isAuthenticated() {
    return this.#auth.currentUser !== null;
  }

  onAuthStateChanged(callback) {
    return this.#auth.onAuthStateChanged(callback);
  }

  #translateFirebaseError(code) {
    const messages = {
      "auth/user-not-found": "No existe una cuenta con este correo",
      "auth/wrong-password": "Contraseña incorrecta",
      "auth/invalid-email": "El correo electrónico no es válido",
      "auth/user-disabled": "Esta cuenta ha sido deshabilitada",
      "auth/too-many-requests": "Demasiados intentos. Intente más tarde",
      "auth/popup-closed-by-user": "Se cerró la ventana de inicio de sesión",
      "auth/network-request-failed": "Error de conexión. Verifique su internet",
      "auth/invalid-credential": "Credenciales inválidas",
    };
    return messages[code] || "Error de autenticación";
  }
}
