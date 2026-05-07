// config/credentials.js
// Credenciales de Firebase y Google Drive API
// NOTA: En producción, restringir las API keys por dominio en Google Cloud Console

export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyCNtc31gdVAXy2piREMLndsJ9tYkzCEA40",
  authDomain: "museo-fa75c.firebaseapp.com",
  projectId: "museo-fa75c",
};

export const GOOGLE_DRIVE_CONFIG = {
  clientId: "408969811254-763pfmh33sfqcfm0llia0ha0sfhhdgqj.apps.googleusercontent.com",
  apiKey: "AIzaSyDxt6-QtVu0pyvJbLS6fFDUZ6LErXdMh3s",
  rootFolderName: "MaquiVault_Data",
  rootFolderId: "1QELCvjJCm5eKPeZDUC7dUG8hxFwStAiz",
};

export const APP_CONFIG = {
  appName: "MaquiVault",
  maxFileSize: 100 * 1024 * 1024,
  supportedImageFormats: [".jpg", ".jpeg", ".png"],
  supportedVideoFormats: [".mp4"],
  supported3DFormats: [".stl", ".glb", ".fbx", ".obj"],
};
