// auth.js — NO MODIFICAR. Este archivo maneja el login de Google.
// Separado del script principal para que los bugs de UI no rompan el acceso.

var _FB = {
  apiKey:"AIzaSyCYYCGzqvLYm2j5_fjLzmVbMmVEWuQx0q0",
  authDomain:"gestion-cruzadas-deportivas.firebaseapp.com",
  projectId:"gestion-cruzadas-deportivas",
  storageBucket:"gestion-cruzadas-deportivas.firebasestorage.app",
  messagingSenderId:"250903416172",
  appId:"1:250903416172:web:0f67b0dc3aed9eaf32f749"
};
if (!firebase.apps.length) firebase.initializeApp(_FB);
var _auth    = firebase.auth();
var _db      = firebase.firestore();
var _storage = firebase.storage();
var _prov    = new firebase.auth.GoogleAuthProvider();
var EMAILS_OK = ["cruzadasdeportivas@gmail.com","marcelocastrillejo87@gmail.com"];

function loginConGoogle() {
  var btn = document.getElementById("btn-google");
  var err = document.getElementById("login-err");
  err.style.display = "none";
  btn.style.opacity = ".6";
  btn.style.pointerEvents = "none";
  _auth.signInWithPopup(_prov).then(function(result) {
    var email = result.user.email;
    if (!EMAILS_OK.includes(email)) {
      _auth.signOut();
      err.textContent = "Acceso denegado.";
      err.style.display = "block";
      btn.style.opacity = "1";
      btn.style.pointerEvents = "";
      return;
    }
    var nombre = (result.user.displayName || "Admin").split(" ")[0];
    var av = document.querySelector(".sb-av");
    var un = document.querySelector(".sb-uname");
    if (av) av.textContent = nombre[0].toUpperCase();
    if (un) un.textContent = nombre;
    if (typeof _entrarAdmin === "function") _entrarAdmin();
  }).catch(function(e) {
    if (e.code === "auth/popup-blocked" || e.code === "auth/cancelled-popup-request") {
      _auth.signInWithRedirect(_prov);
      return;
    }
    err.textContent = e.code === "auth/popup-closed-by-user"
      ? "Cerr\u00E1 la ventana. Intent\u00E1 de nuevo."
      : "Error: " + e.message;
    err.style.display = "block";
    btn.style.opacity = "1";
    btn.style.pointerEvents = "";
  });
}

function logoutAdmin() {
  _auth.signOut().then(function() { location.reload(); });
}

_auth.onAuthStateChanged(function(user) {
  if (user && EMAILS_OK.includes(user.email)) {
    var av = document.querySelector(".sb-av");
    var un = document.querySelector(".sb-uname");
    if (av) av.textContent = (user.displayName || "A")[0].toUpperCase();
    if (un) un.textContent = (user.displayName || "Admin").split(" ")[0];
    if (typeof _entrarAdmin === "function") _entrarAdmin();
  }
});
