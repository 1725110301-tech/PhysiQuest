(() => {
  const password = document.getElementById('password');
  const togglePassword = document.getElementById('toggle-password');
  if (password && togglePassword) {
    togglePassword.addEventListener('click', () => {
      const visible = password.type === 'password';
      password.type = visible ? 'text' : 'password';
      togglePassword.textContent = visible ? 'Ocultar' : 'Mostrar';
      togglePassword.setAttribute('aria-label', visible ? 'Ocultar contraseña' : 'Mostrar contraseña');
      togglePassword.setAttribute('aria-pressed', String(visible));
      password.focus();
    });
  }
})();
