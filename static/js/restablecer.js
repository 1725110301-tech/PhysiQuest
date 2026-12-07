(() => {
  const form = document.getElementById('form-restablecer');
  const token = document.getElementById('token');
  const aviso = document.getElementById('enlace-invalido');
  const mensaje = document.getElementById('enlace-mensaje');
  if (!form || !token || !aviso) return;

  const datos = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  if (window.location.hash) {
    history.replaceState(null, '', window.location.pathname + window.location.search);
  }

  const mostrarError = (texto) => {
    if (texto) mensaje.textContent = texto;
    aviso.hidden = false;
    form.hidden = true;
  };

  if (datos.get('error')) {
    mostrarError('El enlace venció o ya se usó. Solicita uno nuevo.');
    return;
  }
  if (datos.get('access_token')) {
    token.value = datos.get('access_token');
  }
  if (!token.value && form.hidden === false && aviso.hidden) {
    mostrarError('Abre esta página desde el enlace que te enviamos por correo.');
  }

  form.addEventListener('submit', (evento) => {
    const nueva = document.getElementById('password').value;
    const confirmar = document.getElementById('confirmar');
    if (nueva !== confirmar.value) {
      evento.preventDefault();
      confirmar.setCustomValidity('Las contraseñas no coinciden.');
      confirmar.reportValidity();
    }
  });
  document.getElementById('confirmar').addEventListener('input', (e) => e.target.setCustomValidity(''));
})();
