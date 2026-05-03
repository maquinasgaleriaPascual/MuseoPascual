/**
 * Puerto de salida: interfaz del servicio de autenticación.
 */
export class AuthService {
  async signInWithEmail(email, password) {
    throw new Error("Not implemented");
  }

  async signInWithGoogle() {
    throw new Error("Not implemented");
  }

  async signOut() {
    throw new Error("Not implemented");
  }

  getCurrentUser() {
    throw new Error("Not implemented");
  }

  isAuthenticated() {
    throw new Error("Not implemented");
  }

  onAuthStateChanged(callback) {
    throw new Error("Not implemented");
  }
}
