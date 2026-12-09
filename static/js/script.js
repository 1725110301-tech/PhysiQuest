document.addEventListener('DOMContentLoaded', function () {
  var lab = document.getElementById('lab');
  if (!lab) return;
  if (!window.MotorCore) {
    var retoSinMotor = lab.querySelector('#reto');
    var estadoSinMotor = lab.querySelector('[data-lab-status]');
    if (estadoSinMotor) estadoSinMotor.textContent = 'MOTOR NO DISPONIBLE';
    if (retoSinMotor) retoSinMotor.textContent = 'No se pudo cargar el motor de simulación. Recarga la página; si el problema continúa, avisa a tu docente.';
    return;
  }
  try {
    window.MotorCore.iniciar(lab);
  } catch (error) {
    console.error('No se pudo iniciar la simulación:', error);
    lab.dataset.estado = 'error';
    var reto = lab.querySelector('#reto');
    var estado = lab.querySelector('[data-lab-status]');
    if (estado) estado.textContent = 'ERROR AL INICIAR';
    if (reto) {
      reto.textContent = 'No se pudo cargar la simulación. Recarga la página; si el problema continúa, avisa a tu docente.';
      reto.classList.add('sim-init-error');
    }
  }
});
