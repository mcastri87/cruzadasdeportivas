// ============================================================
//  CRUZADAS DEPORTIVAS — Firebase Module
//  Importá este script en index.html, admin.html y estado.html
// ============================================================

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
  getFirestore, collection, doc, getDoc, getDocs, addDoc, updateDoc,
  query, where, orderBy, serverTimestamp, arrayUnion
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import {
  getStorage, ref, uploadBytes, getDownloadURL
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-storage.js";
import {
  getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";

// ── CONFIG ──
const firebaseConfig = {
  apiKey:            "AIzaSyCYYCGzqvLYm2j5_fjLzmVbMmVEWuQx0q0",
  authDomain:        "gestion-cruzadas-deportivas.firebaseapp.com",
  projectId:         "gestion-cruzadas-deportivas",
  storageBucket:     "gestion-cruzadas-deportivas.firebasestorage.app",
  messagingSenderId: "250903416172",
  appId:             "1:250903416172:web:0f67b0dc3aed9eaf32f749"
};

const app     = initializeApp(firebaseConfig);
const db      = getFirestore(app);
const storage = getStorage(app);
const auth    = getAuth(app);

// ────────────────────────────────────────────────
//  ESTRUCTURA FIRESTORE
//
//  /viajes/{viajeId}
//    nombre, club, destino, fecha_salida, fecha_regreso
//    precio_general, precio_menor2, moneda
//    estado: "activo" | "cerrado"
//    creado_en
//
//  /inscripciones/{inscripcionId}
//    viajeId, viaje_nombre, viaje_destino, viaje_fecha
//    responsable_nombres, responsable_apellidos
//    telefono (ID único del responsable)
//    club
//    token (string aleatorio para link de estado de cuenta)
//    estado: "nueva" | "en_revision" | "completa"
//    creado_en, actualizado_en
//
//    /viajeros/{viajeroId}  (subcolección)
//      nombres, apellidos
//      numero_documento, fecha_nacimiento, fecha_vencimiento
//      doc_url (link a Firebase Storage)
//      categoria: "general" | "menor2" | "libre"
//      precio_asignado
//
//    /pagos/{pagoId}  (subcolección)
//      monto, moneda
//      comprobante_url
//      viajeros_ids[] (array de viajeroIds que cubre)
//      monto_por_viajero
//      estado: "pendiente" | "aprobado" | "rechazado"
//      registrado_por: "usuario" | "admin"
//      nota_rechazo
//      creado_en, aprobado_en
// ────────────────────────────────────────────────

// ── VIAJES ──
export async function getViajesActivos() {
  const q = query(collection(db, "viajes"), where("estado", "==", "activo"), orderBy("fecha_salida"));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function getViaje(viajeId) {
  const snap = await getDoc(doc(db, "viajes", viajeId));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function crearViaje(data) {
  return addDoc(collection(db, "viajes"), { ...data, estado: "activo", creado_en: serverTimestamp() });
}

export async function actualizarViaje(viajeId, data) {
  return updateDoc(doc(db, "viajes", viajeId), data);
}

// ── INSCRIPCIONES ──

// Buscar inscripción existente por teléfono + viaje
export async function buscarInscripcionPorTelefono(telefono, viajeId) {
  const clean = telefono.replace(/\D/g, "");
  const q = query(
    collection(db, "inscripciones"),
    where("telefono_clean", "==", clean),
    where("viajeId", "==", viajeId)
  );
  const snap = await getDocs(q);
  if (snap.empty) return null;
  const d = snap.docs[0];
  return { id: d.id, ...d.data() };
}

export async function getInscripcion(inscripcionId) {
  const snap = await getDoc(doc(db, "inscripciones", inscripcionId));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function getInscripcionesPorViaje(viajeId) {
  const q = query(
    collection(db, "inscripciones"),
    where("viajeId", "==", viajeId),
    orderBy("creado_en", "desc")
  );
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function getTodasInscripciones() {
  const q = query(collection(db, "inscripciones"), orderBy("creado_en", "desc"));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function crearInscripcion(data) {
  const token = Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10);
  const telefono_clean = (data.telefono || "").replace(/\D/g, "");
  return addDoc(collection(db, "inscripciones"), {
    ...data,
    telefono_clean,
    token,
    estado: "nueva",
    creado_en: serverTimestamp(),
    actualizado_en: serverTimestamp()
  });
}

export async function actualizarInscripcion(inscripcionId, data) {
  return updateDoc(doc(db, "inscripciones", inscripcionId), {
    ...data,
    actualizado_en: serverTimestamp()
  });
}

// ── VIAJEROS (subcolección) ──
export async function getViajeros(inscripcionId) {
  const snap = await getDocs(collection(db, "inscripciones", inscripcionId, "viajeros"));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function agregarViajero(inscripcionId, data) {
  return addDoc(collection(db, "inscripciones", inscripcionId, "viajeros"), {
    ...data,
    categoria: data.categoria || "general",
    precio_asignado: data.precio_asignado || null,
    creado_en: serverTimestamp()
  });
}

export async function actualizarViajero(inscripcionId, viajeroId, data) {
  return updateDoc(doc(db, "inscripciones", inscripcionId, "viajeros", viajeroId), data);
}

// ── PAGOS (subcolección) ──
export async function getPagos(inscripcionId) {
  const snap = await getDocs(
    query(collection(db, "inscripciones", inscripcionId, "pagos"), orderBy("creado_en"))
  );
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function agregarPago(inscripcionId, data) {
  return addDoc(collection(db, "inscripciones", inscripcionId, "pagos"), {
    ...data,
    estado: "pendiente",
    registrado_por: "usuario",
    creado_en: serverTimestamp()
  });
}

export async function aprobarPago(inscripcionId, pagoId) {
  return updateDoc(doc(db, "inscripciones", inscripcionId, "pagos", pagoId), {
    estado: "aprobado",
    aprobado_en: serverTimestamp()
  });
}

export async function rechazarPago(inscripcionId, pagoId, nota) {
  return updateDoc(doc(db, "inscripciones", inscripcionId, "pagos", pagoId), {
    estado: "rechazado",
    nota_rechazo: nota,
    rechazado_en: serverTimestamp()
  });
}

export async function agregarPagoManual(inscripcionId, data) {
  return addDoc(collection(db, "inscripciones", inscripcionId, "pagos"), {
    ...data,
    estado: "aprobado",
    registrado_por: "admin",
    aprobado_en: serverTimestamp(),
    creado_en: serverTimestamp()
  });
}

// ── STORAGE ──
export async function subirArchivo(file, path) {
  const storageRef = ref(storage, path);
  // Comprimir si es imagen
  const fileToUpload = file.type.startsWith("image/") ? await comprimirImagen(file) : file;
  await uploadBytes(storageRef, fileToUpload);
  return getDownloadURL(storageRef);
}

async function comprimirImagen(file, maxWidth = 1400, quality = 0.82) {
  return new Promise(resolve => {
    const reader = new FileReader();
    reader.onload = e => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(blob => resolve(new File([blob], file.name, { type: "image/jpeg" })), "image/jpeg", quality);
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

// ── AUTH (admin) ──
export async function loginAdmin(email, password) {
  return signInWithEmailAndPassword(auth, email, password);
}

export async function logoutAdmin() {
  return signOut(auth);
}

export function onAuthChange(callback) {
  return onAuthStateChanged(auth, callback);
}

// ── UTILS ──
export function generarToken() {
  return Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10);
}

export function formatFecha(ts) {
  if (!ts) return "—";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleDateString("es-UY", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export function formatMonto(monto, moneda = "USD") {
  return `${moneda} ${Number(monto).toLocaleString("es-UY", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

export { db, storage, auth };
