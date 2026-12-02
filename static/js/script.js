/* Arranque del laboratorio en la vista simulacion. */
document.addEventListener('DOMContentLoaded', function () {
  var lab = document.getElementById('lab');
  if (lab && window.MotorCore) window.MotorCore.iniciar(lab);
});
